import { describe, expect, it } from 'vitest'
import { emptyReferenceContext, validateFile, type ReferenceContext } from './validate'

// 絵本（GAME_SPEC 4-7。CONTENT_FORMAT 30章）の検証
const ctx: ReferenceContext = {
  ...emptyReferenceContext(),
  locationIds: new Set(['home', 'bookstore']),
  vocabularyIds: new Set(['vocab_001']),
}

const line = { korean: '옛날 옛날, 할머니가 살았어요.', pronunciation: 'イェンナル イェンナル ハルモニガ サラッソヨ', japanese: 'むかしむかし、おばあさんが住んでいました。' }
const book = {
  id: 'book_001',
  chapter: 6,
  titleJa: '桃太郎',
  location: 'bookstore',
  title: { korean: '모모타로', pronunciation: 'モモタロ', japanese: '桃太郎' },
  cover: 'momotaro_1',
  pages: [
    { image: 'momotaro_1', lines: [{ ...line, glosses: [{ text: '살았어요', pronunciation: 'サラッソヨ', japanese: '住んでいました' }] }] },
    { image: 'momotaro_2', lines: [{ korean: '끝', pronunciation: 'ックッ', japanese: 'おしまい' }] },
  ],
  reviewed: false,
}

const issuesOf = (item: unknown) => validateFile('books', 'b.json', [item], ctx).issues.map((i) => `${i.path}: ${i.message}`)

describe('絵本の検証', () => {
  it('正しい絵本は問題なしで読み込む', () => {
    const result = validateFile('books', 'b.json', [book], ctx)
    expect(result.issues).toEqual([])
    expect(result.items[0]?.pages).toHaveLength(2)
    expect(result.items[0]?.pages[0]?.lines[0]?.glosses?.[0]?.text).toBe('살았어요')
  })

  it('表紙は、どれかのページの絵にする', () => {
    expect(issuesOf({ ...book, cover: 'momotaro_9' }).some((m) => m.startsWith('cover:'))).toBe(true)
  })

  it('ページごとに別の絵にする', () => {
    expect(issuesOf({ ...book, pages: [book.pages[0], { ...book.pages[1], image: 'momotaro_1' }] }).some((m) => m.startsWith('pages:'))).toBe(true)
  })

  it('本文は読み物と同じように確かめる（読みの区切りの数・注釈の語句）', () => {
    const wrongReading = { ...book, pages: [{ image: 'momotaro_1', lines: [{ ...line, pronunciation: 'イェンナル ハルモニガ サラッソヨ' }] }] }
    expect(issuesOf(wrongReading).some((m) => m.startsWith('pages[0].lines[0].pronunciation'))).toBe(true)
    const wrongGloss = { ...book, pages: [{ image: 'momotaro_1', lines: [{ ...line, glosses: [{ text: '복숭아', pronunciation: 'ポクスンア', japanese: '桃' }] }] }] }
    expect(issuesOf(wrongGloss).some((m) => m.startsWith('pages[0].lines[0].glosses'))).toBe(true)
  })

  it('知らない項目・知らない施設・ページなし・題の読みの誤りは問題にする', () => {
    expect(issuesOf({ ...book, extra: 1 }).length).toBeGreaterThan(0)
    expect(issuesOf({ ...book, location: 'school' }).some((m) => m.startsWith('location'))).toBe(true)
    expect(issuesOf({ ...book, pages: [] }).some((m) => m.startsWith('pages'))).toBe(true)
    expect(issuesOf({ ...book, title: { ...book.title, pronunciation: 'モモ タロ' } }).some((m) => m.startsWith('title.pronunciation'))).toBe(true)
    expect(issuesOf({ ...book, id: 'picture_001' }).some((m) => m.startsWith('id'))).toBe(true)
  })
})

describe('イベントの book の段階', () => {
  const eventCtx: ReferenceContext = { ...ctx, bookLocations: new Map([['book_001', 'bookstore']]) }
  const event = (location: string, id: string) => ({ id: 'event_001', chapter: 6, location, requires: [], objectiveJa: '絵本を読もう', actionJa: '読む', steps: [{ type: 'book', id }] })
  const issues = (e: unknown) => validateFile('events', 'e.json', [e], eventCtx).issues.map((i) => `${i.path}: ${i.message}`)

  it('絵本がある施設のイベントに置ける', () => {
    expect(issues(event('bookstore', 'book_001'))).toEqual([])
  })

  it('ない絵本・ほかの施設の絵本は問題にする', () => {
    expect(issues(event('bookstore', 'book_002'))[0]).toContain('存在しない絵本のIDです')
    expect(issues(event('home', 'book_001'))[0]).toContain('施設（bookstore）が、イベントの施設（home）と違います')
  })
})
