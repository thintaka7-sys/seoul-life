// 場面ごとに流す BGM（GAME_SPEC 10-4）。画面なしでテストできる純粋な関数にする。

import { STUDY_VOLUME } from '../audio/bgmTiming'
import { findLocation, storyLocation } from '../data'
import type { BgmId } from '../data/types'
import type { Scene } from './gameState'

export interface BgmChoice {
  track: BgmId | null
  /** 曲の大きさ（0〜1） */
  level: number
}

const STUDY: BgmChoice = { track: 'study', level: STUDY_VOLUME }

function locationTrack(locationId: string): BgmId {
  return findLocation(locationId)?.bgm ?? 'map'
}

/**
 * アルバムで見返すおはなし（曲の指定なし）。初めて見たときと同じく、入っているイベントの場所の曲にする。
 * どのイベントにも入っていなければ、開く前の画面の曲（GAME_SPEC 3-2・10-4）
 */
function replayWithoutOverride(storyId: string, back: Scene): BgmChoice {
  const locationId = storyLocation(storyId)
  return locationId === undefined ? bgmFor(back) : { track: locationTrack(locationId), level: 1 }
}

/**
 * 場面の曲。override はおはなしで指定した曲（null なら場所の曲のまま、none なら止める）。
 * - タイトル：title、マップ：map、施設・イベント：施設の曲（なければ map）
 * - 学習画面のなかま：study（小さめ）
 * - 設定・図鑑・スタンプ・アルバム：開く前の画面と同じ
 * - アルバムで見返すおはなし：おはなしの曲。なければ入っているイベントの場所の曲。どのイベントにも入っていなければ開く前の画面と同じ
 */
export function bgmFor(scene: Scene, override: BgmId | 'none' | null = null): BgmChoice {
  switch (scene.name) {
    case 'title':
      return { track: 'title', level: 1 }
    case 'main':
      return { track: 'map', level: 1 }
    case 'location':
      return { track: locationTrack(scene.locationId), level: 1 }
    case 'event':
      if (override === 'none') return { track: null, level: 1 }
      return { track: override ?? locationTrack(scene.locationId), level: 1 }
    case 'conversationReplay':
    case 'order':
      return { track: locationTrack(scene.locationId), level: 1 }
    case 'bookReplay':
      // 絵本を読む画面（イベントの book の段階では、StoryStep と同じく override で book にする）
      return { track: 'book', level: 1 }
    case 'storyReplay':
      if (override === 'none') return { track: null, level: 1 }
      if (override !== null) return { track: override, level: 1 }
      return replayWithoutOverride(scene.storyId, scene.back)
    case 'settings':
    case 'howto':
    case 'dictionary':
    case 'stamps':
    case 'achievements':
    case 'room':
    case 'album':
      return bgmFor(scene.back, override)
    case 'study':
    case 'hangul':
    case 'hangulLesson':
    case 'listening':
    case 'review':
    case 'practice':
    case 'drills':
    case 'drill':
    case 'chapterTest':
    case 'conversations':
    case 'ear':
    case 'earSet':
    case 'note':
      return STUDY
    case 'saveError':
      return { track: null, level: 1 }
  }
}
