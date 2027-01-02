import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import { drillsInListOrder } from './drillOrder'

describe('基礎ドリルの一覧の並び（Phase 9 区切り5 の Q2 の A）', () => {
  it('ID の順（出てきた章の順）。「〜とき」「第2部のまとめ」のあとに、第21章の「前と後」（Phase 10 区切り1）・第22章の「長い否定」（区切り2）・第23章の「天気と季節」（区切り3）・第24章の「誘う言い方」（区切り4）・第25章の「秋夕の言葉」（区切り5）・第26章の「〜みたいです」「第3部のまとめ」（区切り6。「第3部のまとめ」がいちばん下）', () => {
    const list = drillsInListOrder(content.drills)
    expect(list.map((d) => d.id)).toEqual(Array.from({ length: 30 }, (_, i) => `drill_${String(i + 1).padStart(3, '0')}`))
    expect(list.slice(-7).map((d) => d.titleJa)).toEqual(['前と後', '長い否定', '天気と季節', '誘う言い方', '秋夕の言葉', '「〜みたいです」', '第3部のまとめ'])
  })

  it('もとの配列は変えない', () => {
    const before = content.drills.map((d) => d.id)
    drillsInListOrder(content.drills)
    expect(content.drills.map((d) => d.id)).toEqual(before)
  })
})
