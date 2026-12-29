import type { Drill } from '../../data/types'

/**
 * 基礎ドリルの一覧の並び（Phase 9 区切り5 の Q2 の A）：ID の順＝ドリルが出てきた章の順。
 * それまでは、ファイル名（英語名）の ABC 順に並んでいた。「第2部のまとめ」（drill_023）がいちばん下に来る
 */
export function drillsInListOrder(drills: readonly Drill[]): Drill[] {
  return [...drills].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
