// まちがいの選択肢の「近さ」（Phase 9 の前の見直し。2026-12-27）。
// 長さで答えが分からないように、正解と長さ（音節の数・日本語の字数）や音が近い言葉を先に選ぶ。
// 小テスト（wordQuiz.ts）・練習と今日の復習（questions.ts）・リスニング（listening/questions.ts）で使う。
// 教材担当の一覧（scripts/content/quizList.ts）からも使うので、実行時に読み込むのは拡張子つきの jamo.ts だけ。

import { splitSyllable } from '../hangul/jamo.ts'

/** 何で比べるか：韓国語の選択肢（聞いて選ぶ・韓国語で何と言いますか・穴埋め）か、日本語の選択肢（意味を選ぶ） */
export type ClosenessBy = 'korean' | 'japanese'

/** 近さ。数の小さいほど近い。比べるときは closenessKey の並びを前から比べる */
export interface Closeness {
  /** 正解に空白がないのに、候補に空白がある（새해 복 많이 받으세요 のような長い言い方）なら 1 */
  space: 0 | 1
  /** 長さの差の段：0＝近い、1＝少し違う、2＝遠い */
  length: 0 | 1 | 2
  /** 音の近さ（韓国語だけ。0〜3。大きいほど近い）：1音節目の初声・中声が同じ、最後の音節が同じ */
  sound: number
}

interface KoreanFeatures {
  syllables: number
  hasSpace: boolean
  first: ReturnType<typeof splitSyllable>
  last: string | undefined
  hangulCount: number
}

/** 同じ言葉を何度も比べるので、言葉ごとの値を覚えておく（教材の言葉の数だけ） */
const featureCache = new Map<string, KoreanFeatures>()

function koreanFeatures(korean: string): KoreanFeatures {
  const cached = featureCache.get(korean)
  if (cached !== undefined) return cached
  const chars = [...korean]
  const hangul = chars.filter((ch) => splitSyllable(ch) !== null)
  const f: KoreanFeatures = {
    syllables: chars.filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length,
    hasSpace: /\s/.test(korean.trim()),
    first: splitSyllable(hangul[0] ?? ''),
    last: hangul[hangul.length - 1],
    hangulCount: hangul.length,
  }
  featureCache.set(korean, f)
  return f
}

/** 音節の数（ハングルの音節・文字・数字を数える。空白と句読点は数えない） */
export function syllableCount(korean: string): number {
  return koreanFeatures(korean).syllables
}

/** 音の近さ（0〜3） */
export function soundScore(answer: string, candidate: string): number {
  const a = koreanFeatures(answer)
  const b = koreanFeatures(candidate)
  if (a.first === null || b.first === null) return 0
  let score = 0
  if (a.first.initial === b.first.initial) score++
  if (a.first.medial === b.first.medial) score++
  if (a.hangulCount >= 2 && b.hangulCount >= 2 && a.last === b.last) score++
  return score
}

/** 韓国語の長さの段：音節の差が1以内なら 0、2なら 1、それより大きければ 2 */
function koreanLengthBand(answer: string, candidate: string): 0 | 1 | 2 {
  const d = Math.abs(syllableCount(answer) - syllableCount(candidate))
  return d <= 1 ? 0 : d <= 2 ? 1 : 2
}

/** 日本語の長さの段：差が2字以内か 1.5倍まで なら 0、2倍まで なら 1、それより大きければ 2 */
function japaneseLengthBand(answer: string, candidate: string): 0 | 1 | 2 {
  const a = [...answer].length
  const b = [...candidate].length
  const ratio = Math.max(a, b) / Math.max(1, Math.min(a, b))
  if (Math.abs(a - b) <= 2 || ratio <= 1.5) return 0
  return ratio <= 2 ? 1 : 2
}

export function closeness(answer: { korean: string; japanese: string }, candidate: { korean: string; japanese: string }, by: ClosenessBy): Closeness {
  if (by === 'japanese') return { space: 0, length: japaneseLengthBand(answer.japanese, candidate.japanese), sound: 0 }
  return {
    space: !koreanFeatures(answer.korean).hasSpace && koreanFeatures(candidate.korean).hasSpace ? 1 : 0,
    length: koreanLengthBand(answer.korean, candidate.korean),
    sound: soundScore(answer.korean, candidate.korean),
  }
}

/** 並べるときの値（前から比べ、小さいほうが先） */
export function closenessKey(c: Closeness): number[] {
  return [c.space, c.length, -c.sound]
}

/** 近いと言えるか（空白の違いがなく、長さの差が近い段） */
export function isNear(c: Closeness): boolean {
  return c.space === 0 && c.length === 0
}

function compareKeys(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

/**
 * 候補を近い順に並べる。group（範囲。小さいほど先。例：覚えた単語＝0、まだの単語＝1）を最初に比べ、次に近さ。
 * 同じ値どうしは、渡した順のまま（渡す前に混ぜておけば、同じ値の中はランダム）
 */
export function sortByCloseness<T extends { korean: string; japanese: string }>(
  answer: { korean: string; japanese: string },
  items: readonly T[],
  by: ClosenessBy,
  group: (item: T) => number = () => 0,
): T[] {
  const keyed = items.map((item) => ({ item, key: [group(item), ...closenessKey(closeness(answer, item, by))] }))
  return keyed.sort((a, b) => compareKeys(a.key, b.key)).map((k) => k.item)
}
