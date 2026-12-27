import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import type { Vocab } from '../../data/types'
import { listeningCandidates } from '../listening/questions'
import { avoidPairs, avoids, meaningsOverlap, overlaps } from './confusables'
import { createPracticeIndex, wordQuestions } from './questions'
import { chooseDistractors, distractorOrder, pickDistractors } from './wordQuiz'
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

describe('まちがいの選択肢どうしを重ねない（区切り2。2026-12-27）', () => {
  const byeGo = v('vocab_111', '안녕히 가세요', 'さようなら（立ち去る人に）')
  const byeStay = v('vocab_112', '안녕히 계세요', 'さようなら（その場に残る人に）')
  const thanks = v('vocab_113', '감사합니다', 'ありがとうございます')
  const thanksCasual = v('vocab_114', '고마워', 'ありがとう（タメ口）')
  const avoid = avoidPairs([{ words: ['vocab_101', 'vocab_102'] }])
  /** 選択肢の文字（韓国語か日本語）から、もとの単語を探す */
  const wordsOf = (texts: readonly string[], pool: readonly Vocab[]) => texts.map((t) => pool.filter((x) => x.korean === t || x.japanese === t))
  /** まちがいの選択肢の中に、重なる2つがあれば、その組を返す */
  const overlapping = (wrong: readonly string[], pool: readonly Vocab[], pairs = avoid) => {
    const words = wordsOf(wrong, pool)
    const found: string[] = []
    words.forEach((as, i) => words.slice(i + 1).forEach((bs, j) => {
      if (as.some((a) => bs.some((b) => overlaps(pairs, a, b)))) found.push(`${wrong[i]} と ${wrong[i + 1 + j]}`)
    }))
    return found
  }

  it('意味は、かっこの中・句読点・空白を除いて、片方がもう片方を含めば重なる', () => {
    expect(meaningsOverlap('さようなら（立ち去る人に）', 'さようなら（その場に残る人に）')).toBe(true)
    expect(meaningsOverlap('ありがとう（タメ口）', 'ありがとうございます')).toBe(true)
    expect(meaningsOverlap('ありがとうございます', 'ありがとうございます')).toBe(true)
    expect(meaningsOverlap('こんにちは', 'はい')).toBe(false)
    expect(meaningsOverlap('（会えて）', '（よく）')).toBe(false)
  })

  it('重なるのは、韓国語が同じ・意味が重なる・選択肢にしない組', () => {
    expect(overlaps(avoid, byeGo, byeStay)).toBe(true)
    expect(overlaps(avoid, thanks, thanksCasual)).toBe(true)
    expect(overlaps(avoid, sorry, sorry2)).toBe(true)
    expect(overlaps(avoid, v('vocab_120', '네', 'はい（返事）'), yes)).toBe(true)
    expect(overlaps(avoid, sorry, hello)).toBe(false)
  })

  it('小テスト：前の選択肢と重なるものは飛ばして、次を選ぶ', () => {
    const order = distractorOrder(hello, { learned: [byeGo, byeStay, yes], sameLearn: [], chapter: [], avoid }, undefined, 'japanese')
    const { chosen, skipped } = chooseDistractors(order, avoid)
    expect(chosen.map((c) => c.vocab.id)).toHaveLength(2)
    expect(chosen.map((c) => c.vocab.id)).toContain('vocab_104')
    expect(skipped.map((c) => c.vocab.id).filter((id) => id === 'vocab_111' || id === 'vocab_112')).toHaveLength(1)
    for (let seed = 1; seed <= 20; seed++) {
      for (const by of ['japanese', 'korean'] as const) {
        const picked = pickDistractors(hello, { learned: [byeGo, byeStay, thanks, thanksCasual, sorry, sorry2, yes], sameLearn: [], chapter: [], avoid }, seeded(seed), by)
        expect(overlapping(picked.map((p) => p.korean), [byeGo, byeStay, thanks, thanksCasual, sorry, sorry2, yes])).toEqual([])
      }
    }
  })

  it('練習・今日の復習：選ぶ問題のまちがいの選択肢どうしが重ならない', () => {
    const pool = [hello, byeGo, byeStay, thanks, thanksCasual, sorry, sorry2, yes]
    for (let seed = 1; seed <= 30; seed++) {
      const qs = wordQuestions({ ...hello, example: '안녕하세요, 저는 유나예요.' }, pool, { random: seeded(seed), audio: true }, avoid)
      for (const q of qs) {
        if (q.body.type !== 'choose') continue
        const answers = q.body.answers
        const wrong = q.body.options.map((o) => o.text).filter((t) => !answers.includes(t))
        expect(wrong.length, q.form).toBe(2)
        expect(overlapping(wrong, pool), `${q.form} seed ${seed}`).toEqual([])
      }
    }
  })

  it('リスニング：単語の問題のまちがいの選択肢どうしが重ならない', () => {
    const pool = [hello, byeGo, byeStay, thanks, thanksCasual, sorry, sorry2, yes]
    const learned = Object.fromEntries(pool.map((x) => [x.id, { chapter: 1 }]))
    for (let seed = 1; seed <= 30; seed++) {
      const qs = listeningCandidates({ vocabulary: pool, conversations: [], events: [], sentences: [], avoid }, { words: learned, completedEvents: [] }, seeded(seed))
      for (const q of qs.filter((x) => x.kind === 'word')) {
        const wrong = q.options.map((o) => o.korean).filter((k) => !q.answers.includes(k))
        expect(overlapping(wrong, pool), `${q.audio.korean} seed ${seed}`).toEqual([])
      }
    }
  })

  it('実際のデータ：教材担当が見つけた4語（안녕히 가세요・안녕히 계세요・아이스・포장마차）の、小テスト・練習・リスニングで、まちがいの選択肢どうしが重ならない', () => {
    const real = avoidPairs(content.confusables)
    const allIds = content.vocabulary.map((x) => x.id)
    const index = createPracticeIndex({ vocabulary: content.vocabulary, grammar: [], conversations: [], drillGroups: [], avoid: real })
    const learnedAll = Object.fromEntries(allIds.map((id) => [id, { chapter: 1 }]))
    const targets = ['안녕히 가세요', '안녕히 계세요', '아이스', '포장마차'].map((k) => {
      const found = content.vocabulary.find((x) => x.korean === k)
      if (found === undefined) throw new Error(k)
      return found
    })
    const check = (qs: ReturnType<typeof buildWordQuiz>, label: string) => {
      for (const q of qs) {
        if (q.body.type !== 'choose') continue
        const answers = q.body.answers
        const wrong = q.body.options.map((o) => o.text).filter((t) => !answers.includes(t))
        expect(overlapping(wrong, content.vocabulary, real), `${label} ${q.form}`).toEqual([])
      }
    }
    for (let seed = 1; seed <= 10; seed++) {
      // リスニングの問題は、乱数ごとに1回だけ作る（すべての単語の問題を作るので時間がかかる）
      const listening = listeningCandidates({ vocabulary: content.vocabulary, conversations: [], events: [], sentences: [], avoid: real }, { words: learnedAll, completedEvents: [] }, seeded(seed))
      for (const t of targets) {
        check(index.candidates(`word:${t.id}`, { random: seeded(seed), audio: true }), `練習 ${t.korean} seed ${seed}`)
        check(buildWordQuiz({ vocabulary: [t.id], chapter: 1, learned: allIds, audio: true, random: seeded(seed), avoid: real }, content.vocabulary, content.events), `小テスト ${t.korean} seed ${seed}`)
        const q = listening.find((x) => x.key.endsWith(t.id))
        const wrong = (q?.options ?? []).map((o) => o.korean).filter((k) => !(q?.answers ?? []).includes(k))
        expect(overlapping(wrong, content.vocabulary, real), `リスニング ${t.korean} seed ${seed}`).toEqual([])
      }
    }
  }, 20_000) // 本物のデータで、乱数10通り・リスニングは単語すべての問題を作るため
})
