import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { emptyAssetManifest, parseAssetManifest } from './assets'
import { assetIssues, assets, characterImage, content } from './index'

const ids = { characterIds: new Set(['cafe_staff']), backgroundIds: new Set(['cafe', 'entrance']) }
const image = { src: 'assets/char/cafe_staff/normal.webp?v=abc123', width: 718, height: 1200 }

describe('画像の一覧', () => {
  it('一覧がなければ空（すべて仮の絵）', () => {
    expect(parseAssetManifest(undefined, ids)).toEqual({ manifest: emptyAssetManifest(), issues: [] })
  })

  it('正しい項目を読み込む', () => {
    const raw = { characters: { cafe_staff: { normal: image, smile: image } }, backgrounds: { cafe: { ...image, src: 'assets/bg/cafe.webp' }, entrance: { ...image, src: 'assets/bg/entrance.webp' } }, maps: { town: { ...image, src: 'assets/map/town.webp' } } }
    const { manifest, issues } = parseAssetManifest(raw, ids)
    expect(issues).toEqual([])
    expect(manifest.characters['cafe_staff']?.smile).toEqual(image)
    expect(manifest.backgrounds['cafe']?.src).toBe('assets/bg/cafe.webp')
    expect(manifest.backgrounds['entrance']?.src).toBe('assets/bg/entrance.webp')
    expect(manifest.maps['town']?.src).toBe('assets/map/town.webp')
  })

  it('知らないキャラクター・施設・表情、壊れた画像の情報は除いて知らせる', () => {
    const raw = {
      characters: { friend: { normal: image }, cafe_staff: { angry: image, normal: { ...image, width: 0 } } },
      backgrounds: { park: image, cafe: { ...image, src: '../secret.png' } },
      maps: { town: 3 },
    }
    const { manifest, issues } = parseAssetManifest(raw, ids)
    expect(manifest.characters).toEqual({ cafe_staff: {} })
    expect(manifest.backgrounds).toEqual({})
    expect(manifest.maps).toEqual({})
    expect(issues.map((i) => i.path)).toEqual(['characters.friend', 'characters.cafe_staff.angry', 'characters.cafe_staff.normal', 'backgrounds.park', 'backgrounds.cafe', 'maps.town'])
  })

  it('マップの小さい絵（small）を読む。壊れていれば小さい絵だけを除いて知らせる（Phase 6 区切り3）', () => {
    const map = { src: 'assets/map/town.webp?v=abc', width: 1080, height: 1935 }
    const small = { src: 'assets/map/town_small.webp?v=def', width: 360, height: 645 }
    const { manifest, issues } = parseAssetManifest({ maps: { town: { ...map, small }, downtown: { ...map, small: { src: 'x.png' } } } }, ids)
    expect(manifest.maps['town']).toEqual({ ...map, small })
    expect(manifest.maps['downtown']).toEqual(map)
    expect(issues.map((i) => i.path)).toEqual(['maps.downtown.small'])
  })

  it('部屋に描き込んだ家具：家具・影・光と範囲を読む。範囲が絵の外・画像の情報が壊れているものは除いて知らせる', () => {
    const layer = (name: string) => ({ src: `assets/room/${name}.webp?v=abc`, width: 90, height: 120 })
    const cut = { box: { x: 4, y: 20, w: 12.5, h: 7 }, itemBox: { x: 5, y: 21, w: 9, h: 5 }, item: layer('wall_clock'), shadow: layer('wall_clock_shadow'), glow: null }
    const raw = { roomFurniture: { wall_clock: cut, out: { ...cut, box: { x: 95, y: 20, w: 10, h: 7 } }, broken: { ...cut, shadow: { src: 'x.png' } } } }
    const { manifest, issues } = parseAssetManifest(raw, ids)
    expect(manifest.roomFurniture).toEqual({ wall_clock: cut })
    expect(issues.map((i) => i.path)).toEqual(['roomFurniture.out', 'roomFurniture.broken'])
  })
})

