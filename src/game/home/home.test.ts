import { describe, expect, it } from 'vitest'
import type { Balance, Furniture } from '../../data/types'
import { DEFAULT_BALANCE } from '../../data/validate'
import { CURRENT_SAVE_VERSION, createNewSave, type SaveData } from '../../storage/saveData'
import { parseSaveText } from '../../storage/saveStore'
import { settleGrowth } from '../progression/growth'
import { acquireFurniture, buyFurniture, isInCatalog, isMovedIn, newlyBuyable, newlyListedByEvents, placeFurniture, placedFurniture, purchaseState, visibleSlots } from './home'

const T = '2026-11-25T10:00:00.000Z'
const NOW = '2026-11-26T09:00:00.000Z'
const levels: Balance['levels'] = { thresholds: [0, 100, 250, 450], stepAfter: 300 }
const room = DEFAULT_BALANCE.room

const item = (id: string, slot: string, price: number | null, level: number | null, milestone: number | null = null): Furniture => ({
  id,
  nameJa: id,
  slot,
  price,
  level,
  milestone,
  image: id.replace('furniture', 'img'),
  vocab: null,
  reviewed: false,
})
const clock = item('furniture_001', 'wall_left', 80, 1)
const poster = item('furniture_002', 'wall_left', 100, 2)
const rug = item('furniture_016', 'rug', 120, 3)
const gift = item('furniture_018', 'wall_left', null, null, 7)
const furniture = [clock, poster, rug, gift]

function save(coins: number, xp = 0, patch: Partial<SaveData> = {}): SaveData {
  const s = createNewSave(T)
  return { ...s, stats: { ...s.stats, coins, xp }, ...patch }
}

describe('引っ越し', () => {
  it('movedInAfter のイベントを終えたら、引っ越しを終えた', () => {
    const s = save(0)
    expect(isMovedIn(s.progress, room)).toBe(false)
    expect(isMovedIn({ ...s.progress, completedEvents: [room.movedInAfter] }, room)).toBe(true)
  })
})

describe('カタログで買う', () => {
  it('レベル・コインが足りていれば買え、コインが減り、空いた場所に置かれる', () => {
    const s = save(200)
    expect(purchaseState(clock, s, levels)).toEqual({ kind: 'available', price: 80 })
    const bought = buyFurniture(s, clock, levels, NOW)
    expect(bought.stats.coins).toBe(120)
    expect(bought.home.owned['furniture_001']).toEqual({ at: NOW })
    expect(bought.home.placement['wall_left']).toBe('furniture_001')
    expect(bought.updatedAt).toBe(NOW)
    expect(purchaseState(clock, bought, levels)).toEqual({ kind: 'owned' })
  })

  it('同じ場所にもう置いてあれば、買っても置き換えない（持ち物に入る）', () => {
    const first = buyFurniture(save(500, 100), clock, levels, NOW)
    const second = buyFurniture(first, poster, levels, NOW)
    expect(second.home.owned['furniture_002']).toBeDefined()
    expect(second.home.placement['wall_left']).toBe('furniture_001')
  })

  it('レベルが足りない・コインが足りない・持っている・節目専用は買えない（同じ save のまま）', () => {
    const s = save(1000, 0)
    expect(purchaseState(poster, s, levels)).toEqual({ kind: 'level', level: 2 })
    expect(buyFurniture(s, poster, levels, NOW)).toBe(s)
    const poor = save(50)
    expect(purchaseState(clock, poor, levels)).toEqual({ kind: 'coins', short: 30 })
    expect(buyFurniture(poor, clock, levels, NOW)).toBe(poor)
    expect(purchaseState(gift, s, levels)).toEqual({ kind: 'milestone', days: 7 })
    expect(buyFurniture(s, gift, levels, NOW)).toBe(s)
    const owned = buyFurniture(s, clock, levels, NOW)
    expect(buyFurniture(owned, clock, levels, NOW)).toBe(owned)
  })

  it('レベルが上がって新しく買えるようになる家具（節目専用は入れない）', () => {
    expect(newlyBuyable(furniture, 1, 3, []).map((f) => f.id)).toEqual(['furniture_002', 'furniture_016'])
    expect(newlyBuyable(furniture, 2, 3, []).map((f) => f.id)).toEqual(['furniture_016'])
    expect(newlyBuyable(furniture, 3, 3, [])).toEqual([])
  })
})

