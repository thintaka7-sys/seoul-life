import { furnitureImage } from '../data'
import type { Furniture } from '../data/types'
import { assetUrl } from './scene/assetUrl'
import { placeholderArt } from './scene/furnitureArt'

/**
 * 家具の小さな絵（カタログ・持ち物。docs/PHASE4_HOME_PLAN.md 2-6）。家具だけの絵（fur_〜）を元の色のまま、正方形の枠に収める。
 * 名前がすぐ横にあるので、読み上げでは読ませない。絵がなければ仮の絵（絵文字）。
 * 小さな絵は軽い（1枚 2〜31KB、全部で約370KB）ので、後から読む指定（loading="lazy"）はしない。初めて開いた直後に白い四角が残ることがあった
 */
export function FurnitureThumb({ item, size }: { item: Furniture; size: 'small' | 'large' }) {
  const image = furnitureImage(item.image)
  return (
    <span className={`furniture-thumb furniture-thumb--${size}`} aria-hidden="true" data-thumb={item.id}>
      {image === undefined ? (
        <span className="furniture-thumb__placeholder">{placeholderArt(item.id)}</span>
      ) : (
        <img className="furniture-thumb__img" src={assetUrl(image.src)} width={image.width} height={image.height} alt="" decoding="async" />
      )}
    </span>
  )
}
