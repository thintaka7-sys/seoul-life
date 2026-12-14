// Antigravity の検証用のセーブデータの決まり（scripts/e2e/save-points.mjs）が、ゲームと食い違っていないこと
import { describe, expect, it } from 'vitest'
import { DEVICE_SETTING_KEYS, defaultSettings } from './settings'

interface SavePoint {
  file: string
  before?: string
  at?: { event: string; step: number }
  end?: boolean
  noteRetry?: boolean
  ja: string
}
// .mjs には型がないので、文字列で読み込む（形は上の SavePoint）
const modPath = '../../scripts/e2e/save-points.mjs'
const mod = (await import(/* @vite-ignore */ modPath)) as { SAVE_POINTS: SavePoint[]; PORTABLE_DEFAULT_SETTINGS: Record<string, unknown> }

describe('Antigravity の検証用のセーブデータ（save-points.mjs）', () => {
  it('書き出しファイルに入れる設定は、ゲームの初めの設定から端末ごとの値を除いたもの', () => {
    const expected: Record<string, unknown> = { ...defaultSettings() }
    for (const key of DEVICE_SETTING_KEYS) delete expected[key]
    expect(mod.PORTABLE_DEFAULT_SETTINGS).toEqual(expected)
  })

  it('ファイル名は重ならず、どれも場所（before・at・end・noteRetry）を1つだけ持つ', () => {
    const files = mod.SAVE_POINTS.map((p) => p.file)
    expect(new Set(files).size).toBe(files.length)
    for (const p of mod.SAVE_POINTS) expect([p.before, p.at, p.end, p.noteRetry].filter((x) => x !== undefined), p.file).toHaveLength(1)
  })
})