describe('置く・外す', () => {
  const owning = acquireFurniture(acquireFurniture(save(0), clock, T), poster, T)

  it('持っていて、場所に合う家具を置き換える。外すこともできる', () => {
    const swapped = placeFurniture(owning, 'wall_left', poster, NOW)
    expect(swapped.home.placement['wall_left']).toBe('furniture_002')
    const removed = placeFurniture(swapped, 'wall_left', null, NOW)
    expect(removed.home.placement['wall_left']).toBeUndefined()
    expect(removed.home.owned['furniture_002']).toBeDefined()
  })

  it('持っていない・場所に合わない・同じものを置く・置いていない場所を外す、は何もしない', () => {
    expect(placeFurniture(owning, 'wall_left', gift, NOW)).toBe(owning)
    expect(placeFurniture(owning, 'rug', poster, NOW)).toBe(owning)
    expect(placeFurniture(owning, 'wall_left', clock, NOW)).toBe(owning)
    expect(placeFurniture(owning, 'rug', null, NOW)).toBe(owning)
  })

  it('部屋に置いてある家具は、奥から順（ラグが先）。データにない・場所に合わない・持っていないものは出さない', () => {
    let s = acquireFurniture(acquireFurniture(save(0), clock, T), rug, T)
    expect(placedFurniture(s, room, furniture).map((p) => p.slot.id)).toEqual(['rug', 'wall_left'])
    s = { ...s, home: { ...s.home, placement: { ...s.home.placement, wall_right: 'furniture_001', window: 'furniture_999', floor_left: 'furniture_002' } } }
    expect(placedFurniture(s, room, furniture).map((p) => `${p.slot.id}:${p.item.id}`)).toEqual(['rug:furniture_016', 'wall_left:furniture_001'])
  })
})

