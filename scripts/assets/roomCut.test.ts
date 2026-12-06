import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseAssetConfig, pctOverlap } from './config.ts'
import {
  DEFAULT_ROOM_CUT,
  alignedBox,
  closeMask,
  components,
  cutRoomItem,
  dilate,
  erode,
  estimateShift,
  fillHoles,
  gaussianBlur,
  padLayer,
  rankFilter,
  type RGBPlanes,
} from './roomCut.ts'

const S = 200
type Color = [number, number, number]
const WALL: Color = [200, 190, 180]
const FLOOR: Color = [225, 205, 160]

/** 作り物の部屋：上が壁、下（y ≥ 120）が床。x = lineX に元の絵の線（カーテンの縁の代わり。2px） */
function room(lineX = 30): RGBPlanes {
  const planes: RGBPlanes['planes'] = [new Float32Array(S * S), new Float32Array(S * S), new Float32Array(S * S)]
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const c = y >= 120 ? FLOOR : WALL
      const line = x === lineX || x === lineX + 1
      for (let k = 0; k < 3; k++) (planes[k] as Float32Array)[y * S + x] = line ? 50 : (c[k] ?? 0)
    }
  }
  return { width: S, height: S, planes }
}

const at = (img: RGBPlanes, x: number, y: number): Color => [img.planes[0][y * S + x] ?? 0, img.planes[1][y * S + x] ?? 0, img.planes[2][y * S + x] ?? 0]
function set(img: RGBPlanes, x: number, y: number, c: Color) {
  for (let k = 0; k < 3; k++) (img.planes[k] as Float32Array)[y * S + x] = c[k] ?? 0
}

/**
 * 家具を描き込んだ部屋：輪郭線（2px）のある箱（x 80〜139・y 70〜129。床に立つ）、その右下の床の影（輪郭線なし）、
 * 箱の上の壁がなめらかに明るくなった所（光。ランプのまわりの壁のように）。元の絵の線は 1px ずらして描き直し、全体の色も少し変える（Gemini のように）
 */
function drawn(): RGBPlanes {
  const img = room(31)
  for (let y = 132; y < 160; y++) for (let x = 100; x < 175; x++) set(img, x, y, at(img, x, y).map((v) => v * 0.7) as Color)
  for (let y = 20; y < 80; y++) {
    for (let x = 80; x < 140; x++) {
      const d = Math.hypot(x - 110, y - 50) / 28
      if (d >= 1) continue
      const g = 0.6 * (1 - d * d)
      set(img, x, y, at(img, x, y).map((v) => 255 - (255 - v) * (1 - g)) as Color)
    }
  }
  for (let y = 70; y < 130; y++) {
    for (let x = 80; x < 140; x++) {
      const edge = x < 82 || x >= 138 || y < 72 || y >= 128
      set(img, x, y, edge ? [40, 30, 25] : [180, 140, 60])
    }
  }
  for (const p of img.planes) for (let i = 0; i < p.length; i++) p[i] = Math.min(255, (p[i] ?? 0) * 1.01 + 2)
  return img
}

const SMALL = { ...DEFAULT_ROOM_CUT, minArea: 150 }
const ALL = { x0: 0, y0: 0, x1: S, y1: S }

