// まちがいの選択肢にしない単語の組（src/data/confusables/。CONTENT_FORMAT 32章）。
// どちらを選んでも正解に見える組を、おたがいの選択肢にしない（小テスト・練習・今日の復習・リスニング）。
// 教材担当の一覧（scripts/content/quizList.ts）からも使うので、実行時に読み込むものを持たない。

// 拡張子を付けている：scripts/（Node・nodenext）からも型を確かめるため
import type { Confusable } from '../../data/types.ts'

/** 単語ID → 選択肢にしない相手の単語ID */
export type AvoidPairs = ReadonlyMap<string, ReadonlySet<string>>

/** 組がないとき */
export const NO_AVOID: AvoidPairs = new Map()

/** 組の一覧から引ける形にする（組は向きを持たない） */
export function avoidPairs(pairs: readonly Pick<Confusable, 'words'>[]): AvoidPairs {
  const map = new Map<string, Set<string>>()
  const add = (a: string, b: string) => {
    const set = map.get(a) ?? new Set<string>()
    set.add(b)
    map.set(a, set)
  }
  for (const { words } of pairs) {
    add(words[0], words[1])
    add(words[1], words[0])
  }
  return map
}

/** a の問題に b を選択肢として出してはいけないか */
export function avoids(avoid: AvoidPairs, a: string, b: string): boolean {
  return avoid.get(a)?.has(b) ?? false
}
