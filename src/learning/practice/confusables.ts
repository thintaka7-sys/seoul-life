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

/** 意味の比べ方：かっこの中・句読点・空白を除く（「さようなら（立ち去る人に）」→「さようなら」）。全部がかっこの中なら空になる */
export function plainMeaning(japanese: string): string {
  return japanese.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[、。！？!?「」『』・〜~\s]/g, '')
}

/** 選択肢に並べる単語（Vocab の一部） */
interface OptionWord {
  id: string
  korean: string
  japanese: string
}

/**
 * 意味が重なるか：かっこの中・句読点・空白を除いて、片方がもう片方を含む（「ありがとう（タメ口）」と「ありがとうございます」）。
 * 教材担当の一覧（quizList.ts）の ⚠「意味が重なる」と同じ比べ方。全部がかっこの中の訳は、元の文字どうしが同じときだけ重なるとする
 */
export function meaningsOverlap(a: string, b: string): boolean {
  const [pa, pb] = [plainMeaning(a), plainMeaning(b)]
  if (pa === '' || pb === '') return a === b
  return pa.includes(pb) || pb.includes(pa)
}

/**
 * まちがいの選択肢どうしが重なるか（区切り2。2026-12-27）：韓国語が同じ・意味が重なる（meaningsOverlap）・選択肢にしない組。
 * 重なる2つが並ぶと「どちらも正解ではない」と分かってしまうので、1問に1つだけにする。
 * 正解とまちがいの選択肢の間は、これまでどおり（意味が同じものと選択肢にしない組だけを外す）。
 */
export function overlaps(avoid: AvoidPairs, a: OptionWord, b: OptionWord): boolean {
  return a.korean === b.korean || meaningsOverlap(a.japanese, b.japanese) || avoids(avoid, a.id, b.id)
}
