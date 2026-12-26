// 「覚えよう」のあとの単語の小テスト（GAME_SPEC 4-2）の問題を作る。
// 出す単語・形・まちがいの選択肢の決め方は wordQuiz.ts（教材担当の一覧と同じ決まり）。

import type { GameEvent, Vocab } from '../../data/types'
import type { AvoidPairs } from './confusables'
import { wordQuizQuestion, type PracticeQuestion } from './questions'
import { chapterLearnWords, pickDistractors, pickQuizWords, quizForms } from './wordQuiz'

export interface WordQuizInput {
  /** その「覚えよう」の単語のID */
  vocabulary: readonly string[]
  /** イベントの章（フリガナの表示と、まちがいの選択肢の「同じ章の単語」） */
  chapter: number
  /** すでに覚えた単語のID（セーブデータの learning.words） */
  learned: readonly string[]
  /** 読み上げが使えるか（使えなければ「意味を選ぶ」だけ） */
  audio: boolean
  random: () => number
  /** まちがいの選択肢にしない組 */
  avoid?: AvoidPairs
}

/** 小テストの問題（作れなければ []。単語のない「覚えよう」など） */
export function buildWordQuiz(input: WordQuizInput, vocabulary: readonly Vocab[], events: readonly GameEvent[]): PracticeQuestion[] {
  const byId = new Map(vocabulary.map((v) => [v.id, v]))
  const lookup = (ids: readonly string[]) => ids.flatMap((id) => byId.get(id) ?? [])
  const sources = {
    learned: lookup(input.learned),
    sameLearn: lookup(input.vocabulary),
    chapter: lookup(chapterLearnWords(events, input.chapter)),
    avoid: input.avoid,
  }
  const words = lookup(pickQuizWords(input.vocabulary, input.random))
  const forms = quizForms(words.length, input.audio)
  return words.flatMap((v, i) => {
    const form = forms[i] ?? 'koJa'
    // 聞いて選ぶは韓国語の選択肢、意味を選ぶは日本語の選択肢なので、近さを比べるものを変える
    const distractors = pickDistractors(v, sources, input.random, form === 'listen' ? 'korean' : 'japanese')
    if (distractors.length === 0) return []
    return [wordQuizQuestion(v, form, distractors, { random: input.random, chapter: input.chapter })]
  })
}
