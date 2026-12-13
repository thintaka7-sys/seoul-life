import { describe, expect, it } from 'vitest'
import { backTarget, type GameState, type Scene } from './gameState'

// ブラウザの「戻る」（App の useBrowserBack）は、backTarget が null の画面では何もせず、その画面のまま（Phase 6 区切り3）。
// その画面の一覧が増えたり減ったりしたら、このテストで気づく
const at = (scene: Scene) => ({ scene }) as GameState

describe('ブラウザの「戻る」を効かなくする画面', () => {
  it('タイトル画面とセーブデータが読めない画面だけ', () => {
    expect(backTarget(at({ name: 'title' }))).toBeNull()
    expect(backTarget(at({ name: 'saveError', reason: 'parse_error', detail: '', backupKey: null }))).toBeNull()
  })

  it('ほかの画面は、画面の中の「戻る」「やめる」と同じ', () => {
    expect(backTarget(at({ name: 'settings', back: { name: 'title' } }))).toBe('closeSettings')
    expect(backTarget(at({ name: 'main' }))).toBe('backToTitle')
    expect(backTarget(at({ name: 'location', locationId: 'home' }))).toBe('backToMap')
    expect(backTarget(at({ name: 'event', locationId: 'home' }))).toBe('leaveEvent')
    expect(backTarget(at({ name: 'note', back: { name: 'main' } }))).toBe('closeStudyScene')
  })
})
