// HUD の「目標」（GAME_SPEC 3-1 B。好きな順のイベントは v2.20）。画面なしでテストできるように、表示する中身だけを決める。

import type { GameEvent } from '../../data/types'
import type { SaveData } from '../../storage/saveData'
import { allEventsCompleted, availableEvents } from './events'

type Progress = SaveData['progress']

/** すべてのイベントを終えたときの目標の言葉 */
export const ALL_DONE_TEXT = 'ソウルでの1か月をクリアしました！続きの章は準備中です。好きな場所で遊び直せます'

export type Objective =
  /** 始められるイベントが1つ（途中のイベントを含む）：そのイベントの目標と場所 */
  | { kind: 'event'; event: GameEvent; placeJa: string | undefined }
  /**
   * 始められるイベントが2つ以上：「好きな順に：カフェ・コンビニ（残り2）」。
   * 画面では rest（「（残り2）」）を行の途中で折らないため、lead と rest にも分けて持つ（text = lead + rest）
   */
  | { kind: 'anyOrder'; text: string; lead: string; rest: string }
  /** すべて終えた */
  | { kind: 'done'; text: string }

/** HUD に出す目標。イベントがなく、すべて終えてもいないとき（前提が欠けたときなど）は null */
export function hudObjective(events: readonly GameEvent[], progress: Progress, placeName: (locationId: string) => string | undefined): Objective | null {
  const available = availableEvents(events, progress)
  const [first] = available
  if (available.length >= 2) {
    // 場所の並びはイベントのファイルの順（区切り7 の Q2 の A）
    const places = [...new Set(available.map((e) => placeName(e.location) ?? e.location))]
    const lead = `好きな順に：${places.join('・')}`
    const rest = `（残り${available.length}）`
    return { kind: 'anyOrder', text: lead + rest, lead, rest }
  }
  if (first !== undefined) return { kind: 'event', event: first, placeJa: placeName(first.location) }
  return allEventsCompleted(events, progress) ? { kind: 'done', text: ALL_DONE_TEXT } : null
}
