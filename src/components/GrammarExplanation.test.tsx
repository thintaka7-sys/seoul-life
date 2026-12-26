// 文法カードの説明（第1部の形と、吹き出しの形 bubbles。Phase 9 の前の見直し）。
// 読み上げボタンはゲームの状態（Context）を使うので、ここでは印だけの部品に置き換える
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Grammar } from '../data/types'
import { GrammarExplanation } from './GrammarExplanation'

vi.mock('./SpeakButton', () => ({ SpeakButton: ({ text }: { text: string }) => <button data-speak={text}>読み上げ</button> }))

const base = { id: 'grammar_900', title: '〜(으)ㄹ 거예요', level: 1, examples: [{ korean: '할 거예요.', pronunciation: 'ハル ッコエヨ', japanese: 'するつもりです。' }], reviewed: false }
const formation = { type: 'formation' as const, parts: ['하', 'ㄹ 거예요'], result: '할 거예요' }
const count = (s: string, needle: string) => s.split(needle).length - 1

describe('文法カードの説明', () => {
  it('第1部の形：説明の吹き出し → つなげ方 → 図（今までどおり）', () => {
    const g: Grammar = { ...base, explanation: '予定を言う形です。', connectionJa: 'パッチムがなければ ㄹ 거예요。', figures: [formation] }
    const html = renderToStaticMarkup(<GrammarExplanation grammar={g} />)
    expect(count(html, 'class="teacher-says__bubble"')).toBe(1)
    expect(html).toContain('learn-card__connection')
    expect(html).not.toContain('grammar-bubble')
    const order = ['予定を言う形です。', 'つなげ方', 'パッチムがなければ', 'class="figure'].map((t) => html.indexOf(t))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('吹き出しの形：吹き出しごとに見出しの札・文、図はその吹き出しのすぐ後ろ（次の吹き出しより前）', () => {
    const g: Grammar = {
      ...base,
      bubbles: [
        { headingJa: '意味', textJa: '予定を言う形です。' },
        { headingJa: 'つなげ方', textJa: 'パッチムがなければ ㄹ 거예요 を付けます。', figures: [formation] },
        { textJa: 'ㄹ のあとの 거 は［꺼］と読みます。' },
      ],
    }
    const html = renderToStaticMarkup(<GrammarExplanation grammar={g} />)
    expect(count(html, 'class="grammar-bubble"')).toBe(3)
    expect(count(html, 'class="grammar-bubble__heading"')).toBe(2)
    expect(html).toContain('<p class="grammar-bubble__heading">意味</p>')
    expect(html).not.toContain('learn-card__connection')
    const figure = html.indexOf('class="figure')
    expect(figure).toBeGreaterThan(html.indexOf('パッチムがなければ'))
    expect(figure).toBeLessThan(html.indexOf('［꺼］'))
    expect(count(html, 'class="figure')).toBeGreaterThan(0)
  })
})
