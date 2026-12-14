// 新しい版に切り替えて読み直してよい画面か（GAME_SPEC 10-6。src/pwa/register.ts・pwaState.ts）。
// 途中で読み直すと、やりかけのもの（会話・おはなし・レッスン・テスト・復習・注文など）が最初からになるので、終わるまで待つ。

import type { UpdatePoint } from '../pwa/pwaState'
import type { Scene } from './gameState'

export function updatePoint(scene: Scene): UpdatePoint {
  switch (scene.name) {
    case 'title':
      return 'title'
    // 一覧・自宅・部屋など：読み直しても、なくなるものはない
    case 'main':
    case 'location':
    case 'dictionary':
    case 'study':
    case 'hangul':
    case 'drills':
    case 'stamps':
    case 'achievements':
    case 'room':
    case 'ear':
    case 'conversations':
    case 'album':
    case 'saveError':
      return 'safe'
    // やりかけのもの。設定（書き出し・読み込みの途中かもしれない）も、閉じるまで待つ
    case 'settings':
    // 遊び方も、読んでいる途中で切り替わらないよう、閉じるまで待つ（下の画面がやりかけのこともある）
    case 'howto':
    case 'event':
    case 'hangulLesson':
    case 'listening':
    case 'review':
    case 'practice':
    case 'drill':
    case 'chapterTest':
    case 'earSet':
    case 'note':
    case 'conversationReplay':
    case 'storyReplay':
    case 'bookReplay':
    case 'order':
      return 'busy'
  }
}

/** 「新しい版に切り替えました」を出しておく画面か（タイトル画面と自宅） */
export function showsUpdatedNotice(scene: Scene): boolean {
  return scene.name === 'title' || (scene.name === 'location' && scene.locationId === 'home')
}