describe('布団・カーテン（kind が cover の場所。GAME_SPEC 6-3「部屋の模様替え」。Phase 10）', () => {
  const pink = item('furniture_056', 'bedding', 200, 1)
  const green = item('furniture_059', 'curtain', 200, 1)
  const story = { ...item('furniture_057', 'bedding', null, null), giftEvent: 'event_101' }
  const all = [...furniture, pink, green, story]

  it('場所は家具の6か所のあとに布団・カーテンの2か所。家具の場所より奥（layer が小さい）で、最初の物の名前がある', () => {
    expect(room.slots.map((s) => s.id)).toEqual(['wall_left', 'wall_right', 'window', 'floor_left', 'floor_right', 'rug', 'bedding', 'curtain'])
    const covers = room.slots.filter((s) => s.kind === 'cover')
    const minFurnitureLayer = Math.min(...room.slots.filter((s) => s.kind !== 'cover').map((s) => s.layer))
    for (const c of covers) {
      expect(c.layer, c.id).toBeLessThan(minFurnitureLayer)
      expect(c.defaultNameJa, c.id).toBeTruthy()
    }
  })

  it('布団（カーテン）を1つでも持つまで、「部屋を飾る」に布団（カーテン）の場所を出さない', () => {
    const s = save(500)
    expect(visibleSlots(s, room, all).map((x) => x.id)).toEqual(['wall_left', 'wall_right', 'window', 'floor_left', 'floor_right', 'rug'])
    const withPink = buyFurniture(s, pink, levels, NOW)
    expect(visibleSlots(withPink, room, all).map((x) => x.id)).toContain('bedding')
    expect(visibleSlots(withPink, room, all).map((x) => x.id)).not.toContain('curtain')
  })

  it('最初は置いていない（＝最初の布団・カーテン）。買う・もらうと、空いているのでそこに置かれ、奥（家具より先）に並ぶ', () => {
    const s = buyFurniture(buyFurniture(save(800, 300), clock, levels, NOW), rug, levels, NOW)
    expect(s.home.placement['bedding']).toBeUndefined()
    const got = acquireFurniture(s, story, NOW)
    expect(got.home.placement['bedding']).toBe('furniture_057')
    const withCurtain = buyFurniture(got, green, levels, NOW)
    expect(placedFurniture(withCurtain, room, all).map((p) => p.item.id)).toEqual(['furniture_057', 'furniture_059', 'furniture_016', 'furniture_001'])
  })

  it('布団を替える・最初の布団に戻す（場所を外す）', () => {
    const s = buyFurniture(acquireFurniture(save(500), story, NOW), pink, levels, NOW)
    expect(s.home.placement['bedding']).toBe('furniture_057')
    const swapped = placeFurniture(s, 'bedding', pink, NOW)
    expect(swapped.home.placement['bedding']).toBe('furniture_056')
    const back = placeFurniture(swapped, 'bedding', null, NOW)
    expect(back.home.placement['bedding']).toBeUndefined()
    expect(back.home.owned['furniture_056']).toBeDefined()
    expect(placedFurniture(back, room, all)).toEqual([])
    // 布団の場所にカーテンは置けない
    expect(placeFurniture(buyFurniture(back, green, levels, NOW), 'bedding', green, NOW).home.placement['bedding']).toBeUndefined()
  })

  it('セーブデータの形は v9 のまま（Q2）。布団・カーテンの欄のない前のデータは、そのまま読めて、最初の布団・カーテンになる', () => {
    expect(CURRENT_SAVE_VERSION).toBe(9)
    const old = buyFurniture(save(500), clock, levels, NOW)
    const loaded = parseSaveText(JSON.stringify(old))
    expect(loaded.kind).toBe('ok')
    if (loaded.kind !== 'ok') return
    expect(loaded.migratedFrom).toBeNull()
    expect(loaded.data.home.placement).toEqual({ wall_left: 'furniture_001' })
    expect(placedFurniture(loaded.data, room, all).map((p) => p.slot.id)).toEqual(['wall_left'])
    expect(visibleSlots(loaded.data, room, all).some((s) => s.kind === 'cover')).toBe(false)
    // 布団を置いたデータも、同じ形で保存・読み込みできる
    const withPink = buyFurniture(loaded.data, pink, levels, NOW)
    const again = parseSaveText(JSON.stringify(withPink))
    expect(again.kind === 'ok' && again.data.home.placement['bedding']).toBe('furniture_056')
  })

  it('試しに置いてみる：持っていない布団も、布団の場所に置いて見せる', () => {
    const s = save(0)
    expect(placedFurniture(s, room, all, pink).map((p) => `${p.slot.id}:${p.item.id}`)).toEqual(['bedding:furniture_056'])
  })
})

describe('試しに置いてみる', () => {
  it('その家具の場所に、持っていなくても置いて見せる（ほかの場所はそのまま。セーブデータは変えない）', () => {
    const s = acquireFurniture(acquireFurniture(save(0), clock, T), rug, T)
    const shown = placedFurniture(s, room, furniture, poster)
    expect(shown.map((p) => `${p.slot.id}:${p.item.id}`)).toEqual(['rug:furniture_016', 'wall_left:furniture_002'])
    expect(s.home.placement['wall_left']).toBe('furniture_001')
    expect(placedFurniture(save(0), room, furniture, gift).map((p) => p.item.id)).toEqual(['furniture_018'])
  })
})

