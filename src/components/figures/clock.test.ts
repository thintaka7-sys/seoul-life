import { describe, expect, it } from 'vitest'
import { CLOCK_RADIUS, CLOCK_SIZE, clockLabel, clockNumbers, clockTicks, hourHandAngle, minuteHandAngle, pointAt } from './clock'

describe('時計の図の形', () => {
  it('短い針は、分の分だけ次の数字へ進む（2時30分は2と3の真ん中）', () => {
    expect(hourHandAngle(2, 30)).toBe(75)
    expect(hourHandAngle(3, 10)).toBe(95)
    expect(hourHandAngle(12, 0)).toBe(0)
    expect(hourHandAngle(6, 0)).toBe(180)
  })

  it('長い針は1分で6度', () => {
    expect(minuteHandAngle(0)).toBe(0)
    expect(minuteHandAngle(10)).toBe(60)
    expect(minuteHandAngle(30)).toBe(180)
    expect(minuteHandAngle(45)).toBe(270)
  })

  it('点の位置：12時は真上、3時は右、6時は真下、9時は左', () => {
    const c = CLOCK_SIZE / 2
    expect(pointAt(0, 10)).toEqual({ x: c, y: c - 10 })
    expect(pointAt(90, 10)).toEqual({ x: c + 10, y: c })
    expect(pointAt(180, 10)).toEqual({ x: c, y: c + 10 })
    expect(pointAt(270, 10)).toEqual({ x: c - 10, y: c })
  })

  it('文字盤の数字は 1〜12 で、12 が真上・3 が右', () => {
    const numbers = clockNumbers()
    expect(numbers.map((n) => n.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(numbers[11]).toEqual({ n: 12, x: CLOCK_SIZE / 2, y: CLOCK_SIZE / 2 - CLOCK_RADIUS.numbers })
    expect(numbers[2]).toEqual({ n: 3, x: CLOCK_SIZE / 2 + CLOCK_RADIUS.numbers, y: CLOCK_SIZE / 2 })
  })

  it('目盛りは60本で、5分ごとの12本が長い', () => {
    const ticks = clockTicks()
    expect(ticks).toHaveLength(60)
    expect(ticks.filter((t) => t.hour)).toHaveLength(12)
  })

  it('読み上げソフト向けの説明', () => {
    expect(clockLabel(2, 30)).toBe('2時30分の時計')
    expect(clockLabel(12, 0)).toBe('12時の時計')
  })
})
