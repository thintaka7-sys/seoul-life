// 「覚えよう」のあとの単語の小テスト（GAME_SPEC 4-2。Phase 6 区切り1）の、出す単語・形・まちがいの選択肢の決め方。
// 教材担当の確かめ用の一覧（scripts/content/quizList.ts。npm run quiz:list）からも使うので、
// 実行時に読み込むものを持たない（型だけを読み込む。Node でそのまま動くように）。

// 拡張子を付けている：scripts/（Node・nodenext）からも型を確かめるため
import type { GameEvent, Vocab } from '../../data/types.ts'
import { avoids, NO_AVOID, overlaps, type AvoidPairs } from './confusables.ts'
import { closeness, sortByCloseness, type Closeness, type ClosenessBy } from './closeness.ts'

/** 1回の小テストの問題の数の上限 */
export const WORD_QUIZ_MAX = 5
/** まちがいの選択肢の数（今の練習と同じく、正解を入れて3つ） */
export const WORD_QUIZ_DISTRACTORS = 2

/** 小テストの問題の形：意味を選ぶ（韓国語を見て日本語を選ぶ）・聞いて選ぶ（聞いて韓国語を選ぶ） */
export type WordQuizForm = 'koJa' | 'listen'

type Random = () => number

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const t = a[i] as T
    a[i] = a[j] as T
    a[j] = t
  }
  return a
}

/** 出す単語：同じものを除き、多ければランダムに5語。出す順も混ぜる */
export function pickQuizWords(ids: readonly string[], random: Random): string[] {
  return shuffled([...new Set(ids)], random).slice(0, WORD_QUIZ_MAX)
}

/** 問題の形：意味を選ぶ・聞いて選ぶを交互に（1問目は意味を選ぶ）。読み上げが使えなければ、意味を選ぶだけ */
export function quizForms(count: number, audio: boolean): WordQuizForm[] {
  return Array.from({ length: count }, (_, i) => (audio && i % 2 === 1 ? 'listen' : 'koJa'))
}

/** その章のイベントの「覚えよう」の単語（ファイルの順、同じものは1つ） */
export function chapterLearnWords(events: readonly GameEvent[], chapter: number): string[] {
  const ids: string[] = []
  for (const event of events) {
    if (event.chapter !== chapter) continue
    for (const step of event.steps) if (step.type === 'learn') ids.push(...step.vocabulary)
  }
  return [...new Set(ids)]
}

/**
 * まちがいの選択肢の範囲と、選ぶ順。
 * 範囲：1：すでに覚えた単語のうち同じジャンル、2：すでに覚えた単語のうちほかのジャンル、
 * 3：同じ「覚えよう」のほかの単語、4：同じ章の「覚えよう」の単語（3・4 は同じジャンルが先）。
 * 選ぶ順（Phase 9 の前の見直し）：1〜3（覚えた単語と、いま見た単語）を先に、4 は足りないときだけ。
 * その中では、正解に近いもの（closeness.ts：空白の有無・長さ・音）を先にし、近さが同じなら 1→2→3 の順。
 * 正解の単語と、日本語の意味か韓国語が同じ単語（감사합니다 と 고맙습니다 など）、選択肢にしない組（confusables.ts）は入れない
 */
export type DistractorTier = 1 | 2 | 3 | 4

export interface DistractorSources {
  /** すでに覚えた単語（セーブデータの learning.words） */
  learned: readonly Vocab[]
  /** 同じ「覚えよう」の単語 */
  sameLearn: readonly Vocab[]
  /** 同じ章の「覚えよう」の単語 */
  chapter: readonly Vocab[]
  /** まちがいの選択肢にしない組（省略すると、なし） */
  avoid?: AvoidPairs
}

export interface DistractorCandidate {
  vocab: Vocab
  tier: DistractorTier
  closeness: Closeness
}

/**
 * まちがいの選択肢になりうる単語を、選ぶ順に並べる（random を渡さなければ、同じ順の中は教材の順のまま）。
 * by：韓国語の選択肢（聞いて選ぶ）なら 'korean'、日本語の選択肢（意味を選ぶ）なら 'japanese'
 */
export function distractorOrder(answer: Vocab, sources: DistractorSources, random?: Random, by: ClosenessBy = 'korean'): DistractorCandidate[] {
  const mix = (items: readonly Vocab[]) => (random === undefined ? [...items] : shuffled(items, random))
  const avoid = sources.avoid ?? NO_AVOID
  const usable = (v: Vocab) => v.id !== answer.id && v.japanese !== answer.japanese && v.korean !== answer.korean && !avoids(avoid, answer.id, v.id)
  const sameGenreFirst = (items: readonly Vocab[]) => [...mix(items.filter((v) => v.genre === answer.genre)), ...mix(items.filter((v) => v.genre !== answer.genre))]
  const groups: [DistractorTier, Vocab[]][] = [
    [1, mix(sources.learned.filter((v) => v.genre === answer.genre))],
    [2, mix(sources.learned.filter((v) => v.genre !== answer.genre))],
    [3, sameGenreFirst(sources.sameLearn)],
    [4, sameGenreFirst(sources.chapter)],
  ]
  const seen = new Set<string>()
  const result: DistractorCandidate[] = []
  for (const [tier, items] of groups) {
    for (const vocab of items) {
      if (!usable(vocab) || seen.has(vocab.id)) continue
      seen.add(vocab.id)
      result.push({ vocab, tier, closeness: closeness(answer, vocab, by) })
    }
  }
  return sortByCloseness(answer, result.map((c) => ({ ...c, korean: c.vocab.korean, japanese: c.vocab.japanese })), by, (c) => (c.tier === 4 ? 1 : 0)).map(({ vocab, tier, closeness }) => ({ vocab, tier, closeness }))
}

/**
 * 選ぶ順（distractorOrder）の前から、まちがいの選択肢を選ぶ。選択肢どうしが重なるもの（confusables.ts の overlaps：
 * 韓国語が同じ・かっこを除いた意味が同じ・選択肢にしない組）は飛ばす（skipped）。教材担当の一覧（quizList.ts）も、これで太字を決める
 */
export function chooseDistractors(order: readonly DistractorCandidate[], avoid: AvoidPairs = NO_AVOID, count = WORD_QUIZ_DISTRACTORS): { chosen: DistractorCandidate[]; skipped: DistractorCandidate[] } {
  const chosen: DistractorCandidate[] = []
  const skipped: DistractorCandidate[] = []
  for (const candidate of order) {
    if (chosen.length >= count) break
    if (chosen.some((c) => overlaps(avoid, c.vocab, candidate.vocab))) skipped.push(candidate)
    else chosen.push(candidate)
  }
  return { chosen, skipped }
}

/** まちがいの選択肢を選ぶ（選択肢どうしも、意味と韓国語が重ならないように） */
export function pickDistractors(answer: Vocab, sources: DistractorSources, random: Random, by: ClosenessBy = 'korean', count = WORD_QUIZ_DISTRACTORS): Vocab[] {
  return chooseDistractors(distractorOrder(answer, sources, random, by), sources.avoid, count).chosen.map((c) => c.vocab)
}
