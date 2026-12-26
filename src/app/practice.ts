// 復習・練習の画面から使う、教材とセーブデータのつなぎ。

import { content } from '../data'
import { parseFormId } from '../learning/forms/forms'
import { avoidPairs } from '../learning/practice/confusables'
import { createPracticeIndex } from '../learning/practice/questions'
import { parseReviewKey, reviewKey } from '../learning/review/review'
import type { SaveData } from '../storage/saveData'

/** まちがいの選択肢にしない単語の組（小テスト・練習・今日の復習・リスニングで使う） */
export const wordAvoid = avoidPairs(content.confusables)

/** 教材から問題を作る索引（ドリルとテストの問題も含む） */
export const practiceIndex = createPracticeIndex({
  vocabulary: content.vocabulary,
  grammar: content.grammar,
  conversations: content.conversations,
  drillGroups: [...content.drills.map((d) => d.items), ...content.chapterTests.map((t) => t.items)],
  earSets: content.earSets,
  avoid: wordAvoid,
})

/**
 * 今日の復習に出せるキーか。聞き分け（ear:）は聞く問題だけなので、読み上げが使えない日は出さない（期限はそのまま残す）
 */
export function reviewable(audio: boolean): (key: string) => boolean {
  return (key) => practiceIndex.exists(key) && (audio || parseReviewKey(key)?.kind !== 'ear')
}

/** 練習で選べるもの */
export type PracticeCategory = 'word' | 'grammar' | 'turn'

/** 学んだもの（覚えた単語・文法、正解した会話の往復）のうち、いまの教材で問題を作れるもののキー */
export function learnedKeys(save: SaveData, category: PracticeCategory): string[] {
  const { words, grammar, conversations } = save.learning
  const keys =
    category === 'word'
      ? Object.keys(words).map((id) => reviewKey('word', id))
      : category === 'grammar'
        ? Object.keys(grammar).map((id) => reviewKey('grammar', id))
        : Object.entries(conversations)
            .filter(([, r]) => r.choice || r.write)
            .map(([id]) => reviewKey('turn', id))
  return keys.filter(practiceIndex.exists)
}

/** 覚えた単語のID（練習・今日の復習・章末テストで、単語のまちがいの選択肢を覚えた単語から先に選ぶため。Phase 9 の前の見直し） */
export function learnedWordIds(save: SaveData): ReadonlySet<string> {
  return new Set(Object.keys(save.learning.words))
}

/** フリガナの表示を決める章：単語・文法・形が変わる言葉は覚えたときの章（会話は会話の章、ドリルは1章） */
export function chapterOfKey(save: SaveData): (key: string) => number | undefined {
  return (key) => {
    const parsed = parseReviewKey(key)
    if (parsed?.kind === 'word') return save.learning.words[parsed.id]?.chapter
    if (parsed?.kind === 'grammar') return save.learning.grammar[parsed.id]?.chapter
    if (parsed?.kind === 'form') {
      const vocabId = parseFormId(parsed.id)?.vocabId
      return vocabId === undefined ? undefined : save.learning.words[vocabId]?.chapter
    }
    return undefined
  }
}
