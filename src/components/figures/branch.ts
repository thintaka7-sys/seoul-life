import type { BranchKind } from '../../data/types'

/** 分かれ道の図の札（何度出ても同じ見た目にするため、種類ごとに決まった札と色。CONTENT_FORMAT 23-2） */
export const BRANCH_KIND_LABELS: Record<BranchKind, string> = { batchim: 'パッチムで分かれる', vowel: '母音で分かれる' }
