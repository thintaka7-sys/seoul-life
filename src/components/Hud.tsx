import { useEffect } from 'react'
import { useGame } from '../app/GameContext'
import { content, findLocation } from '../data'
import { allDoneText, hudObjective } from '../game/events/objective'
import { levelProgress } from '../game/progression/level'
import { useCountUp } from './useCountUp'

/** 最後に見せた経験値（イベントの間は HUD を出さないので、戻ったときにここから増やして見せる） */
let lastShownXp: number | null = null

/** レベル・経験値（次のレベルまで）・コインと、いまの目標を表示する（GAME_SPEC 3-1 B） */
export function Hud() {
  const { state } = useGame()
  const save = state.save
  const value = save?.stats.xp ?? 0
  const xp = useCountUp(value, state.settings.effects === 'normal', lastShownXp !== null && lastShownXp <= value ? lastShownXp : value)
  useEffect(() => {
    lastShownXp = value
  }, [value])
  if (save === null) return null
  const objective = hudObjective(content.events, save.progress, (id) => findLocation(id)?.nameJa, allDoneText(content.chapters, content.events))
  const level = levelProgress(value, content.balance.levels)

  return (
    <div className="hud">
      <p className="hud__xp">
        <span className="hud__level">Lv.{level.level}</span>
        <span>
          経験値 <strong className="hud__xp-value">{xp}</strong>
          <span className="hud__next"> / {level.nextAt}</span>
        </span>
        <span className="hud__coins">
          コイン <strong className="hud__coins-value">{save.stats.coins}</strong>
        </span>
      </p>
      <div className="hud__bar" role="progressbar" aria-label="次のレベルまで" aria-valuemin={0} aria-valuemax={level.needed} aria-valuenow={level.current}>
        <span className="hud__bar-fill" style={{ width: `${Math.round((level.current / level.needed) * 100)}%` }} />
      </div>
      {objective?.kind === 'event' ? (
        <p className="hud__objective">
          <span className="hud__label">目標</span>
          {objective.event.objectiveJa}
          {objective.placeJa !== undefined && <span className="hud__place">（{objective.placeJa}）</span>}
        </p>
      ) : objective?.kind === 'anyOrder' ? (
        <p className="hud__objective">
          <span className="hud__label">目標</span>
          {objective.lead}
          {/* 「（残り4）」が「（残／り4）」と折れないように、まとめて折り返す（区切り7 のあとの直し） */}
          <span className="nowrap">{objective.rest}</span>
        </p>
      ) : objective !== null ? (
        <p className="hud__objective">
          <span className="hud__label">目標</span>
          {objective.text}
        </p>
      ) : null}
    </div>
  )
}