describe('部屋に描き込んだ家具を切り出す', () => {
  const result = cutRoomItem(room(), drawn(), ALL, SMALL)

  it('輪郭線で囲まれた所を家具にする（家具の範囲は、描き込んだ箱）', () => {
    const box = result?.itemBox
    expect(box).toBeDefined()
    expect(Math.abs((box?.x0 ?? 0) - 80)).toBeLessThanOrEqual(2)
    expect(Math.abs((box?.y0 ?? 0) - 70)).toBeLessThanOrEqual(2)
    expect(Math.abs((box?.x1 ?? 0) - 140)).toBeLessThanOrEqual(2)
    expect(Math.abs((box?.y1 ?? 0) - 130)).toBeLessThanOrEqual(2)
  })

  it('輪郭線のない暗い所は影、なめらかに明るくなった所は光にする', () => {
    expect(result?.pixels.shadow).toBeGreaterThan(1500)
    expect(result?.pixels.glow).toBeGreaterThan(500)
    expect(result?.shadow).not.toBeNull()
    expect(result?.glow).not.toBeNull()
  })

  it('元の絵の線が 1px ずれただけの所は、差にしない', () => {
    // 線（x 30〜32）の、家具・影・光から離れた所（y 165 より下）は、切り出す範囲に入らない
    expect(result?.box.y1).toBeLessThanOrEqual(165)
  })

  it('元の部屋に重ね直すと、描き込んだ絵とほぼ同じになる', () => {
    expect(result?.error).toBeLessThan(4)
  })

  it('家具の中は不透明、外は透明', () => {
    const r = result
    if (r === null) throw new Error('切り出せていない')
    const w = r.box.x1 - r.box.x0
    const alphaAt = (x: number, y: number) => r.item[((y - r.box.y0) * w + (x - r.box.x0)) * 4 + 3]
    expect(alphaAt(110, 100)).toBe(255)
    expect(alphaAt(150, 150)).toBe(0)
  })

  it('探す範囲が家具を切っていたら、端に触れていると知らせる', () => {
    expect(result?.touchesSearchEdge).toBe(false)
    expect(cutRoomItem(room(), drawn(), { x0: 0, y0: 0, x1: 110, y1: S }, SMALL)?.touchesSearchEdge).toBe(true)
  })

  it('白くてなめらかな物（ふかふかのラグ）は、床より明るくても光にせず、家具にする', () => {
    const rug = room()
    for (let y = 140; y < 190; y++) {
      for (let x = 40; x < 160; x++) {
        const edge = x < 42 || x >= 158 || y < 142 || y >= 188
        set(rug, x, y, edge ? [150, 140, 130] : [246, 242, 235])
      }
    }
    const r = cutRoomItem(room(), rug, ALL, SMALL)
    const box = r?.itemBox
    expect(box).toBeDefined()
    for (const [got, want] of [
      [box?.x0, 40],
      [box?.y0, 140],
      [box?.x1, 160],
      [box?.y1, 190],
    ] as const) expect(Math.abs((got ?? -99) - want)).toBeLessThanOrEqual(1)
    expect(r?.pixels.glow).toBeLessThan(100)
  })

  it('影の色みは shadowSaturate の量だけ残す（1 でそのまま、0 で灰色）', () => {
    const tinted = room()
    for (let y = 140; y < 190; y++) for (let x = 40; x < 160; x++) set(tinted, x, y, at(tinted, x, y).map((v, c) => v * [0.9, 0.7, 0.7][c]!) as Color)
    const shadowAt = (k: number) => {
      const r = cutRoomItem(room(), tinted, ALL, { ...SMALL, shadowSaturate: k })
      if (r === null || r.shadow === null) throw new Error('影がない')
      const w = r.box.x1 - r.box.x0
      const o = ((165 - r.box.y0) * w + (100 - r.box.x0)) * 3
      return Array.from(r.shadow.subarray(o, o + 3))
    }
    const [r1, g1, b1] = shadowAt(1)
    expect((r1 ?? 0) - (g1 ?? 0)).toBeGreaterThan(40)
    expect(Math.abs((g1 ?? 0) - (b1 ?? 0))).toBeLessThanOrEqual(2)
    const gray = shadowAt(0)
    expect(Math.max(...gray) - Math.min(...gray)).toBeLessThanOrEqual(2)
  })

  it('埋める範囲（fill）：家具の色が元の部屋と同じで穴になった所を、範囲の中だけ埋める', () => {
    // 箱の中の下の帯（y 106〜127）を、元の部屋と同じ色にする（机のいすの座面が床と同じ色だったように）
    const img = drawn()
    const floor = room().planes
    for (let y = 106; y < 128; y++) for (let x = 84; x < 136; x++) for (let k = 0; k < 3; k++) (img.planes[k] as Float32Array)[y * S + x] = Math.min(255, (floor[k]?.[y * S + x] ?? 0) * 1.01 + 2)
    const alphaAt = (r: ReturnType<typeof cutRoomItem>, x: number, y: number) => {
      if (r === null) throw new Error('切り出せていない')
      return r.item[((y - r.box.y0) * (r.box.x1 - r.box.x0) + (x - r.box.x0)) * 4 + 3]
    }
    const plain = cutRoomItem(room(), img, ALL, SMALL)
    expect(alphaAt(plain, 110, 117)).toBe(0)
    const filled = cutRoomItem(room(), img, ALL, SMALL, [{ x0: 82, y0: 100, x1: 138, y1: 130 }])
    expect(alphaAt(filled, 110, 117)).toBe(255)
    expect(alphaAt(filled, 150, 150)).toBe(0)
    // 穴がすっかり収まらない範囲では埋めない
    expect(alphaAt(cutRoomItem(room(), img, ALL, SMALL, [{ x0: 82, y0: 100, x1: 110, y1: 130 }]), 100, 117)).toBe(0)
  })

  it('何も描き込まれていなければ null', () => {
    expect(cutRoomItem(room(), room(), ALL, SMALL)).toBeNull()
  })
})

