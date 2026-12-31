import { describe, expect, it } from 'vitest'
import type { Reading } from '../../data/types'
import { judgePractice } from '../practice/judge'
import { formatNumber, foundAnswerChunks, foundSelectionText, isFoundAnswer, isFoundSelection, readingPracticeQuestion, readingQuestionKey } from './reading'

const reading: Reading = {
  id: 'reading_002',
  chapter: 1,
  titleJa: 'お隣さんのメモ',
  style: 'memo',
  lines: [{ korean: '떡 맛있게 드세요.', pronunciation: 'トク マシッケ ドゥセヨ', japanese: 'お餅、おいしく召し上がってください。' }],
  questions: [
    { type: 'choice', questionJa: 'だれが書いた？', choices: [{ textJa: '隣の人', correct: true }, { textJa: '店員', correct: false }] },
    { type: 'number', questionJa: 'いくら？', digits: '5500', explanationJa: '오천오백 원' },
    { type: 'write', questionJa: 'もらったものは？', answers: ['떡'] },
    { type: 'find', questionJa: '「おいしく」を探そう', answer: '맛있게', findIn: 'lines' },
    { type: 'choice', questionJa: '安いのは？', choices: [{ korean: '아메리카노', pronunciation: 'アメリカノ', japanese: 'アメリカーノ', correct: true }, { korean: '치즈케이크', pronunciation: 'チジュケイク', japanese: 'チーズケーキ', correct: false }] },
  ],
  reviewed: false,
}

describe('読み物の問題（GAME_SPEC 4-7）', () => {
  it('選ぶ・数字・書く問題は、復習の問題と同じ形にして判定する', () => {
    const choice = readingPracticeQuestion(reading, 0, Math.random)
    expect(choice?.model).toEqual({ korean: '', pronunciation: null, japanese: '隣の人' })
    expect(choice && judgePractice(choice, '隣の人').correct).toBe(true)
    const num = readingPracticeQuestion(reading, 1, Math.random)
    expect(num?.note).toBe('오천오백 원')
    expect(num && judgePractice(num, '5,500원').correct).toBe(true)
    const write = readingPracticeQuestion(reading, 2, Math.random)
    expect(write && judgePractice(write, '떡').correct).toBe(true)
    const ko = readingPracticeQuestion(reading, 4, Math.random)
    expect(ko?.model.korean).toBe('아메리카노')
    expect(readingPracticeQuestion(reading, 3, Math.random)).toBeNull()
    expect(readingPracticeQuestion(reading, 9, Math.random)).toBeNull()
  })

  it('本文から探す問題は、押したまとまりと答えを句読点をそろえてくらべる', () => {
    expect(isFoundAnswer('맛있게', '맛있게')).toBe(true)
    expect(isFoundAnswer('맛있게', '떡')).toBe(false)
    expect(isFoundAnswer('드세요', '드세요.')).toBe(true)
  })

  it('答えが2語以上の探す問題は、本文の語を選んで答える。同じ文の中で続いた語を、本文の順につなげて答えとくらべる（第21章 reading_019。Phase 10 区切り1）', () => {
    expect(foundAnswerChunks('맛있게')).toBe(1)
    expect(foundAnswerChunks('산 후에')).toBe(2)
    // 「이불을 산 후에 맛있는 것도 사 가자!」の 산（1番目）・후에（2番目）
    const san = { line: 5, index: 1, text: '산' }
    const hue = { line: 5, index: 2, text: '후에' }
    expect(isFoundSelection('산 후에', [san, hue])).toBe(true)
    expect(isFoundSelection('산 후에', [hue, san])).toBe(true) // 押した順は問わない
    expect(isFoundSelection('산 후에', [san])).toBe(false) // 足りない
    expect(isFoundSelection('산 후에', [san, hue, { line: 5, index: 3, text: '맛있는' }])).toBe(false) // 多い
    expect(isFoundSelection('산 후에', [san, { line: 5, index: 4, text: '후에' }])).toBe(false) // 離れている
    expect(isFoundSelection('산 후에', [san, { line: 4, index: 2, text: '후에' }])).toBe(false) // ほかの文
    expect(isFoundSelection('산 후에', [])).toBe(false)
    expect(isFoundSelection('드세요', [{ line: 0, index: 2, text: '드세요.' }])).toBe(true) // 1語でも同じ決まり
    expect(foundSelectionText([hue, san])).toBe('산 후에')
  })

  it('記録のキーと、値段の区切り', () => {
    expect(readingQuestionKey('reading_002', 3)).toBe('reading_002#3')
    expect(formatNumber('5500')).toBe('5,500')
    expect(formatNumber('3:30')).toBe('3:30')
  })
})
