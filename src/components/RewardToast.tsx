import { useEffect } from 'react'
import { useGame } from '../app/GameContext'
import { playSfx } from '../audio/sfx'
import { content, findLocation } from '../data'

const SHOW_MS = 2200
/** 新しい場所を知らせるときは、少し長く見せる */
const SHOW_UNLOCK_MS = 4000

/**
 * 「経験値 +n」「コイン +n」「レベル」「実績」「図鑑に n 語」「今日のスタンプ」を少しの間だけ浮かべて見せ、効果音を鳴らす。
 * 項目が多くて1行に収まらないときは折り返して並べる。語の途中で折れないように、項目を意味の切れ目で .nowrap のかたまりに分ける（BUG-012）
 */
export function RewardToast() {
  const { state, dispatch } = useGame()
  const reward = state.reward
  /** 部屋に置いてある家具（もらった家具が、置き場所がふさがっていて持ち物に入ったかを見分ける） */
  const placed = new Set(Object.values(state.save?.home.placement ?? {}))

  useEffect(() => {
    if (reward === null) return
    if (reward.levelUp !== undefined) playSfx('fanfare')
    else if (reward.xp > 0 || (reward.coins ?? 0) > 0) playSfx('xp')
    const long =
      (reward.unlocked?.length ?? 0) > 0 ||
      reward.levelUp !== undefined ||
      (reward.achievements?.length ?? 0) > 0 ||
      (reward.milestones?.length ?? 0) > 0 ||
      (reward.furniture?.length ?? 0) > 0
    const timer = window.setTimeout(() => dispatch({ type: 'dismissReward' }), long ? SHOW_UNLOCK_MS : SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [reward, dispatch])

  return (
    <div className="toast-area" aria-live="polite">
      {reward !== null && (
        <div className="toast" key={reward.seq}>
          {reward.xp > 0 && (
            <span className="toast__xp nowrap">
              <span className="toast__plus">+{reward.xp}</span> 経験値
            </span>
          )}
          {(reward.coins ?? 0) > 0 && (
            <span className="toast__xp toast__coins nowrap">
              <span className="toast__plus">+{reward.coins}</span> コイン
            </span>
          )}
          {reward.levelUp !== undefined && (
            <span className="toast__words toast__level">
              <span className="nowrap">レベル{reward.levelUp}に</span>
              <span className="nowrap">なりました！</span>
            </span>
          )}
          {(reward.achievements ?? []).map((id) => (
            <span key={id} className="toast__words toast__achievement">
              <span className="nowrap">🏆 実績</span>
              <span className="nowrap">「{content.achievements.find((a) => a.id === id)?.titleJa ?? id}」</span>
            </span>
          ))}
          {(reward.milestones ?? []).map((days) => (
            <span key={days} className="toast__words">
              <span className="nowrap">★ スタンプ{days}個の</span>
              <span className="nowrap">節目</span>
            </span>
          ))}
          {(reward.furniture ?? []).map((id) => (
            <span key={id} className="toast__words toast__furniture">
              <span className="nowrap">🎁 家具「{content.furniture.find((f) => f.id === id)?.nameJa ?? id}」</span>
              <span className="nowrap">をもらいました</span>
              {/* 置き場所がふさがっていて部屋に置けなかったとき：置き方を知らせる（Phase 9 の前の見直しの Q7 C） */}
              {!placed.has(id) && (
                <>
                  <span className="nowrap">。持ち物に入りました。</span>
                  <span className="nowrap">「部屋を飾る」で置けます</span>
                </>
              )}
            </span>
          ))}
          {(reward.catalog?.length ?? 0) > 0 && (
            <span className="toast__words toast__catalog">
              <span className="nowrap">カタログに</span>
              <span className="nowrap">新しい家具が {reward.catalog?.length} 点</span>
            </span>
          )}
          {reward.newWords > 0 && <span className="toast__words nowrap">図鑑に {reward.newWords} 語</span>}
          {reward.stamp === true && <span className="toast__words nowrap">★ 今日のスタンプ</span>}
          {(reward.unlocked ?? []).map((id) => (
            <span key={id} className="toast__words toast__unlock">
              <span className="nowrap">🗺 {findLocation(id)?.nameJa ?? id}に</span>
              <span className="nowrap">行けるようになりました</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
