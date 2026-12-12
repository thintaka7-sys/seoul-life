import { describe, expect, it } from 'vitest'
import type { Scene } from './gameState'
import { showsUpdatedNotice, updatePoint } from './updatePoint'

const title: Scene = { name: 'title' }
const home: Scene = { name: 'location', locationId: 'home' }

describe('新しい版に切り替えて読み直してよい画面（GAME_SPEC 10-6）', () => {
  it('タイトル画面はそのまま、一覧・自宅・部屋などは読み直して自宅から続ける', () => {
    expect(updatePoint(title)).toBe('title')
    for (const scene of [home, { name: 'main' }, { name: 'room', back: home }, { name: 'album', back: home }, { name: 'study', back: home }] satisfies Scene[]) {
      expect(updatePoint(scene)).toBe('safe')
    }
  })

  it('会話・おはなし・レッスン・テスト・復習・ノートの書き取り・注文・設定の途中は待つ', () => {
    const busy: Scene[] = [
      { name: 'event', locationId: 'home' },
      { name: 'storyReplay', storyId: 'story_001', back: home },
      { name: 'review', back: home },
      { name: 'note', back: { name: 'study', back: home } },
      { name: 'chapterTest', testId: 'test_001', back: home },
      { name: 'order', orderId: 'order_001', locationId: 'cafe', back: home },
      { name: 'settings', back: title },
    ]
    for (const scene of busy) expect(updatePoint(scene)).toBe('busy')
  })

  it('「新しい版に切り替えました」は、タイトル画面と自宅にだけ出す', () => {
    expect(showsUpdatedNotice(title)).toBe(true)
    expect(showsUpdatedNotice(home)).toBe(true)
    expect(showsUpdatedNotice({ name: 'location', locationId: 'cafe' })).toBe(false)
    expect(showsUpdatedNotice({ name: 'room', back: home })).toBe(false)
  })
})
