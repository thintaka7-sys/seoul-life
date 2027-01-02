import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseAssetConfig, pctOverlap } from './config.ts'
import {
  DEFAULT_COVER_CUT,
  DEFAULT_ROOM_CUT,
  alignedBox,
  closeMask,
  components,
  coverOutsideDiff,
  cutCover,
  cutRoomItem,
  dilate,
  eraseCoverRects,
  erode,
  estimateShift,
  fillHoles,
  gaussianBlur,
  padLayer,
  polygonMask,
  rankFilter,
  restoreInsidePolygons,
  removeCoverFragments,
  clearCoverHoles,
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

  it('埋める範囲（fill）の多角形：中はすべて家具にする（元の部屋と同じ色で、外につながる所も）。外は変えない（Phase 10 区切り6 の直し）', () => {
    // 箱の左下の角（輪郭線ごと）を、元の部屋と同じ色にする（白い天板の左下が、白いカーテンと同じ色だったように）。外につながるので、長方形の fill では埋まらない
    const img = drawn()
    const base = room().planes
    for (let y = 106; y < 130; y++) for (let x = 80; x < 100; x++) for (let k = 0; k < 3; k++) (img.planes[k] as Float32Array)[y * S + x] = Math.min(255, (base[k]?.[y * S + x] ?? 0) * 1.01 + 2)
    const alphaAt = (r: ReturnType<typeof cutRoomItem>, x: number, y: number) => {
      if (r === null) throw new Error('切り出せていない')
      return r.item[((y - r.box.y0) * (r.box.x1 - r.box.x0) + (x - r.box.x0)) * 4 + 3]
    }
    expect(alphaAt(cutRoomItem(room(), img, ALL, SMALL, [{ x0: 80, y0: 100, x1: 100, y1: 130 }]), 85, 120)).toBe(0)
    const poly = cutRoomItem(room(), img, ALL, SMALL, [{ points: [[80, 100], [100, 100], [100, 130], [80, 130]] }])
    expect(alphaAt(poly, 85, 120)).toBe(255)
    expect(alphaAt(poly, 84, 125)).toBe(255)
    expect(alphaAt(poly, 110, 117)).toBe(255)
    if (poly === null) throw new Error('切り出せていない')
    expect(poly.box.x0).toBeGreaterThanOrEqual(76)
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

  it('多角形の中の画素（画素の中心で決める。範囲をずらしても同じ）', () => {
    const tri = [[0, 0], [8, 0], [0, 8]] as const
    const m = polygonMask(tri, { x0: 0, y0: 0, x1: W, y1: W })
    // 行 y の中心 y+0.5 では、x+0.5 < 7.5-y の画素が中（辺のちょうど上の中心は、右の辺なら外）
    expect(Array.from({ length: W }, (_, y) => m.slice(y * W, y * W + W).reduce((a, b) => a + b, 0))).toEqual([7, 6, 5, 4, 3, 2, 1, 0, 0])
    const shifted = polygonMask(tri.map(([x, y]) => [x + 100, y + 50] as const), { x0: 100, y0: 50, x1: 100 + W, y1: 50 + W })
    expect(Array.from(shifted)).toEqual(Array.from(m))
    // 範囲の外にはみ出す多角形も、範囲の中だけ
    expect(polygonMask([[-5, -5], [20, -5], [20, 20], [-5, 20]], { x0: 0, y0: 0, x1: 3, y1: 2 }).every((v) => v === 1)).toBe(true)
  })

  it('多角形の中だけ、かけらの直しで透明にした所を戻す', () => {
    const w = 4
    const orig = new Uint8ClampedArray(w * w * 4).fill(255)
    const item = Uint8ClampedArray.from(orig)
    for (let i = 0; i < w * w; i++) item[i * 4 + 3] = 0
    const { item: out, restored } = restoreInsidePolygons(item, orig, { x0: 10, y0: 10, x1: 14, y1: 14 }, [{ points: [[10, 10], [12, 10], [12, 14], [10, 14]] }])
    expect(restored).toBe(8)
    expect(Array.from({ length: w * w }, (_, i) => out[i * 4 + 3])).toEqual([255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0])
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

  const furnitureSlots = balance.room.slots.filter((s) => s.kind !== 'cover')
  const coverSlots = balance.room.slots.filter((s) => s.kind === 'cover')

  it('部屋の6か所すべてに範囲があり、ラグの場所だけが、いちばん下に敷く物。布団・カーテンの2か所は covers に範囲がある（Phase 10）', () => {
    expect(Object.keys(config.roomCut.slots).sort()).toEqual(furnitureSlots.map((s) => s.id).sort())
    for (const s of furnitureSlots) expect(config.roomCut.slots[s.id]?.bottom).toBe(s.kind === 'rug')
    expect(Object.keys(config.roomCut.covers).sort()).toEqual(['bedding', 'curtain'])
    expect(coverSlots.map((s) => s.id).sort()).toEqual(['bedding', 'curtain'])
  })

  it('布団・カーテンの印（balance.json の x・y）は、その限界の中。小さな絵の範囲・限界は探す範囲の中。知らない値は止める', () => {
    for (const s of coverSlots) {
      const c = config.roomCut.covers[s.id]
      expect(c !== undefined && s.x > c.limit[0] && s.x < c.limit[2] && s.y > c.limit[1] && s.y < c.limit[3], s.id).toBe(true)
    }
    const covers = roomCut['covers'] as Record<string, Record<string, unknown>>
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, covers: { ...covers, bedding: { ...covers['bedding'], thumb: [0, 0, 100, 100] } } } })).toThrow(/thumb/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, covers: { ...covers, rug: covers['bedding'] } } })).toThrow(/家具の場所/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, coverParams: { shift: 2 } } })).toThrow(/切り出しの値ではありません/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverFix: 'no' } } } })).toThrow(/coverFix/)
    expect(parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverFix: false } } } }).roomCut.items['desk']).toEqual({ coverFix: false })
    // 消す範囲（区切り0 の承認の A）：範囲の並び。布団・カーテンの限界と重ならない範囲は書きまちがい
    expect(parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverErase: [[20, 60, 22, 64], [25, 60, 26, 63]] } } } }).roomCut.items['desk']).toEqual({ coverErase: [[20, 60, 22, 64], [25, 60, 26, 63]] })
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverErase: [] } } } })).toThrow(/coverErase/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverErase: [[22, 60, 20, 64]] } } } })).toThrow(/左 < 右/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { coverErase: [[90, 90, 99, 99]] } } } })).toThrow(/限界/)
    expect(parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { flower_vase: { coverHoles: 8 } } } }).roomCut.items['flower_vase']).toEqual({ coverHoles: 8 })
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { flower_vase: { coverHoles: 0 } } } })).toThrow(/coverHoles/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { flower_vase: { coverHoles: '8' } } } })).toThrow(/coverHoles/)
    expect(config.roomCut.fragment).toEqual({ threshold: 18, warn: 1500 })
  })

  it('部屋に描き込んだ絵がまだない家具の仮の絵（balance.json の場所の x・y）は、その場所の目安の範囲の中', () => {
    for (const s of furnitureSlots) {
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
    const poly = { polygon: [[1, 2], [3, 2], [3, 4]] }
    expect(parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [[1, 2, 3, 4], poly] } } } }).roomCut.items['desk']).toEqual({ fill: [[1, 2, 3, 4], poly] })
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [{ polygon: [[1, 2], [3, 2]] }] } } } })).toThrow(/3つ以上/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [{ polygon: [[1, 2], [3, 2], [3, 120]] }] } } } })).toThrow(/polygon\[2\]/)
    expect(() => parseAssetConfig({ ...raw, roomCut: { ...roomCut, items: { desk: { fill: [{ polygon: [[1, 2], [3, 2], [3, 4]], rect: 1 }] } } } })).toThrow(/だけ/)
  })
})

