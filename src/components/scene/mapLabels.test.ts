import { describe, expect, it } from 'vitest'
import { keepLabelsInside } from './mapLabels'

type Rect = { left: number; right: number; width: number }

/**
 * マップ（幅 300px）と札の偽物（テストは DOM のない node で流すため）。
 * 札の位置は left・幅で決め、style.translate でずらした量を rect に足す
 */
function setup(labels: { left: number; width: number }[]) {
  const els = labels.map(({ left, width }) => {
    const style = { translate: '' }
    return {
      style,
      getBoundingClientRect: (): Rect => {
        const dx = Number.parseFloat(style.translate || '0') || 0
        return { left: left + dx, right: left + width + dx, width }
      },
    }
  })
  const map = {
    getBoundingClientRect: (): Rect => ({ left: 0, right: 300, width: 300 }),
    querySelectorAll: () => els,
  }
  // 偽物なので、関数が使う所（getBoundingClientRect・querySelectorAll・style.translate）だけを持つ
  return { map: map as unknown as HTMLElement, els }
}

describe('マップの札をマップの内側に収める（Phase 9 区切り1）', () => {
  it('右にはみ出す札は左へ、左にはみ出す札は右へずらす（端から4px あける）。収まっている札はそのまま', () => {
    const { map, els } = setup([
      { left: 250, width: 80 }, // 右の端を 30px こえる
      { left: -20, width: 100 }, // 左の端を 20px こえる
      { left: 100, width: 80 },
    ])
    keepLabelsInside(map)
    expect(els.map((e) => e.style.translate)).toEqual(['-34px 0', '24px 0', ''])
  })

  it('もう一度直すときは、前のずらしを消してから測る（幅が変わったとき）', () => {
    const { map, els } = setup([{ left: 250, width: 80 }])
    keepLabelsInside(map)
    keepLabelsInside(map)
    expect(els[0]?.style.translate).toBe('-34px 0')
  })
})
