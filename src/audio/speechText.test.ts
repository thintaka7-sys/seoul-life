import { describe, expect, it } from 'vitest'
import { speechText } from './speechText'

describe('読み上げる文（字母だけの語を省く）', () => {
  it('ㅋㅋㅋ・ㅎㅎ・ㅠㅠ を省く', () => {
    expect(speechText('진짜 웃겨 ㅋㅋㅋ')).toBe('진짜 웃겨')
    expect(speechText('고마워 ㅎㅎ')).toBe('고마워')
    expect(speechText('늦어서 미안해 ㅠㅠ')).toBe('늦어서 미안해')
    expect(speechText('ㅋㅋ 진짜?')).toBe('진짜?')
    expect(speechText('대박 ㅋㅋㅋ!')).toBe('대박')
  })

  it('字母だけの語がなければ、そのまま', () => {
    expect(speechText('두 시 반에 만나요.')).toBe('두 시 반에 만나요.')
  })

  it('音節を含まない文（字母のレッスンなど）は、そのまま', () => {
    expect(speechText('ㄱ')).toBe('ㄱ')
    expect(speechText('ㅋㅋㅋ')).toBe('ㅋㅋㅋ')
  })
})

describe('読み上げる文（英字1文字。Phase 9 区切り2 の計画 Q3 の A）', () => {
  it('英字1文字のすぐ後ろにハングルが続くときは、韓国語の読みにする（G열 → 지열）', () => {
    expect(speechText('5관 G열 7번')).toBe('5관 지열 7번')
    expect(speechText('제가 앉은 자리는 G열 7번이에요.')).toBe('제가 앉은 자리는 지열 7번이에요.')
  })

  it('続いた英字（KTX など）と、後ろにハングルのない英字は、そのまま', () => {
    expect(speechText('KTX를 타요.')).toBe('KTX를 타요.')
    expect(speechText('G 열')).toBe('G 열')
  })
})
