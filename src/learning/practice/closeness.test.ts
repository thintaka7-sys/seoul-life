// まちがいの選択肢の「近さ」（Phase 9 の前の見直し。2026-12-27）
import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import type { Vocab } from '../../data/types'
import { listeningCandidates } from '../listening/questions'
import { closeness, isNear, soundScore, sortByCloseness, syllableCount } from './closeness'
import { avoidPairs } from './confusables'
import { createPracticeIndex, wordQuestions } from './questions'
import { chapterLearnWords, distractorOrder, pickDistractors } from './wordQuiz'

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const v = (id: string, korean: string, japanese: string, genre: Vocab['genre'] = 'daily_life'): Vocab => ({ id, korean, pronunciation: 'カナ', japanese, partOfSpeech: 'noun', genre, level: 1, reviewed: true })

const airport = v('t_001', '공항', '空港', 'place')
const taxi = v('t_002', '택시', 'タクシー', 'transport')
const korea = v('t_003', '한국', '韓国', 'place')
const hello = v('t_004', '안녕하세요', 'こんにちは', 'greeting')
const bye = v('t_005', '안녕히 가세요', 'さようなら（立ち去る人に）', 'greeting')
const newYear = v('t_006', '새해 복 많이 받으세요', '新年おめでとうございます', 'greeting')
const house = v('t_007', '집', '家', 'place')
const yes = v('t_008', '네', 'はい', 'greeting')
const sorry = v('t_009', '죄송합니다', '申し訳ありません', 'greeting')
const station = v('t_010', '공원', '公園', 'place')

const isSpaced = (x: Vocab) => /\s/.test(x.korean)

describe('近さの部品', () => {
  it('音節の数は、空白と句読点を数えない', () => {
    expect(syllableCount('공항')).toBe(2)
    expect(syllableCount('안녕히 가세요')).toBe(6)
    expect(syllableCount('새해 복 많이 받으세요')).toBe(9)
    expect(syllableCount('뭐 할 거예요?')).toBe(5)
  })

  it('音の近さ：1音節目の初声・中声、最後の音節', () => {
    expect(soundScore('공항', '공원')).toBe(2) // ㄱ・ㅗ が同じ
    expect(soundScore('공항', '택시')).toBe(0)
    expect(soundScore('안녕하세요', '어서 오세요')).toBe(2) // ㅇ と最後の 요
    expect(soundScore('네', '내')).toBe(1)
  })

  it('空白の違い：正解に空白がないときだけ、空白のある候補を遠くする', () => {
    expect(closeness(airport, bye, 'korean').space).toBe(1)
    expect(closeness(bye, airport, 'korean').space).toBe(0)
  })

  it('日本語の長さ：差が2字以内か1.5倍までは近い', () => {
    expect(closeness(airport, taxi, 'japanese').length).toBe(0) // 2字と4字
    expect(closeness(house, taxi, 'japanese').length).toBe(2) // 1字と4字
    expect(closeness(airport, bye, 'japanese').length).toBe(2)
    expect(isNear(closeness(airport, korea, 'korean'))).toBe(true)
  })

  it('並べる順：範囲 → 空白 → 長さ → 音。同じなら渡した順', () => {
    const sorted = sortByCloseness(airport, [newYear, hello, bye, taxi, station, house], 'korean')
    expect(sorted.map((x) => x.id)).toEqual(['t_010', 't_002', 't_007', 't_004', 't_006', 't_005'])
    // 範囲（group）は近さより先
    const grouped = sortByCloseness(airport, [station, hello], 'korean', (x) => (x.id === 't_004' ? 0 : 1))
    expect(grouped.map((x) => x.id)).toEqual(['t_004', 't_010'])
  })
})

describe('小テスト：近い言葉から選ぶ', () => {
  it('短い正解に、空白のある長い言い方を混ぜない（近い候補があるとき）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const picked = pickDistractors(airport, { learned: [], sameLearn: [airport, taxi, korea], chapter: [hello, bye, sorry, house, yes, taxi, korea] }, seeded(seed), 'korean')
      expect(picked.map((p) => p.id).sort()).toEqual(['t_002', 't_003'])
    }
  })

  it('覚えた単語と、いま見た単語を先にし、同じ章の単語は足りないときだけ', () => {
    const order = distractorOrder(airport, { learned: [hello], sameLearn: [taxi], chapter: [station] }, undefined, 'korean')
    // 공원 は音も長さも近いが、同じ章の単語（④）なので後
    expect(order.map((o) => [o.vocab.id, o.tier])).toEqual([
      ['t_002', 3],
      ['t_004', 2],
      ['t_010', 4],
    ])
  })

  it('意味を選ぶでは、日本語の長さの近いものを先に', () => {
    const order = distractorOrder(airport, { learned: [bye, korea, sorry, taxi], sameLearn: [], chapter: [] }, undefined, 'japanese')
    expect(order[0]?.vocab.id).toBe('t_003')
    // 申し訳ありません（8字）・さようなら（立ち去る人に）（13字）は、空港（2字）から遠いので後ろ
    expect(order.slice(-2).map((o) => o.vocab.id).sort()).toEqual(['t_005', 't_009'])
  })

  it('近い候補が足りなければ、遠いものも使う（問題を作れなくしない）', () => {
    const picked = pickDistractors(yes, { learned: [newYear, bye], sameLearn: [], chapter: [] }, seeded(1), 'korean')
    expect(picked).toHaveLength(2)
  })
})