describe('布団・カーテンの重ね絵（cutCover）と、家具のかけらの直し（removeCoverFragments）。Phase 10', () => {
  const CURTAIN: Color = [245, 245, 240]
  const GREEN: Color = [150, 185, 150]
  /** 元の部屋に、白いカーテン（x 20〜59・y 10〜109）を描いた絵 */
  function withCurtain(color: Color, x1 = 60): RGBPlanes {
    const img = room(150)
    for (let y = 10; y < 110; y++) for (let x = 20; x < x1; x++) set(img, x, y, color)
    return img
  }
  const all = { x0: 0, y0: 0, x1: S, y1: S }

  it('描き替えた所だけを切り出す。新しい色で、中は濃さ 1、まわりは透明', () => {
    const base = withCurtain(CURTAIN)
    const cut = cutCover(base, withCurtain(GREEN), { x0: 5, y0: 2, x1: 90, y1: 130 })
    expect(cut).not.toBeNull()
    if (cut === null) return
    expect(cut.touchesSearchEdge).toBe(false)
    expect(cut.box.x0).toBeLessThanOrEqual(20)
    expect(cut.box.x1).toBeGreaterThanOrEqual(60)
    expect(cut.box.x1).toBeLessThan(70)
    const w = cut.box.x1 - cut.box.x0
    const o = (50 - cut.box.y0) * w + (40 - cut.box.x0)
    expect(cut.alpha[o]).toBeCloseTo(1, 2)
    expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]]).toEqual(GREEN)
    expect(cut.alpha[(cut.box.y1 - cut.box.y0 - 1) * w]).toBeLessThan(0.05)
    expect(cut.pixels).toBeGreaterThan(3500)
  })

  it('新しいカーテンが元より細いときも、元のカーテンが見えていた所をおおう（そこは描き替えた絵の壁の色）', () => {
    const base = withCurtain(CURTAIN)
    const cut = cutCover(base, withCurtain(GREEN, 45), { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const w = cut.box.x1 - cut.box.x0
    const o = (50 - cut.box.y0) * w + (52 - cut.box.x0)
    expect(cut.alpha[o]).toBeCloseTo(1, 2)
    expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]]).toEqual(WALL)
  })

  it('元の絵の線（しわ）が新しい絵で消えた所も、描き替えた所に入る（元のしわが透けない）', () => {
    // 元：白い布団に、6px おきの暗いしわの線（左の縁の線でつながる）。新しい絵：しわのない、同じ白の布団
    const base = withCurtain(CURTAIN)
    for (let y = 10; y < 110; y += 6) for (let x = 20; x < 60; x++) set(base, x, y, [90, 90, 100])
    for (let y = 10; y < 110; y++) set(base, 20, y, [90, 90, 100])
    const cut = cutCover(base, withCurtain(CURTAIN), { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const w = cut.box.x1 - cut.box.x0
    for (const [x, y] of [
      [40, 52],
      [40, 55],
      [30, 88],
    ] as const) {
      const o = (y - cut.box.y0) * w + (x - cut.box.x0)
      expect(cut.alpha[o], `${x},${y}`).toBeCloseTo(1, 2)
      expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]]).toEqual(CURTAIN)
    }
  })

  it('明るさが近く、色味だけがちがう所（淡いピンクの陰と、元の灰色の陰）も、描き替えた所に入る', () => {
    const GRAY: Color = [200, 200, 210]
    const PINK: Color = [212, 196, 204]
    const cut = cutCover(withCurtain(GRAY), withCurtain(PINK), { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const w = cut.box.x1 - cut.box.x0
    const o = (50 - cut.box.y0) * w + (40 - cut.box.x0)
    expect(cut.alpha[o]).toBeCloseTo(1, 2)
    expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]]).toEqual(PINK)
  })

  it('差の小さい所（10）も、描き替えた所に入る。色は合わせず、描き替えた絵の色のまま', () => {
    const GRAY: Color = [200, 200, 210]
    const NEAR: Color = [210, 205, 214]
    const cut = cutCover(withCurtain(GRAY), withCurtain(NEAR), { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const w = cut.box.x1 - cut.box.x0
    const o = (50 - cut.box.y0) * w + (40 - cut.box.x0)
    expect(cut.alpha[o]).toBeCloseTo(1, 2)
    expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]]).toEqual(NEAR)
  })

  it('新しい柄の一部が元の色と同じでも（しまの布団の灰色のしまと、元の布団の影）、輪郭の中の穴は全部うめる。輪郭の縁につながるしまも透けない', () => {
    // 新しい絵：4px おきのしま。半分のしまは元のカーテンと同じ色で、上の縁から下の縁まで続く（輪郭の外につながる）
    const drawn = withCurtain(CURTAIN)
    for (let y = 10; y < 110; y++) for (let x = 20; x < 60; x++) if (x % 8 < 4) set(drawn, x, y, GREEN)
    const cut = cutCover(withCurtain(CURTAIN), drawn, { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const w = cut.box.x1 - cut.box.x0
    for (const [x, y] of [
      [45, 50],
      [45, 12],
      [45, 107],
      [29, 60],
    ] as const) {
      const o = (y - cut.box.y0) * w + (x - cut.box.x0)
      expect(cut.alpha[o], `${x},${y}`).toBeGreaterThan(0.95)
      expect([cut.item[o * 4], cut.item[o * 4 + 1], cut.item[o * 4 + 2]], `${x},${y}`).toEqual(CURTAIN)
    }
  })

  it('探す範囲の外が元の部屋と同じか（coverOutsideDiff）：同じなら 0%、外も描き変わっていれば、その割合', () => {
    const base = withCurtain(CURTAIN)
    const search = { x0: 5, y0: 2, x1: 90, y1: 130 }
    expect(coverOutsideDiff(base, withCurtain(GREEN), search, 8)).toBe(0)
    const drawn = withCurtain(GREEN)
    // 外（x 100〜199 の全部）を少し明るくした（Gemini の絵を合わせただけの絵）
    for (let y = 0; y < S; y++) for (let x = 100; x < S; x++) set(drawn, x, y, at(drawn, x, y).map((v) => v + 12) as Color)
    const outsideCount = S * S - (90 - 5) * (130 - 2)
    expect(coverOutsideDiff(base, drawn, search, 8)).toBeCloseTo(((100 * S) / outsideCount) * 100, 5)
    expect(coverOutsideDiff(base, drawn, search, 20)).toBe(0)
  })

  it('同じ絵なら null。探す範囲の端まで続いていれば、そのことを返す', () => {
    const base = withCurtain(CURTAIN)
    expect(cutCover(base, withCurtain(CURTAIN), all)).toBeNull()
    expect(cutCover(base, withCurtain(GREEN), { x0: 30, y0: 2, x1: 90, y1: 130 })?.touchesSearchEdge).toBe(true)
  })

  it('家具の本体のうち、重ね絵の所で元の部屋とほぼ同じ色で、切り抜きの外につながる画素（元のカーテンのかけら）だけを透明にする。輪郭の中に囲まれた同じ色の所（白い鉢など）は残す', () => {
    const base = withCurtain(CURTAIN)
    const cut = cutCover(base, withCurtain(GREEN), { x0: 5, y0: 2, x1: 90, y1: 130 })
    if (cut === null) throw new Error('切り出せませんでした')
    const cover = new Float32Array(S * S)
    const bw = cut.box.x1 - cut.box.x0
    for (let y = cut.box.y0; y < cut.box.y1; y++) for (let x = cut.box.x0; x < cut.box.x1; x++) cover[y * S + x] = cut.alpha[(y - cut.box.y0) * bw + (x - cut.box.x0)] ?? 0
    // 家具（x 40〜79・y 60〜99）：茶色の本体。左上の 8×8（カーテンの中。切り抜きの端につながる）に元のカーテンの色のかけら、
    // 本体の中に囲まれた 8×8（x 5〜12・y 20〜27。カーテンと同じ色の、本物の家具の部分のつもり。消さない）、
    // 右の x 70〜79（カーテンの外の壁）にも、壁と同じ色の所（家具の一部のつもり。カーテンの外なので消さない）、1画素だけの点（消さない）
    const box = { x0: 40, y0: 60, x1: 80, y1: 100 }
    const w = 40
    const item = new Uint8ClampedArray(w * 40 * 4)
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4
        const enclosed = x >= 5 && x < 13 && y >= 20 && y < 28
        const c: Color = (x < 8 && y < 8) || enclosed ? CURTAIN : x >= 30 ? WALL : x === 15 && y === 35 ? CURTAIN : [120, 80, 50]
        item.set([...c, 255], o)
      }
    }
    const { item: fixed, removed } = removeCoverFragments(item, box, base, cover, 18)
    // 8×8 のかけら（開くと、角の1画素は残る）
    expect(removed).toBeGreaterThanOrEqual(60)
    expect(removed).toBeLessThanOrEqual(64)
    const alphaAt = (x: number, y: number) => fixed[((y - box.y0) * w + (x - box.x0)) * 4 + 3]
    expect(alphaAt(42, 62)).toBe(0)
    expect(alphaAt(55, 80)).toBe(255)
    expect(alphaAt(55, 80)).toBe(255)
    expect(alphaAt(75, 80)).toBe(255)
    // 輪郭の中に囲まれた所は残す
    expect(alphaAt(48, 83)).toBe(255)
    // 1画素だけの点は残す
    expect(fixed[((35 * w + 15) * 4) + 3]).toBeGreaterThan(200)
    // 重ね絵がなければ、何もしない
    expect(removeCoverFragments(item, box, base, new Float32Array(S * S), 18).removed).toBe(0)
  })

  it('coverHoles：重ね絵の所で、元の部屋との差が小さい画素を、家具に囲まれた穴でも透明にする。差の大きい所・重ね絵の外は残す（花びんの花のすき間）', () => {
    const base = withCurtain(CURTAIN)
    const cover = new Float32Array(S * S)
    for (let y = 10; y < 110; y++) for (let x = 20; x < 60; x++) cover[y * S + x] = 1
    // 家具（x 30〜69・y 40〜59）：クリーム色の花びら。中に囲まれた 3×3 の穴（元のカーテンと差 5。消す）、1画素の穴（差 3。消す）、
    // 差 12 の所（花びらの淡い所のつもり。残す）、カーテンの外 x 60〜（壁と同じ色。重ね絵の外なので残す）
    const box = { x0: 30, y0: 40, x1: 70, y1: 60 }
    const w = 40
    const item = new Uint8ClampedArray(w * 20 * 4)
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < w; x++) {
        const gx = x + box.x0
        const hole = x >= 10 && x < 13 && y >= 8 && y < 11
        const c: Color = hole ? [240, 245, 240] : x === 20 && y === 5 ? [245, 242, 240] : x === 5 && y === 5 ? [233, 245, 240] : gx >= 60 ? WALL : [250, 235, 200]
        item.set([...c, 255], (y * w + x) * 4)
      }
    }
    const { item: out, removed } = clearCoverHoles(item, box, base, cover, 8)
    const alphaAt = (x: number, y: number) => out[((y - box.y0) * w + (x - box.x0)) * 4 + 3]
    expect(removed).toBe(10)
    expect(alphaAt(41, 49)).toBe(0)
    expect(alphaAt(50, 45)).toBe(0)
    expect(alphaAt(35, 45)).toBe(255)
    expect(alphaAt(45, 50)).toBe(255)
    expect(alphaAt(65, 50)).toBe(255)
    expect(clearCoverHoles(item, box, base, new Float32Array(S * S), 8).removed).toBe(0)
  })

  it('決めた範囲（coverErase）の中で、重ね絵の濃さに応じて家具の本体を透明にする。範囲の外・重ね絵のない所は変えない', () => {
    // 部屋の幅 10。家具は x 2〜7・y 1〜4（5×3、すべて不透明）。重ね絵は x 0〜4 が濃さ 1、x 5 が 0.4、x 6〜 は 0
    const width = 10
    const cover = new Float32Array(width * 6)
    for (let y = 0; y < 6; y++) for (let x = 0; x < width; x++) cover[y * width + x] = x <= 4 ? 1 : x === 5 ? 0.4 : 0
    const box = { x0: 2, y0: 1, x1: 7, y1: 4 }
    const item = new Uint8ClampedArray(5 * 3 * 4).fill(255)
    // 範囲：x 3〜6・y 1〜3（家具の x 3〜5・y 1〜2 にかかる。x 6 は重ね絵がない）
    const { item: out, removed } = eraseCoverRects(item, box, width, cover, [{ x0: 3, y0: 1, x1: 7, y1: 3 }])
    const alpha = (x: number, y: number) => out[((y - box.y0) * 5 + (x - box.x0)) * 4 + 3]
    expect(alpha(3, 1)).toBe(0)
    expect(alpha(4, 2)).toBe(0)
    expect(alpha(5, 1)).toBe(153) // 濃さ 0.4 の所は少しだけ
    expect(alpha(6, 1)).toBe(255) // 重ね絵のない所は変えない
    expect(alpha(2, 1)).toBe(255) // 範囲の外
    expect(alpha(3, 3)).toBe(255) // 範囲の外（下）
    expect(removed).toBe(4)
    // 色は変えない。もとの配列も変えない
    expect(out[0]).toBe(255)
    expect(item[(1 * 4) + 3]).toBe(255)
  })

  it('既定の値', () => {
    expect(DEFAULT_COVER_CUT).toEqual({ noise: 8, blur: 1, minArea: 1200, close: 10, feather: 1.5, outside: 1 })
  })
})
