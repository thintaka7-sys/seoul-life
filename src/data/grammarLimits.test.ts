// 文法カードの吹き出しの長さの決まり（Phase 9 の前の見直し）
import { describe, expect, it } from 'vitest'
import { charCount, grammarBubbleIssues, sentenceCount } from './grammarLimits'

describe('文の数と字数の数え方', () => {
  it('「。」「！」「？」で数える。かっこの中・韓国語の「?」は数えない。最後に句点がなければ1文に数える', () => {
    expect(sentenceCount('予定を言う形です。予想にも使います。')).toBe(2)
    expect(sentenceCount('뭐 할 거예요?（何をするつもりですか。）と聞きます。')).toBe(1)
    expect(sentenceCount('「行きます。」と約束します！ 大丈夫？')).toBe(2)
    expect(sentenceCount('パッチムがなければ ㄹ 거예요')).toBe(1)
    expect(sentenceCount('')).toBe(0)
  })

  it('字数は空白を数えない', () => {
    expect(charCount('할 거예요 です')).toBe(6)
  })
})

describe('吹き出しの決まり', () => {
  const bubble = (textJa: string, headingJa?: string) => (headingJa === undefined ? { textJa } : { textJa, headingJa })
  const ok = [bubble('意味の説明です。', '意味'), bubble('付け方の説明です。', 'つなげ方'), bubble('読み方の説明です。')]

  it('決まりどおりなら何も出ない', () => {
    expect(grammarBubbleIssues({ id: 'grammar_100', bubbles: ok, answerNoteJa: 'パッチムがなければ ㄹ 거예요、あれば 을 거예요' })).toEqual([])
  })

  it('4文・121字・見出し13字・吹き出しが1個や7個・answerNoteJa が61字や2文を見つける', () => {
    expect(grammarBubbleIssues({ id: 'g', bubbles: [bubble('一。二。三。四。'), ...ok] })).toEqual(['g 吹き出し1：4文（3文まで）'])
    expect(grammarBubbleIssues({ id: 'g', bubbles: [bubble('あ'.repeat(121)), ...ok] })).toEqual(['g 吹き出し1：121字（120字まで）'])
    expect(grammarBubbleIssues({ id: 'g', bubbles: [bubble('文です。', 'あ'.repeat(13)), ...ok] })[0]).toContain('見出しが13字')
    expect(grammarBubbleIssues({ id: 'g', bubbles: [bubble('文です。')] })).toEqual(['g 吹き出しが1個（2〜6個）'])
    expect(grammarBubbleIssues({ id: 'g', bubbles: [...ok, ...ok, bubble('文です。')] })).toEqual(['g 吹き出しが7個（2〜6個）'])
    expect(grammarBubbleIssues({ id: 'g', bubbles: ok, answerNoteJa: 'あ'.repeat(61) })).toEqual(['g answerNoteJa：61字（60字まで）'])
    expect(grammarBubbleIssues({ id: 'g', bubbles: ok, answerNoteJa: '一つ目。二つ目。' })).toEqual(['g answerNoteJa：2文（1文まで）'])
  })
})
