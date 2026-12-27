import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import type { Vocab } from '../../data/types'
import { listeningCandidates } from '../listening/questions'
import { avoidPairs, avoids } from './confusables'
import { createPracticeIndex, wordQuestions } from './questions'
import { distractorOrder } from './wordQuiz'
import { buildWordQuiz } from './wordQuizQuestions'

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const v = (id: string, korean: string, japanese: string): Vocab => ({ id, korean, pronunciation: 'カナ', japanese, partOfSpeech: 'greeting', genre: 'greeting', level: 1, reviewed: true })
const sorry = v('vocab_101', '미안해요', 'ごめんなさい')
const sorry2 = v('vocab_102', '죄송합니다', '申し訳ありません')
const hello = v('vocab_103', '안녕하세요', 'こんにちは')
const yes = v('vocab_104', '네', 'はい')

describe('まちがいの選択肢にしない組（src/data/confusables/）', () => {
  const avoid = avoidPairs([{ words: ['vocab_101', 'vocab_102'] }])

  it('組は向きを持たない', () => {
    expect(avoids(avoid, 'vocab_101', 'vocab_102')).toBe(true)
    expect(avoids(avoid, 'vocab_102', 'vocab_101')).toBe(true)
    expect(avoids(avoid, 'vocab_101', 'vocab_103')).toBe(false)
  })

  it('小テストの選択肢にしない', () => {
    const ids = distractorOrder(sorry, { learned: [sorry2, hello, yes], sameLearn: [], chapter: [], avoid }).map((o) => o.vocab.id)
    expect(ids).toEqual(expect.arrayContaining(['vocab_103', 'vocab_104']))
    expect(ids).not.toContain('vocab_102')
  })

  it('練習・今日の復習の選ぶ問題（意味を選ぶ・韓国語を選ぶ・聞いて選ぶ・（ ）に入る）の選択肢にしない', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const qs = wordQuestions({ ...sorry, example: '미안해요, 늦었어요.' }, [sorry, sorry2, hello, yes], { random: seeded(seed), audio: true }, avoid)
      const texts = qs.flatMap((q) => (q.body.type === 'choose' ? q.body.options.map((o) => o.text) : []))
      expect(texts.length).toBeGreaterThan(0)
      expect(texts).not.toContain('죄송합니다')
      expect(texts).not.toContain('申し訳ありません')
    }
  })

  it('リスニングの単語の問題の選択肢にしない', () => {
    const learned = { vocab_101: { chapter: 1 }, vocab_102: { chapter: 1 }, vocab_103: { chapter: 1 }, vocab_104: { chapter: 1 } }
    for (let seed = 1; seed <= 20; seed++) {
      const qs = listeningCandidates({ vocabulary: [sorry, sorry2, hello, yes], conversations: [], events: [], sentences: [], avoid }, { words: learned, completedEvents: [] }, seeded(seed))
      const q = qs.find((x) => x.audio.korean === '미안해요')
      expect(q?.options.map((o) => o.korean)).not.toContain('죄송합니다')
    }
  })

  it('実際のデータ：どの組も、小テスト・練習のすべての選ぶ問題・リスニングで、おたがいの選択肢にならない', () => {
    const real = avoidPairs(content.confusables)
    expect(content.confusables.length).toBeGreaterThanOrEqual(6)
    const byId = new Map(content.vocabulary.map((x) => [x.id, x]))
    const index = createPracticeIndex({ vocabulary: content.vocabulary, grammar: [], conversations: [], drillGroups: [], avoid: real })
    const allIds = content.vocabulary.map((x) => x.id)
    const learnedAll = Object.fromEntries(allIds.map((id) => [id, { chapter: 1 }]))
    // リスニングの問題は、どの組でも同じ（同じ乱数・すべての単語を覚えた状態）なので、1回だけ作る（区切り2。組が10に増えて時間がかかるようになったため）
    const listening = listeningCandidates({ vocabulary: content.vocabulary, conversations: [], events: [], sentences: [], avoid: real }, { words: learnedAll, completedEvents: [] }, seeded(1))
    for (const pair of content.confusables) {
      for (const [a, b] of [pair.words, [pair.words[1], pair.words[0]]] as const) {
        const va = byId.get(a)
        const vb = byId.get(b)
        if (va === undefined || vb === undefined) throw new Error(pair.id)
        for (let seed = 1; seed <= 10; seed++) {
          const texts = index.candidates(`word:${a}`, { random: seeded(seed), audio: true }).flatMap((q) => (q.body.type === 'choose' ? q.body.options.map((o) => o.text) : []))
          expect(texts, `${pair.id} 練習 ${a}`).not.toContain(vb.korean)
          expect(texts, `${pair.id} 練習 ${a}`).not.toContain(vb.japanese)
          const quiz = buildWordQuiz({ vocabulary: [a], chapter: 1, learned: allIds, audio: true, random: seeded(seed), avoid: real }, content.vocabulary, content.events)
          const quizTexts = quiz.flatMap((q) => (q.body.type === 'choose' ? q.body.options.map((o) => o.text) : []))
          expect(quizTexts, `${pair.id} 小テスト ${a}`).not.toContain(vb.korean)
          expect(quizTexts, `${pair.id} 小テスト ${a}`).not.toContain(vb.japanese)
        }
        const q = listening.find((x) => x.key.endsWith(a))
        expect(q?.options.map((o) => o.korean), `${pair.id} リスニング ${a}`).not.toContain(vb.korean)
      }
    }
   }, 20_000) // 本物のデータの組すべて（10組・両向き・乱数10通り）を確かめるので、ほかのテストと同時に流すと5秒を超えることがある
})
