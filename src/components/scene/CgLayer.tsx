import { useEffect, useState } from 'react'
import type { ImageAsset } from '../../data/types'
import { assetUrl } from './assetUrl'

/** 消えるときのフェードの長さ（ミリ秒）。CSS の .cg-layer--leaving と合わせる */
export const CG_FADE_OUT_MS = 400

/**
 * おはなしの一枚絵（GAME_SPEC 3-2、docs/ART_GUIDE.md 4-9）。背景と同じく画面の後ろに敷き、背景の上に重ねる。
 * 絵は背景と同じ縦長（縦16：横9）。画面が横に広いときは、絵の全体（縦いっぱい）を中央に出し、外側にぼかした同じ絵を敷く。
 * 出るとき・消えるときは短いフェード。消えるときは、フェードが終わるまで前の絵を残す。
 */
export function CgLayer({ image }: { image: ImageAsset | undefined }) {
  const src = image === undefined ? null : assetUrl(image.src)
  // 最後に出した絵（消えるときのフェードの間も出す）と、フェードが終わって消したか
  const [last, setLast] = useState(src)
  const [gone, setGone] = useState(src === null)
  if (src !== null && (src !== last || gone)) {
    setLast(src)
    setGone(false)
  }

  useEffect(() => {
    if (src !== null) return
    const id = window.setTimeout(() => setGone(true), CG_FADE_OUT_MS)
    return () => window.clearTimeout(id)
  }, [src])

  const shown = src ?? (gone ? null : last)
  if (shown === null) return null
  const leaving = src === null
  return (
    <div key={shown} className={`cg-layer${leaving ? ' cg-layer--leaving' : ''}`} data-cg={leaving ? undefined : shown} aria-hidden="true">
      <img className="cg-layer__blur" src={shown} alt="" decoding="async" />
      <img className="cg-layer__image" src={shown} alt="" decoding="async" />
    </div>
  )
}