describe('実際の画像の一覧（src/data/assets/manifest.json）', () => {
  it('問題が1件もない', () => {
    expect(assetIssues).toEqual([])
  })

  it('立ち絵は、どの表情も同じ大きさ（表情を変えても位置がずれない）', () => {
    for (const [id, images] of Object.entries(assets.characters)) {
      const sizes = new Set(Object.values(images).map((i) => `${i.width}x${i.height}`))
      expect(sizes.size, id).toBe(1)
    }
  })

  it('部屋に描き込んだ家具：家具の絵のキーで、家具そのものの範囲は切り出した範囲の中', () => {
    const keys = new Set(content.furniture.map((f) => f.image))
    for (const [key, cut] of Object.entries(assets.roomFurniture)) {
      expect(keys.has(key), key).toBe(true)
      const { box, itemBox } = cut
      expect(itemBox.x >= box.x && itemBox.y >= box.y && itemBox.x + itemBox.w <= box.x + box.w + 1e-6 && itemBox.y + itemBox.h <= box.y + box.h + 1e-6, key).toBe(true)
    }
  })

  it('部屋に描き込んだ家具：ラグでない場所どうしの家具は重ならない（組み合わせても、ほかの場所の家具を隠さない。接する所の 0.4% と、重なってよい場所を除く）', () => {
    const slotOf = new Map(content.furniture.map((f) => [f.image, content.balance.room.slots.find((s) => s.id === f.slot)]))
    // 重なってよい場所（scripts/assets/assets.config.json の roomCut.slots の overlaps。壁の物は、窓のそばの家具の奥にある）
    const cutSlots = (JSON.parse(readFileSync(fileURLToPath(new URL('../../scripts/assets/assets.config.json', import.meta.url)), 'utf8')) as { roomCut: { slots: Record<string, { overlaps?: string[] }> } }).roomCut.slots
    const allowed = (a?: string, b?: string) => a !== undefined && b !== undefined && ((cutSlots[a]?.overlaps ?? []).includes(b) || (cutSlots[b]?.overlaps ?? []).includes(a))
    // ラグと布団・カーテン（いちばん奥に重ねる。Phase 10）は除く
    const cuts = Object.entries(assets.roomFurniture).filter(([key]) => slotOf.get(key)?.kind !== 'rug' && slotOf.get(key)?.kind !== 'cover')
    for (const [i, [a, ca]] of cuts.entries()) {
      for (const [b, cb] of cuts.slice(i + 1)) {
        if (slotOf.get(a)?.id === slotOf.get(b)?.id || allowed(slotOf.get(a)?.id, slotOf.get(b)?.id)) continue
        const A = ca.itemBox
        const B = cb.itemBox
        const e = 0.4
        const overlap = A.x + e < B.x + B.w && B.x + e < A.x + A.w && A.y + e < B.y + B.h && B.y + e < A.y + A.h
        expect(overlap, `${a} と ${b}`).toBe(false)
      }
    }
  })

  // 絵がまだ届いていない家具（届くまでは仮の絵 furnitureArt.ts を出す）。絵を取り込んだら、ここから消す
  const FURNITURE_IMAGES_PENDING: string[] = []

  it('家具だけの絵（fur_〜）：すべての家具にあり（届く前の絵を除く）、長い辺は assets.config.json の furnitureSize 以下（カタログ・持ち物の小さな絵）', () => {
    const { furnitureSize } = JSON.parse(readFileSync(fileURLToPath(new URL('../../scripts/assets/assets.config.json', import.meta.url)), 'utf8')) as { furnitureSize: number }
    for (const f of content.furniture) {
      const image = assets.furniture[f.image]
      if (FURNITURE_IMAGES_PENDING.includes(f.image)) {
        expect(image, `${f.id}：絵を取り込んだら FURNITURE_IMAGES_PENDING から消してください`).toBeUndefined()
        continue
      }
      expect(image, f.id).toBeDefined()
      if (image !== undefined) expect(Math.max(image.width, image.height), f.id).toBeLessThanOrEqual(furnitureSize)
    }
  })

  it('表情の画像がなければ通常の画像を使う', () => {
    const normal = assets.characters['cafe_staff']?.normal
    if (normal === undefined) return
    expect(characterImage('cafe_staff', 'smile')).toBeDefined()
    expect(characterImage('nobody', 'smile')).toBeUndefined()
  })
})

describe('一覧の画像ファイル', () => {
  it('マップには小さい絵がある（タイトル画面で先に出す）', () => {
    for (const [key, m] of Object.entries(assets.maps)) {
      expect(m.small, key).toBeDefined()
      expect(m.small?.width ?? 0, key).toBeLessThan(m.width)
    }
  })

  it('public/ に実際にある', () => {
    const all = [
      ...Object.values(assets.characters).flatMap((c) => Object.values(c)),
      ...Object.values(assets.backgrounds),
      ...Object.values(assets.maps).flatMap((m) => (m.small === undefined ? [m] : [m, m.small])),
      ...Object.values(assets.roomFurniture).flatMap((c) => [c.item, c.shadow, c.glow].flatMap((l) => (l === null ? [] : [l]))),
    ]
    for (const image of all) {
      const path = fileURLToPath(new URL(`../../public/${image.src.replace(/\?.*$/, '')}`, import.meta.url))
      expect(existsSync(path), image.src).toBe(true)
    }
  })
})