describe('練習・今日の復習：覚えた単語を先に', () => {
  const pool = [airport, taxi, korea, hello, bye, newYear, house, yes, sorry, station]
  it('覚えた単語で足りれば、まだの単語は出さない。覚えた単語の中では近いものを先に', () => {
    const learned = new Set(['t_001', 't_004', 't_005', 't_008', 't_007'])
    for (let seed = 1; seed <= 20; seed++) {
      const qs = wordQuestions(airport, pool, { random: seeded(seed), audio: true, learnedWords: learned })
      const listen = qs.find((q) => q.form === 'listen')
      const options = listen?.body.type === 'choose' ? listen.body.options.map((o) => o.text).sort() : []
      // 공항（2音節）：覚えた単語の 집・네（1音節）が、안녕하세요（5音節）・안녕히 가세요（空白）より先
      expect(options).toEqual(['공항', '네', '집'])
      const meaning = qs.find((q) => q.form === 'koJa')
      const meanings = meaning?.body.type === 'choose' ? meaning.body.options.map((o) => o.text) : []
      for (const m of meanings) expect(['空港', 'こんにちは', 'さようなら（立ち去る人に）', 'はい', '家']).toContain(m)
    }
  })

  it('覚えた単語が足りなければ、ほかの単語からも選ぶ', () => {
    const qs = wordQuestions(airport, pool, { random: seeded(1), audio: true, learnedWords: new Set(['t_001', 't_007']) })
    const listen = qs.find((q) => q.form === 'listen')
    expect(listen?.body.type === 'choose' ? listen.body.options : []).toHaveLength(3)
  })
})

describe('本物の教材', () => {
  const avoid = avoidPairs(content.confusables)
  const byId = new Map(content.vocabulary.map((x) => [x.id, x]))
  const lookup = (ids: readonly string[]) => ids.flatMap((id) => byId.get(id) ?? [])

  it('第1〜15章の「覚えよう」を順に遊んだとき、小テストの「聞いて選ぶ」で、近い候補が2つ以上あれば近いものだけを選ぶ', () => {
    const learned: string[] = []
    let checked = 0
    for (const event of content.events) {
      for (const step of event.steps) {
        if (step.type !== 'learn') continue
        const sources = { learned: lookup(learned), sameLearn: lookup(step.vocabulary), chapter: lookup(chapterLearnWords(content.events, event.chapter)), avoid }
        for (const answer of lookup(step.vocabulary)) {
          const near = distractorOrder(answer, sources, undefined, 'korean').filter((o) => o.tier !== 4 && isNear(o.closeness))
          const distinct = new Set(near.map((o) => o.vocab.korean))
          if (distinct.size < 3) continue
          for (let seed = 1; seed <= 3; seed++) {
            const picked = pickDistractors(answer, sources, seeded(seed), 'korean')
            for (const p of picked) expect(isNear(closeness(answer, p, 'korean')), `${event.id} ${answer.korean} → ${p.korean}`).toBe(true)
          }
          checked++
        }
        for (const id of step.vocabulary) if (!learned.includes(id)) learned.push(id)
      }
    }
    expect(checked).toBeGreaterThan(250)
  })

  it('第1章の最初の「覚えよう」（공항・택시・한국）では、5音節のあいさつや空白のある言い方を選ばない', () => {
    const first = content.events.flatMap((e) => (e.chapter === 1 ? e.steps : [])).find((s) => s.type === 'learn' && s.vocabulary.length > 0)
    if (first?.type !== 'learn') throw new Error('第1章の覚えようがない')
    const words = lookup(first.vocabulary)
    const sources = { learned: [], sameLearn: words, chapter: lookup(chapterLearnWords(content.events, 1)), avoid }
    for (const answer of words) {
      for (let seed = 1; seed <= 10; seed++) {
        for (const p of pickDistractors(answer, sources, seeded(seed), 'korean')) {
          expect(isSpaced(p), `${answer.korean} → ${p.korean}`).toBe(false)
          expect(syllableCount(p.korean), `${answer.korean} → ${p.korean}`).toBeLessThanOrEqual(3)
        }
      }
    }
  })

  it('練習とリスニングでも、短い単語の問題に空白のある言い方を混ぜない（すべての単語を覚えたとき）', () => {
    const index = createPracticeIndex({ vocabulary: content.vocabulary, grammar: [], conversations: [], drillGroups: [], avoid })
    const learnedAll = new Set(content.vocabulary.map((x) => x.id))
    const short = content.vocabulary.filter((x) => !isSpaced(x) && syllableCount(x.korean) <= 3)
    for (const answer of short) {
      const qs = index.candidates(`word:${answer.id}`, { random: seeded(1), audio: true, learnedWords: learnedAll })
      const listen = qs.find((q) => q.form === 'listen')
      const texts = listen?.body.type === 'choose' ? listen.body.options.map((o) => o.text) : []
      for (const t of texts) expect(/\s/.test(t), `練習 ${answer.korean} → ${t}`).toBe(false)
    }
    const words = Object.fromEntries(content.vocabulary.map((x) => [x.id, { chapter: 1 }]))
    const listening = listeningCandidates({ vocabulary: content.vocabulary, conversations: [], events: [], sentences: [], avoid }, { words, completedEvents: [] }, seeded(1))
    for (const q of listening) {
      if (/\s/.test(q.audio.korean) || syllableCount(q.audio.korean) > 3) continue
      for (const o of q.options) expect(/\s/.test(o.korean), `リスニング ${q.audio.korean} → ${o.korean}`).toBe(false)
    }
  })
})