describe('節目専用の家具', () => {
  const balance: Balance = { ...DEFAULT_BALANCE, levels, stampMilestones: [{ days: 3, coins: 30 }, { days: 7, coins: 50 }] }
  const ctx = { balance, achievements: [], events: [], chapters: [], furniture }
  const stamps = (n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`)

  it('節目に届いたら、コインと一緒にもらい、空いていれば置く', () => {
    const s = save(0, 0, { daily: { stamps: stamps(7), rewards: {} } })
    const g = settleGrowth(s, ctx)
    expect(g.milestones).toEqual([3, 7])
    expect(g.furniture).toEqual(['furniture_018'])
    expect(g.save.home.owned['furniture_018']).toEqual({ at: s.updatedAt })
    expect(g.save.home.placement['wall_left']).toBe('furniture_018')
    expect(settleGrowth(g.save, ctx).save).toBe(g.save)
  })

  it('前に受け取った節目（家具が入る前）の家具も、あとから渡す', () => {
    const s = save(0, 0, { daily: { stamps: stamps(8), rewards: { '3': { at: T }, '7': { at: T } } } })
    const g = settleGrowth(s, ctx)
    expect(g.coins).toBe(0)
    expect(g.milestones).toEqual([])
    expect(g.furniture).toEqual(['furniture_018'])
  })

  it('節目に届いていなければ、もらわない', () => {
    const g = settleGrowth(save(0, 0, { daily: { stamps: stamps(6), rewards: {} } }), ctx)
    expect(g.furniture).toEqual([])
    expect(g.save.home.owned['furniture_018']).toBeUndefined()
  })

  it('レベルが上がったら、新しく買えるようになった家具を知らせる', () => {
    const s = save(0, 260, { stats: { xp: 260, coins: 0, levelShown: 1 } })
    const g = settleGrowth(s, ctx)
    expect(g.levelUp).toBe(3)
    expect(g.catalog).toEqual(['furniture_002', 'furniture_016'])
  })
})

describe('物語とつながる家具（afterEvent）・物語の中でもらう家具（giftEvent）。GAME_SPEC 6-3', () => {
  // お菓子のかご（Lv.2。event_014 のあとでカタログに並ぶ）と、写真の額（event_020 を終えたときにもらう）
  const basket: Furniture = { ...item('furniture_022', 'floor_right', 150, 2), afterEvent: 'event_014' }
  const frame: Furniture = { ...item('furniture_024', 'wall_right', null, null), giftEvent: 'event_020' }
  const all = [...furniture, basket, frame]
  const balance: Balance = { ...DEFAULT_BALANCE, levels, stampMilestones: [] }
  const ctx = { balance, achievements: [], events: [], chapters: [], furniture: all }
  const done = (ids: string[], coins = 1000, xp = 300) => save(coins, xp, { stats: { xp, coins, levelShown: levelShownFor(xp) }, progress: { ...createNewSave(T).progress, completedEvents: ids } })
  const levelShownFor = (xp: number) => (xp >= 250 ? 3 : xp >= 100 ? 2 : 1)

  it('物語とつながる家具は、イベントを終えるまでカタログに出さず、買えない。終えたら、レベルの条件と両方で買える', () => {
    const before = done([])
    expect(isInCatalog(basket, before.progress.completedEvents)).toBe(false)
    expect(purchaseState(basket, before, levels)).toEqual({ kind: 'story', eventId: 'event_014' })
    expect(buyFurniture(before, basket, levels, NOW)).toBe(before)
    const after = done(['event_014'])
    expect(isInCatalog(basket, after.progress.completedEvents)).toBe(true)
    expect(purchaseState(basket, after, levels)).toEqual({ kind: 'available', price: 150 })
    const low = done(['event_014'], 1000, 0)
    expect(purchaseState(basket, low, levels)).toEqual({ kind: 'level', level: 2 })
    // afterEvent のない家具は、今までどおり
    expect(isInCatalog(clock, [])).toBe(true)
  })

  it('物語の中でもらう家具は、カタログに出さず、買えない（もらった後も、カタログには出さない）', () => {
    const s = done(['event_020'])
    expect(isInCatalog(frame, [])).toBe(false)
    expect(isInCatalog(frame, ['event_020'])).toBe(false)
    expect(purchaseState(frame, done([]), levels)).toEqual({ kind: 'gift', eventId: 'event_020' })
    expect(buyFurniture(s, frame, levels, NOW)).toBe(s)
  })

  it('イベントを終えたら、物語の家具をもらい、空いていれば置く。2回はもらわない。前に終えたイベントの分も、あとから渡す', () => {
    expect(settleGrowth(done(['event_019']), ctx).furniture).toEqual([])
    const s = done(['event_019', 'event_020'])
    const g = settleGrowth(s, { ...ctx, justCompleted: ['event_020'] })
    expect(g.furniture).toEqual(['furniture_024'])
    expect(g.save.home.owned['furniture_024']).toEqual({ at: s.updatedAt })
    expect(g.save.home.placement['wall_right']).toBe('furniture_024')
    expect(g.save.stats.coins).toBe(1000)
    expect(settleGrowth(g.save, ctx).save).toBe(g.save)
    // この操作で終えたのでなくても（前の版で終えていた）、渡す
    expect(settleGrowth(s, ctx).furniture).toEqual(['furniture_024'])
  })

  it('1つのイベントで2つの家具をもらう（第18章の event_088：床の左手前とラグ）。どちらも持ち物に入り、空いている場所の家具だけを置く（ふさがっている場所の家具は、置いてある物をそのままにする）', () => {
    const paper: Furniture = { ...item('furniture_050', 'floor_left', null, null), giftEvent: 'event_088' }
    const flowerRug: Furniture = { ...item('furniture_051', 'rug', null, null), giftEvent: 'event_088' }
    const cushion = item('furniture_046', 'floor_left', null, null)
    const two = { ...ctx, furniture: [...all, cushion, paper, flowerRug], justCompleted: ['event_088'] }
    const withHome = (placement: Record<string, string>) => {
      const s = done(['event_088'])
      const owned = Object.fromEntries(Object.values(placement).map((id) => [id, { at: T }]))
      return { ...s, home: { owned, placement } }
    }
    // どちらも空いている：2つとも置く
    const empty = settleGrowth(withHome({}), two)
    expect(empty.furniture).toEqual(['furniture_050', 'furniture_051'])
    expect(empty.save.home.placement).toMatchObject({ floor_left: 'furniture_050', rug: 'furniture_051' })
    // ラグだけふさがっている（チェック柄のラグなど）：トイレットペーパーは置き、花柄のラグは持ち物に入る
    const rugTaken = settleGrowth(withHome({ rug: 'furniture_016' }), two)
    expect(rugTaken.furniture).toEqual(['furniture_050', 'furniture_051'])
    expect(rugTaken.save.home.owned['furniture_051']).toBeDefined()
    expect(rugTaken.save.home.placement).toMatchObject({ floor_left: 'furniture_050', rug: 'furniture_016' })
    // 床の左手前だけふさがっている（座布団）：花柄のラグは置き、トイレットペーパーは持ち物に入る
    const floorTaken = settleGrowth(withHome({ floor_left: 'furniture_046' }), two)
    expect(floorTaken.furniture).toEqual(['furniture_050', 'furniture_051'])
    expect(floorTaken.save.home.owned['furniture_050']).toBeDefined()
    expect(floorTaken.save.home.placement).toMatchObject({ floor_left: 'furniture_046', rug: 'furniture_051' })
    // 2回はもらわない
    expect(settleGrowth(floorTaken.save, two).furniture).toEqual([])
  })

  it('イベントを終えて、物語とつながる家具がカタログに並んだら知らせる（レベルが届いていれば）', () => {
    expect(newlyListedByEvents(all, ['event_014'], 2).map((f) => f.id)).toEqual(['furniture_022'])
    expect(newlyListedByEvents(all, ['event_014'], 1)).toEqual([])
    expect(newlyListedByEvents(all, ['event_013'], 3)).toEqual([])
    const g = settleGrowth(done(['event_014']), { ...ctx, justCompleted: ['event_014'] })
    expect(g.catalog).toEqual(['furniture_022'])
    expect(g.levelUp).toBeNull()
    // 知らせるのは、その操作のときだけ
    expect(settleGrowth(done(['event_014']), ctx).catalog).toEqual([])
  })

  it('レベルが上がったときも、イベントを終えていない物語の家具は知らせない。終えていれば知らせる', () => {
    const up = (ids: string[]) => save(0, 260, { stats: { xp: 260, coins: 0, levelShown: 1 }, progress: { ...createNewSave(T).progress, completedEvents: ids } })
    expect(settleGrowth(up([]), ctx).catalog).toEqual(['furniture_002', 'furniture_016'])
    expect(settleGrowth(up(['event_014']), ctx).catalog).toEqual(['furniture_002', 'furniture_016', 'furniture_022'])
    expect(newlyBuyable(all, 1, 3, []).map((f) => f.id)).toEqual(['furniture_002', 'furniture_016'])
  })
})
