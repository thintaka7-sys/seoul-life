// ノートの書き取り（GAME_SPEC 4-12。Phase 6 区切り2）の、出す範囲・出す単語・「もう一度書く」リストの決まり。
// 自分で付けた ○・△・× は、今日の復習・図鑑の習得状況に入れない（このリストだけに使う）。

import type { GameEvent } from '../../data/types'
import { chapterLearnWords } from '../practice/wordQuiz'

/** 自分で付ける印：○（書けた）・△（少し違った）・×（書けなかった） */
export type NoteMark = 'good' | 'close' | 'miss'

/** 出す範囲：もう一度書く（リストの単語）・覚えた単語ぜんぶ・第◯章の単語（その章の「覚えよう」の単語のうち覚えたもの） */
export type NoteRange = { kind: 'retry' } | { kind: 'all' } | { kind: 'chapter'; chapter: number }

export interface NoteWordsSource {
  /** 教材にある単語のID（教材の順） */
  vocabularyIds: readonly string[]
  events: readonly GameEvent[]
  /** 覚えた単語（セーブデータの learning.words） */
  learned: Readonly<Record<string, unknown>>
  /** 「もう一度書く」リスト（入った順） */
  retry: readonly string[]
}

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

/** 範囲の単語のID（覚えた単語で、いまの教材にあるものだけ）。retry はリストの順、ほかは教材の順 */
export function noteRangeWords(range: NoteRange, source: NoteWordsSource): string[] {
  const known = new Set(source.vocabularyIds)
  const usable = (id: string) => known.has(id) && source.learned[id] !== undefined
  switch (range.kind) {
    case 'retry':
      return source.retry.filter(usable)
    case 'all':
      return source.vocabularyIds.filter(usable)
    case 'chapter':
      return chapterLearnWords(source.events, range.chapter).filter(usable)
  }
}

/** 「覚えよう」の単語がある章（範囲を選ぶ画面に並べる章。小さい順） */
export function noteChapters(events: readonly GameEvent[]): number[] {
  const chapters = new Set<number>()
  for (const e of events) if (e.steps.some((s) => s.type === 'learn' && s.vocabulary.length > 0)) chapters.add(e.chapter)
  return [...chapters].sort((a, b) => a - b)
}

/**
 * 1回に出す単語：範囲の中の「もう一度書く」リストの単語を、リストに入った順に先に選び、残りは範囲からランダムに選ぶ。
 * 範囲が count より少なければ、その数だけ（計画 Q6）。出す順は混ぜる
 */
export function pickNoteWords(rangeIds: readonly string[], retry: readonly string[], count: number, random: Random): string[] {
  const inRange = new Set(rangeIds)
  const first = retry.filter((id) => inRange.has(id)).slice(0, count)
  const rest = shuffled(
    rangeIds.filter((id) => !first.includes(id)),
    random,
  ).slice(0, Math.max(0, count - first.length))
  return shuffled([...new Set([...first, ...rest])], random)
}

/** 印を付けたあとのリスト：△・× は（なければ）後ろに足し、○ は外す */
export function applyNoteMarks(retry: readonly string[], marks: readonly { id: string; mark: NoteMark }[]): string[] {
  let list = [...retry]
  for (const { id, mark } of marks) {
    if (mark === 'good') list = list.filter((x) => x !== id)
    else if (!list.includes(id)) list.push(id)
  }
  return list
}

/** その回の ○・△・× の数 */
export function countMarks(marks: readonly { mark: NoteMark }[]): Record<NoteMark, number> {
  const counts: Record<NoteMark, number> = { good: 0, close: 0, miss: 0 }
  for (const { mark } of marks) counts[mark]++
  return counts
}
