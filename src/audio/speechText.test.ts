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
