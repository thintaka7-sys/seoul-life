// HUD の「目標」（GAME_SPEC 3-1 B。好きな順のイベントは v2.20）。画面なしでテストできるように、表示する中身だけを決める。

import type { Chapter, GameEvent } from '../../data/types'
import type { SaveData } from '../../storage/saveData'
import { allEventsCompleted, availableEvents } from './events'

type Progress = SaveData['progress']

/**
 * すべてのイベントを終えたときの目標の言葉（Phase 8 の Q5）：ゲームに入っているいちばん後ろの章（イベントのある章）の allDoneJa。
 * 言葉は章の一覧（src/data/chapters/）に置く。ない場合は undefined（教材の検査で知らせる）
 */
export function allDoneText(chapters: readonly Chapter[], events: readonly GameEvent[]): string | undefined {
  if (events.length === 0) return undefined
  const last = Math.max(...events.map((e) => e.chapter))
  return chapters.find((c) => c.chapter === last)?.allDoneJa
}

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

/**
 * HUD に出す目標。イベントがなく、すべて終えてもいないとき（前提が欠けたときなど）は null。
 * doneText はすべて終えたときの言葉（allDoneText）。ないときは、すべて終えても null
 */
export function hudObjective(
  events: readonly GameEvent[],
  progress: Progress,
  placeName: (locationId: string) => string | undefined,
  doneText: string | undefined,
): Objective | null {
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
  return doneText !== undefined && allEventsCompleted(events, progress) ? { kind: 'done', text: doneText } : null
}