describe('切り出しの道具', () => {
  const W = 9
  const point = () => {
    const m = new Uint8Array(W * W)
    m[4 * W + 4] = 1
    return m
  }

  it('太らせる・やせさせる・閉じる（円）', () => {
    const d = dilate(point(), W, W, 2)
    expect(d.reduce((a, b) => a + b, 0)).toBe(13)
    expect(erode(d, W, W, 1).reduce((a, b) => a + b, 0)).toBe(5)
    // 太さ3の棒に、1画素のすき間
    const gap = new Uint8Array(W * W)
    for (let y = 3; y <= 5; y++) for (let x = 0; x < W; x++) if (x !== 4) gap[y * W + x] = 1
    expect(closeMask(gap, W, W, 1)[4 * W + 4]).toBe(1)
  })

  it('穴を埋める（端につながる所は埋めない。大きさの上限）', () => {
    const ring = new Uint8Array(W * W)
    for (let y = 2; y <= 6; y++) for (let x = 2; x <= 6; x++) ring[y * W + x] = x === 2 || x === 6 || y === 2 || y === 6 ? 1 : 0
    expect(fillHoles(ring, W, W)[4 * W + 4]).toBe(1)
    expect(fillHoles(ring, W, W)[0]).toBe(0)
    expect(fillHoles(ring, W, W, 8)[4 * W + 4]).toBe(0)
  })

  it('つながった所ごとに数える（4方向・8方向）', () => {
    const m = new Uint8Array(W * W)
    m[0] = 1
    m[W + 1] = 1
    expect(components(m, W, W, 4).stats).toHaveLength(3)
    expect(components(m, W, W, 8).stats).toHaveLength(2)
  })

  it('ぼかしても合計は変わらない・最小と最大', () => {
    const f = Float32Array.from(point(), (v) => v * 100)
    expect(gaussianBlur(f, W, W, 1).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 1)
    expect(rankFilter(f, W, W, 1, 'max').reduce((a, b) => a + b, 0)).toBe(900)
    expect(rankFilter(f, W, W, 1, 'min').reduce((a, b) => a + b, 0)).toBe(0)
  })

  it('ずれを測る', () => {
    const a = new Float32Array(40 * 40)
    for (let i = 0; i < a.length; i++) a[i] = (i * 7919) % 255
    const b = new Float32Array(40 * 40)
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) b[y * 40 + x] = a[Math.max(0, y - 1) * 40 + Math.max(0, x - 2)] ?? 0
    expect(estimateShift(a, b, 40, 40, 3)).toEqual({ dx: 2, dy: 1 })
    expect(estimateShift(a, a, 40, 40, 3)).toEqual({ dx: 0, dy: 0 })
  })

  it('縮めたときに整数の画素になる所まで広げる（1536 → 1080 は 64 画素ごと）', () => {
    expect(alignedBox({ x0: 70, y0: 130, x1: 200, y1: 2750 }, 1536, 2752, 1080)).toEqual({ x0: 64, y0: 128, x1: 256, y1: 2752 })
  })

  it('まわりを埋めて置く', () => {
    const out = padLayer(new Uint8ClampedArray([1, 2, 3, 4]), { x0: 1, y0: 1, x1: 3, y1: 2 }, { x0: 0, y0: 0, x1: 3, y1: 2 }, 2, [9, 9])
    expect(Array.from(out)).toEqual([9, 9, 9, 9, 9, 9, 9, 9, 1, 2, 3, 4])
  })
})

