import { describe, expect, it } from 'vitest'
import { BUILD_INFO, versionLabel } from './buildInfo'
import { content } from '../data'
import { formKeysOf } from '../learning/forms/forms'
import { DEFAULT_SETTINGS } from '../storage/settings'
import { backTarget, createGameReducer, createInitialState, type GameState } from './gameState'
import { HOWTO_SECTIONS, splitBold } from './howtoText'

describe('遊び方の文（Phase 6 区切り5）', () => {
  it('見出しは教材担当の案の7つ（この順）', () => {
    expect(HOWTO_SECTIONS.map((s) => s.heading)).toEqual([
      'このゲームについて',
      '進め方',
      '答え方',
      '音について',
      'ホーム画面に追加する（おすすめ）',
      'データの保存',
      '困ったときは',
    ])
  })

  it('どの見出しにも中身があり、手順・箇条書きは空でない', () => {
    for (const section of HOWTO_SECTIONS) {
      expect(section.blocks.length).toBeGreaterThan(0)
      for (const block of section.blocks) {
        if (block.kind === 'p') expect(block.text).not.toBe('')
        else expect(block.items.length).toBeGreaterThan(0)
      }
    }
  })

  it('太字の印（**）は対になっている（閉じ忘れると ** がそのまま出る）', () => {
    for (const section of HOWTO_SECTIONS) {
      for (const block of section.blocks) {
        const texts = block.kind === 'p' ? [block.text] : block.items
        for (const text of texts) expect(splitBold(text).some((p) => p.text.includes('**'))).toBe(false)
      }
    }
  })

  it('太字とそれ以外に分ける', () => {
    expect(splitBold('**選ぶ**：いくつか')).toEqual([
      { text: '選ぶ', bold: true },
      { text: '：いくつか', bold: false },
    ])
    expect(splitBold('ふつうの文')).toEqual([{ text: 'ふつうの文', bold: false }])
  })
})

describe('版の番号', () => {
  it('「版 日付・コミットの番号」の形', () => {
    expect(versionLabel({ date: '2026-12-14', commit: 'a890d9d' })).toBe('版 2026-12-14・a890d9d')
  })

  it('build のときに git から入る（日付は年-月-日、番号は7桁以上。手元で変更があれば +）', () => {
    expect(BUILD_INFO.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(BUILD_INFO.commit).toMatch(/^[0-9a-f]{7,}\+?$/)
  })
})

describe('遊び方を開く・閉じる', () => {
  const reducer = createGameReducer({
    events: content.events,
    conversations: content.conversations,
    balance: content.balance,
    locationIds: new Set(content.locations.map((l) => l.id)),
    storyIds: new Set(content.stories.map((s) => s.id)),
    bookLocations: new Map(content.books.map((b) => [b.id, b.location])),
    formKeysOf: (vocabId) => formKeysOf(content.vocabulary.find((v) => v.id === vocabId)),
    growth: { achievements: content.achievements, chapters: content.chapters, furniture: content.furniture },
  })
  const title = (): GameState => createInitialState({ kind: 'empty' }, null, DEFAULT_SETTINGS)

  it('タイトル画面から開いて、閉じるとタイトル画面', () => {
    const start = title()
    const opened = reducer(start, { type: 'openHowto' })
    expect(opened.scene).toEqual({ name: 'howto', back: start.scene })
    expect(reducer(opened, { type: 'closeHowto' }).scene).toBe(start.scene)
  })

  it('設定から開くと設定の上に重なり、閉じると設定（その下の画面もそのまま）', () => {
    const start = title()
    const settings = reducer(start, { type: 'openSettings' })
    const howto = reducer(settings, { type: 'openHowto' })
    expect(howto.scene).toEqual({ name: 'howto', back: settings.scene })
    const closed = reducer(howto, { type: 'closeHowto' })
    expect(closed.scene).toBe(settings.scene)
    expect(reducer(closed, { type: 'closeSettings' }).scene).toBe(start.scene)
  })

  it('ブラウザの「戻る」は、遊び方を閉じる（設定から開いたときは設定へ）', () => {
    const start = title()
    expect(backTarget({ ...start, scene: { name: 'howto', back: start.scene } })).toBe('closeHowto')
    const settings = reducer(start, { type: 'openSettings' })
    const howto = reducer(settings, { type: 'openHowto' })
    expect(reducer(howto, { type: 'back', now: '2026-12-14T00:00:00.000Z' }).scene).toBe(settings.scene)
  })

  it('遊び方を開いている間に、もう一度開いても重ならない', () => {
    const opened = reducer(title(), { type: 'openHowto' })
    expect(reducer(opened, { type: 'openHowto' }).scene).toBe(opened.scene)
  })
})
