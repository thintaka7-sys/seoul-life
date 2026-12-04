import { describe, expect, it } from 'vitest'
import { envelope, renderNotes } from './renderNotes'
import { SCENE_SOUND_RECIPES } from './sceneSoundRecipes'
import { SFX_RECIPES, recipeLength, type Note } from './sfx'

const SR = 48000
const peak = (data: Float32Array) => data.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
/** 上向きに 0 をまたいだ回数から、音の高さ（Hz）を見積もる */
function pitch(data: Float32Array, from: number, to: number): number {
  let crossings = 0
  for (let i = from + 1; i < to; i++) if ((data[i - 1] ?? 0) < 0 && (data[i] ?? 0) >= 0) crossings++
  return crossings / ((to - from) / SR)
}

describe('renderNotes', () => {
  it('長さは、最後の音の終わり＋少しの無音', () => {
    const notes: Note[] = [{ freq: 440, at: 0.1, dur: 0.2, wave: 'sine', gain: 0.1 }]
    const data = renderNotes(notes, SR)
    expect(Math.abs(data.length - 0.33 * SR)).toBeLessThanOrEqual(1)
    // 始まる前と、終わった後は無音
    expect(peak(data.subarray(0, Math.round(0.1 * SR) - 1))).toBe(0)
    expect(peak(data.subarray(Math.round(0.3 * SR) + 2))).toBe(0)
  })

  it('大きさは gain を超えず、立ち上がりの後に gain 近くまで上がる', () => {
    const data = renderNotes([{ freq: 440, at: 0, dur: 0.5, wave: 'sine', gain: 0.2 }], SR)
    expect(peak(data)).toBeLessThanOrEqual(0.2)
    expect(peak(data)).toBeGreaterThan(0.18)
  })

  it('音の高さが合っている（正弦波・四角い波）。toFreq では高さが変わる', () => {
    const sine = renderNotes([{ freq: 660, at: 0, dur: 1, wave: 'sine', gain: 0.2 }], SR)
    expect(pitch(sine, 0, Math.round(0.5 * SR))).toBeCloseTo(660, -1)
    const square = renderNotes([{ freq: 1800, at: 0, dur: 0.1, wave: 'square', gain: 0.06 }], SR)
    expect(pitch(square, 0, Math.round(0.1 * SR))).toBeCloseTo(1800, -2)
    const slide = renderNotes([{ freq: 880, toFreq: 440, at: 0, dur: 1, wave: 'sine', gain: 0.2 }], SR)
    expect(pitch(slide, 0, SR / 10)).toBeGreaterThan(pitch(slide, (SR * 9) / 10, SR))
  })

  it('大きさの形：始まりと終わりはごく小さく、途中で gain', () => {
    const n = { dur: 0.5, gain: 0.2 }
    expect(envelope(0, n)).toBeCloseTo(0.0001, 6)
    expect(envelope(0.012, n)).toBeCloseTo(0.2, 6)
    expect(envelope(0.5, n)).toBeCloseTo(0.0001, 6)
    expect(envelope(0.6, n)).toBe(0)
  })

  it('sustain を付けると、その間は gain のまま保ち、その後に下がる', () => {
    const n = { dur: 0.3, gain: 0.1, sustain: 0.1 }
    expect(envelope(0.05, n)).toBeCloseTo(0.1, 6)
    expect(envelope(0.1, n)).toBeCloseTo(0.1, 6)
    expect(envelope(0.2, n)).toBeLessThan(0.1)
    expect(envelope(0.3, n)).toBeCloseTo(0.0001, 6)
    // 保つ時間が長すぎても、dur を超えない
    expect(envelope(0.3, { ...n, sustain: 5 })).toBeCloseTo(0.1, 6)
    expect(envelope(0.31, { ...n, sustain: 5 })).toBe(0)
  })

  it('いまの効果音と場面の効果音は、どれも音が出て、割れない（1.0 を超えない）', () => {
    for (const [name, notes] of [...Object.entries(SFX_RECIPES), ...Object.entries(SCENE_SOUND_RECIPES)]) {
      if (notes === undefined) continue
      const data = renderNotes(notes, SR)
      expect(data.length, name).toBeGreaterThanOrEqual(Math.floor(recipeLength(notes) * SR))
      expect(peak(data), name).toBeGreaterThan(0.01)
      expect(peak(data), name).toBeLessThan(1)
    }
  })
})