describe('切り出しの設定（assets.config.json の roomCut）', () => {
  const raw = JSON.parse(readFileSync('scripts/assets/assets.config.json', 'utf8')) as Record<string, unknown>
  const config = parseAssetConfig(raw)
  const balance = JSON.parse(readFileSync('src/data/game/balance.json', 'utf8')) as { room: { slots: { id: string; kind: string; x: number; y: number; layer: number }[] } }
  const roomCut = raw['roomCut'] as Record<string, unknown> & { slots: Record<string, unknown> }

  it('部屋の6か所すべてに範囲があり、ラグの場所だけが、いちばん下に敷く物', () => {
    expect(Object.keys(config.roomCut.slots).sort()).toEqual(balance.room.slots.map((s) => s.id).sort())
    for (const s of balance.room.slots) expect(config.roomCut.slots[s.id]?.bottom).toBe(s.kind === 'rug')
  })

  it('部屋に描き込んだ絵がまだない家具の仮の絵（balance.json の場所の x・y）は、その場所の目安の範囲の中', () => {
    for (const s of balance.room.slots) {
      const guide = config.roomCut.slots[s.id]?.guide
      expect(guide !== undefined && s.x > guide[0] && s.x < guide[2] && s.y > guide[1] && s.y < guide[3], s.id).toBe(true)
    }
  })

  it('ラグでない場所どうしの限界は重ならない（重なってよい場所を除く。重なる設定は止める）', () => {
    const slots = Object.entries(config.roomCut.slots).filter(([, s]) => !s.bottom)
    for (const [i, [ia, a]] of slots.entries()) {
      for (const [ib, b] of slots.slice(i + 1)) if (!a.overlaps.includes(ib) && !b.overlaps.includes(ia)) expect(pctOverlap(a.limit, b.limit), `${ia} と ${ib}`).toBe(false)
    }
    const bad = { ...roomCut, slots: { ...roomCut.slots, wall_right: { guide: [77, 14, 89, 29], limit: [76, 8, 90, 35], search: [68, 4, 100, 46] } } }
    expect(() => parseAssetConfig({ ...raw, roomCut: bad })).toThrow(/重なっています/)
  })

  it('重なってよい場所は、重ねる順で、いつも手前にある（壁の物 → 窓のそば）', () => {
    const layer = (id: string) => (balance.room.slots.find((s) => s.id === id) as { layer?: number } | undefined)?.layer ?? -1
    const pairs = Object.entries(config.roomCut.slots).flatMap(([id, s]) => s.overlaps.map((o) => [id, o] as const))
    expect(pairs.length).toBeGreaterThan(0)
    for (const [back, front] of pairs) expect(layer(back), `${back} → ${front}`).toBeLessThan(layer(front))
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, slots: { ...roomCut.slots, rug: { ...(roomCut.slots['rug'] as object), overlaps: ['nowhere'] } } } })).toThrow(/overlaps/)
  })

  it('目安は限界の中、限界は探す範囲の中。知らない値は止める', () => {
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, slots: { a: { guide: [0, 0, 50, 50], limit: [0, 0, 40, 40], search: [0, 0, 60, 60] } } } })).toThrow(/目安/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, slots: { a: { guide: [0, 0, 10, 10], limit: [0, 0, 40, 40], search: [0, 0, 30, 30] } } } })).toThrow(/探す範囲/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { moon_lamp: { glowy: 1 } } } })).toThrow(/切り出しの値ではありません/)
    expect(parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { smallHole: 10, fill: [[1, 2, 3, 4]] } } } }).roomCut.items['desk']).toEqual({ smallHole: 10, fill: [[1, 2, 3, 4]] })
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [[5, 2, 3, 4]] } } } })).toThrow(/左 < 右/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [] } } } })).toThrow(/fill/)
  })
})
