import { describe, expect, it } from 'vitest'
import { content } from '../../data'
import { drillsInListOrder } from './drillOrder'

describe('基礎ドリルの一覧の並び（Phase 9 区切り5 の Q2 の A）', () => {
  it('ID の順（出てきた章の順）。「〜とき」「第2部のまとめ」のあとに、第21章の「前と後」（Phase 10 区切り1）', () => {
    const list = drillsInListOrder(content.drills)
    expect(list.map((d) => d.id)).toEqual(Array.from({ length: 24 }, (_, i) => `drill_${String(i + 1).padStart(3, '0')}`))
    expect(list.slice(-3).map((d) => d.titleJa)).toEqual(['「〜とき」', '第2部のまとめ', '前と後'])
  })

  it('もとの配列は変えない', () => {
    const before = content.drills.map((d) => d.id)
    drillsInListOrder(content.drills)
    expect(content.drills.map((d) => d.id)).toEqual(before)
  })
})
