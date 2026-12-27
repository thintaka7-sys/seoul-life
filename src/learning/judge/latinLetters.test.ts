import { describe, expect, it } from 'vitest'
import { spellOutLetterBeforeHangul, spellOutSingleLetters } from './latinLetters'

describe('英字1文字の読み（Phase 9 区切り2 の計画 Q3）', () => {
  it('読み上げ用：すぐ後ろにハングルが続く英字1文字だけを読みにする', () => {
    expect(spellOutLetterBeforeHangul('G열 7번')).toBe('지열 7번')
    expect(spellOutLetterBeforeHangul('A열 B열')).toBe('에이열 비열')
    expect(spellOutLetterBeforeHangul('G 열')).toBe('G 열')
    expect(spellOutLetterBeforeHangul('KTX를')).toBe('KTX를')
  })

  it('話した答えの判定用：前後に英字のない英字1文字を、大文字でも小文字でも読みにする', () => {
    expect(spellOutSingleLetters('G열 7번')).toBe('지열 7번')
    expect(spellOutSingleLetters('g 열')).toBe('지 열')
    expect(spellOutSingleLetters('KTX 표')).toBe('KTX 표')
    expect(spellOutSingleLetters('안녕하세요')).toBe('안녕하세요')
  })
})
