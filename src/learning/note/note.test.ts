import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../../data/types'
import { applyNoteMarks, countMarks, noteChapters, noteRangeWords, pickNoteWords } from './note'

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const learn = (vocabulary: string[]) => ({ type: 'learn', vocabulary, grammar: [] })
const events = [
  { id: 'e1', chapter: 1, steps: [learn(['a', 'b', 'c'])] },
  { id: 'e2', chapter: 2, steps: [{ type: 'message', textJa: 'x' }, learn(['d', 'e'])] },
  { id: 'e3', chapter: 3, steps: [{ type: 'message', textJa: 'x' }] },
] as unknown as GameEvent[]
const at = { learnedAt: '2026-12-13T00:00:00.000Z', chapter: 1 }

describe('ノートの書き取り：範囲と出す単語（GAME_SPEC 4-12）', () => {
  const source = {
    vocabularyIds: ['a', 'b', 'c', 'd', 'e', 'x'],
    events,
    learned: { a: at, c: at, d: at, x: at, gone: at },
    retry: ['d', 'gone', 'b', 'c'],
  }

  it('第◯章の単語は、その章の「覚えよう」の単語のうち覚えたものだけ。ぜんぶは覚えた単語（教材にあるもの）を教材の順に', () => {
    expect(noteRangeWords({ kind: 'chapter', chapter: 1 }, source)).toEqual(['a', 'c'])
    expect(noteRangeWords({ kind: 'chapter', chapter: 2 }, source)).toEqual(['d'])
    expect(noteRangeWords({ kind: 'chapter', chapter: 3 }, source)).toEqual([])
    expect(noteRangeWords({ kind: 'all' }, source)).toEqual(['a', 'c', 'd', 'x'])
  })

  it('もう一度書くは、リストの順に、覚えていて教材にある単語だけ', () => {
    expect(noteRangeWords({ kind: 'retry' }, source)).toEqual(['d', 'c'])
  })

  it('「覚えよう」の単語がある章を並べる', () => {
    expect(noteChapters(events)).toEqual([1, 2])
  })

  it('リストの単語を先に選び、残りは範囲からランダムに。範囲が少なければその数だけ', () => {
    const range = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
    for (let seed = 1; seed <= 20; seed++) {
      const picked = pickNoteWords(range, ['f', 'z', 'b'], 5, seeded(seed))
      expect(picked).toHaveLength(5)
      expect(new Set(picked).size).toBe(5)
      expect(picked).toEqual(expect.arrayContaining(['f', 'b']))
      expect(picked).not.toContain('z')
    }
    // リストが多いときは、入った順に先のものから
    expect(pickNoteWords(range, ['g', 'f', 'e', 'd', 'c', 'b'], 5, seeded(1)).sort()).toEqual(['c', 'd', 'e', 'f', 'g'])
    expect(pickNoteWords(['a', 'b'], [], 5, seeded(1)).sort()).toEqual(['a', 'b'])
    expect(pickNoteWords([], ['a'], 5, seeded(1))).toEqual([])
  })

  it('△・× はリストの後ろに足し（重ねない）、○ は外す', () => {
    expect(
      applyNoteMarks(
        ['a', 'b'],
        [
          { id: 'a', mark: 'good' },
          { id: 'b', mark: 'miss' },
          { id: 'c', mark: 'close' },
          { id: 'd', mark: 'good' },
        ],
      ),
    ).toEqual(['b', 'c'])
  })

  it('○・△・× の数', () => {
    expect(countMarks([{ mark: 'good' }, { mark: 'miss' }, { mark: 'good' }])).toEqual({ good: 2, close: 0, miss: 1 })
  })
})
