import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SCENE_SOUNDS } from '../data/types'
import { SCENE_SOUND_RECIPES } from './sceneSoundRecipes'
import { recipeLength } from './sfx'

const audioJson = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'assets', 'audio.json'), 'utf8')) as { sfx: Record<string, unknown> }

describe('場面の効果音', () => {
  it('どのIDも、音のファイルかゲームの中の作り方のどちらかがある', () => {
    const missing = SCENE_SOUNDS.filter((id) => SCENE_SOUND_RECIPES[id] === undefined && audioJson.sfx[id] === undefined)
    expect(missing).toEqual([])
  })

  it('コンビニの3つの音（第4章）は、ゲームの中で作る', () => {
    for (const id of ['door_chime', 'scanner', 'microwave'] as const) expect(SCENE_SOUND_RECIPES[id], id).toBeDefined()
  })

  it('第5章の2つの音（鳥の声・メッセージの通知音）も、ゲームの中で作る', () => {
    for (const id of ['birds', 'phone_message'] as const) expect(SCENE_SOUND_RECIPES[id], id).toBeDefined()
  })

  it('犬の声（第5章 story_016）も、ゲームの中で作る。2回の「ワン」で、1秒以内', () => {
    const dog = SCENE_SOUND_RECIPES.dog
    expect(dog).toBeDefined()
    expect(recipeLength(dog ?? [])).toBeLessThanOrEqual(1)
    // 怖くないよう、基本の声は高め（500Hz 以上）
    expect(Math.min(...(dog ?? []).map((n) => Math.min(n.freq, n.toFreq ?? n.freq)))).toBeGreaterThanOrEqual(500)
  })

  it('作る音は短く、大きすぎない（2秒以内・1音の大きさ 0.25 以下）', () => {
    for (const [id, notes] of Object.entries(SCENE_SOUND_RECIPES)) {
      expect(recipeLength(notes), id).toBeLessThanOrEqual(2)
      for (const n of notes) {
        expect(n.gain, id).toBeGreaterThan(0)
        expect(n.gain, id).toBeLessThanOrEqual(0.25)
      }
    }
  })
})
