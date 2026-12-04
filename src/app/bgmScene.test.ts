import { describe, expect, it } from 'vitest'
import { STUDY_VOLUME } from '../audio/bgmTiming'
import { content, findStory } from '../data'
import { bgmFor } from './bgmScene'

describe('bgmFor', () => {
  it('タイトル・マップ・施設の曲', () => {
    expect(bgmFor({ name: 'title' })).toEqual({ track: 'title', level: 1 })
    expect(bgmFor({ name: 'main' })).toEqual({ track: 'map', level: 1 })
    expect(bgmFor({ name: 'location', locationId: 'home' })).toEqual({ track: 'home', level: 1 })
    expect(bgmFor({ name: 'location', locationId: 'cafe' })).toEqual({ track: 'cafe', level: 1 })
    // 場所ごとの曲（GAME_SPEC 10-4。2026-12-04）。曲がまだない場所は、街のマップの曲
    expect(bgmFor({ name: 'location', locationId: 'convenience_store' })).toEqual({ track: 'convenience_store', level: 1 })
    expect(bgmFor({ name: 'location', locationId: 'park' })).toEqual({ track: 'park', level: 1 })
    expect(bgmFor({ name: 'location', locationId: 'station' })).toEqual({ track: 'map', level: 1 })
  })

  it('イベントは施設の曲。おはなしで指定した曲があればそれ、none なら止める', () => {
    const event = { name: 'event', locationId: 'home' } as const
    expect(bgmFor(event)).toEqual({ track: 'home', level: 1 })
    expect(bgmFor(event, 'story')).toEqual({ track: 'story', level: 1 })
    expect(bgmFor(event, 'none')).toEqual({ track: null, level: 1 })
  })

  it('学習画面は study を小さめに。設定・図鑑は開く前の画面と同じ', () => {
    const home = { name: 'location', locationId: 'home' } as const
    expect(bgmFor({ name: 'study', back: home })).toEqual({ track: 'study', level: STUDY_VOLUME })
    expect(bgmFor({ name: 'hangulLesson', lessonId: 'hangul_001', back: home, onboarding: false })).toEqual({ track: 'study', level: STUDY_VOLUME })
    expect(bgmFor({ name: 'settings', back: { name: 'study', back: home } })).toEqual({ track: 'study', level: STUDY_VOLUME })
    expect(bgmFor({ name: 'dictionary', back: home })).toEqual({ track: 'home', level: 1 })
  })

  it('アルバムから見るおはなしは、おはなしの曲（指定した曲をそのまま。none なら止める）', () => {
    const album = { name: 'album', back: { name: 'location', locationId: 'home' } } as const
    expect(bgmFor({ name: 'storyReplay', storyId: 'story_001', back: album }, 'story')).toEqual({ track: 'story', level: 1 })
    expect(bgmFor({ name: 'storyReplay', storyId: 'story_001', back: album }, 'none')).toEqual({ track: null, level: 1 })
  })

  describe('アルバムで見返すときも、初めて見たときと同じ曲（GAME_SPEC 3-2・10-4。2026-12-04）', () => {
    // 自宅のアルバムから開く。おはなしの曲の指定（story.bgm）は、おはなしを始めたときと同じく override に渡す
    const album = { name: 'album', back: { name: 'location', locationId: 'home' } } as const
    const replay = (storyId: string) => bgmFor({ name: 'storyReplay', storyId, back: album }, findStory(storyId)?.bgm ?? null)

    it('曲の指定がなければ、入っているイベントの場所の曲', () => {
      expect(replay('story_016')).toEqual({ track: 'park', level: 1 })
      expect(replay('story_014')).toEqual({ track: 'park', level: 1 })
      expect(replay('story_011')).toEqual({ track: 'convenience_store', level: 1 })
      // event_012 の場所が自宅
      expect(replay('story_010')).toEqual({ track: 'home', level: 1 })
    })

    it('曲の指定があれば、その曲', () => {
      expect(replay('story_008')).toEqual({ track: 'cafe', level: 1 })
      expect(replay('story_001')).toEqual({ track: 'story', level: 1 })
    })

    it('どのイベントにも入っていないおはなしは、開く前の画面の曲', () => {
      expect(bgmFor({ name: 'storyReplay', storyId: 'story_none', back: album })).toEqual({ track: 'home', level: 1 })
      const fromMap = { name: 'album', back: { name: 'main' } } as const
      expect(bgmFor({ name: 'storyReplay', storyId: 'story_none', back: fromMap })).toEqual({ track: 'map', level: 1 })
    })

    it('すべてのおはなしは、アルバムで見返したときと、イベントで初めて見たときの曲が同じ', () => {
      for (const event of content.events) {
        for (const step of event.steps) {
          if (step.type !== 'story') continue
          const override = findStory(step.id)?.bgm ?? null
          expect(replay(step.id), `${event.id} / ${step.id}`).toEqual(bgmFor({ name: 'event', locationId: event.location }, override))
        }
      }
    })
  })
})
