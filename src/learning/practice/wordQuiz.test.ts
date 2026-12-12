import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import type { GameEvent, Vocab } from '../../data/types'
import { buildWordQuiz } from './wordQuizQuestions'
import { WORD_QUIZ_MAX, chapterLearnWords, distractorOrder, pickDistractors, pickQuizWords, quizForms } from './wordQuiz'

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const v = (id: string, korean: string, japanese: string, genre: Vocab['genre'] = 'food_drink'): Vocab => ({
  id,
  korean,
  pronunciation: 'カナ',
  japanese,
  partOfSpeech: 'noun',
  genre,
  level: 1,
  reviewed: true,
})

const coffee = v('vocab_001', '커피', 'コーヒー')
const tea = v('vocab_002', '녹차', '緑茶')
const water = v('vocab_003', '물', '水')
const yes = v('vocab_004', '네', 'はい', 'greeting')
const thanks = v('vocab_005', '감사합니다', 'ありがとうございます', 'greeting')
const thanks2 = v('vocab_006', '고맙습니다', 'ありがとうございます', 'greeting')
const milk = v('vocab_007', '우유', '牛乳')
const station = v('vocab_008', '역', '駅', 'place')

describe('単語の小テスト：出す単語と形（GAME_SPEC 4-2）', () => {
  it('5語までなら全部、多いときはランダムに5語。同じ単語は1つにする', () => {
    expect(pickQuizWords(['a', 'b', 'c'], seeded(1)).sort()).toEqual(['a', 'b', 'c'])
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'a']
    for (let seed = 1; seed <= 20; seed++) {
      const picked = pickQuizWords(ids, seeded(seed))
      expect(picked).toHaveLength(WORD_QUIZ_MAX)
      expect(new Set(picked).size).toBe(WORD_QUIZ_MAX)
      for (const id of picked) expect(ids).toContain(id)
    }
    // 選ぶ5語は種によって変わる（いつも前の5語ではない）
    const chosen = new Set(Array.from({ length: 20 }, (_, i) => pickQuizWords(ids, seeded(i + 1)).sort().join()))
    expect(chosen.size).toBeGreaterThan(1)
  })

  it('意味を選ぶ・聞いて選ぶを交互に出す（1問目は意味を選ぶ）。読み上げが使えなければ意味を選ぶだけ', () => {
    expect(quizForms(5, true)).toEqual(['koJa', 'listen', 'koJa', 'listen', 'koJa'])
    expect(quizForms(3, false)).toEqual(['koJa', 'koJa', 'koJa'])
    expect(quizForms(0, true)).toEqual([])
  })

  it('その章の「覚えよう」の単語を、ファイルの順に集める', () => {
    const events = [
      { id: 'e1', chapter: 1, steps: [{ type: 'learn', vocabulary: ['a', 'b'], grammar: [] }, { type: 'message', textJa: 'x' }] },
      { id: 'e2', chapter: 2, steps: [{ type: 'learn', vocabulary: ['c'], grammar: [] }] },
      { id: 'e3', chapter: 1, steps: [{ type: 'learn', vocabulary: ['b', 'd'], grammar: ['g'] }] },
    ] as unknown as GameEvent[]
    expect(chapterLearnWords(events, 1)).toEqual(['a', 'b', 'd'])
  })
})

describe('単語の小テスト：まちがいの選択肢', () => {
  it('覚えた単語の同じジャンル → ほかのジャンル → 同じ「覚えよう」 → 同じ章の順。正解・同じ意味・同じ韓国語は入れない', () => {
    const order = distractorOrder(coffee, { learned: [station, tea, coffee, yes], sameLearn: [coffee, water, thanks], chapter: [milk, water] })
    expect(order.map((o) => [o.vocab.id, o.tier])).toEqual([
      ['vocab_002', 1],
      ['vocab_008', 2],
      ['vocab_004', 2],
      ['vocab_003', 3],
      ['vocab_005', 3],
      ['vocab_007', 4],
    ])
    const sameMeaning = distractorOrder(thanks, { learned: [thanks2, yes], sameLearn: [], chapter: [] })
    expect(sameMeaning.map((o) => o.vocab.id)).toEqual(['vocab_004'])
  })

  it('覚えた単語で足りれば、覚えた単語だけから選ぶ（同じジャンルが先）', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const picked = pickDistractors(coffee, { learned: [station, tea, milk, yes], sameLearn: [water], chapter: [] }, seeded(seed))
      expect(picked.map((p) => p.id).sort()).toEqual(['vocab_002', 'vocab_007'])
    }
  })

  it('覚えた単語が少ないときは、同じ「覚えよう」と同じ章の単語からも選ぶ。選択肢どうしの意味も重ならない', () => {
    const picked = pickDistractors(yes, { learned: [], sameLearn: [yes, thanks, thanks2], chapter: [coffee] }, seeded(3))
    expect(picked).toHaveLength(2)
    expect(new Set(picked.map((p) => p.japanese)).size).toBe(2)
    expect(picked.map((p) => p.id)).toContain('vocab_001')
  })
})

describe('単語の小テスト：本物の教材（第1〜10章の「覚えよう」）', () => {
  it('どの「覚えよう」でも、単語の数（5語まで）だけ問題を作れ、選択肢は3つで重ならず、正解が1つ入る', () => {
    const learned: string[] = []
    let steps = 0
    for (const event of content.events) {
      for (const step of event.steps) {
        if (step.type !== 'learn') continue
        if (step.vocabulary.length > 0) {
          steps++
          for (const audio of [true, false]) {
            const qs = buildWordQuiz({ vocabulary: step.vocabulary, chapter: event.chapter, learned, audio, random: seeded(steps) }, content.vocabulary, content.events)
            expect(qs, `${event.id} の「覚えよう」`).toHaveLength(Math.min(WORD_QUIZ_MAX, new Set(step.vocabulary).size))
            qs.forEach((q, i) => {
              expect(q.form).toBe(audio && i % 2 === 1 ? 'listen' : 'koJa')
              if (q.body.type !== 'choose') throw new Error('選ぶ問題のはず')
              const texts = q.body.options.map((o) => o.text)
              expect(texts).toHaveLength(3)
              expect(new Set(texts).size).toBe(3)
              expect(texts.filter((t) => q.body.type === 'choose' && q.body.answers.includes(t))).toHaveLength(1)
            })
          }
        }
        learned.push(...step.vocabulary.filter((id) => !learned.includes(id)))
      }
    }
    expect(steps).toBeGreaterThan(30)
  })
})
