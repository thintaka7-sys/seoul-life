import { useEffect, useRef, useState } from 'react'
import type { ImageAsset, MapAsset } from '../../data/types'
import type { PlacedFurniture } from '../../game/home/home'
import { assetUrl } from './assetUrl'
import { RoomScene } from './RoomScene'

/**
 * 画面の後ろに敷く背景。画面全体にぼかした絵を敷き、その上の内容の幅の部分にくっきりした絵を重ねる
 * （スマホでは内容の幅＝画面の幅なので、くっきりした絵だけが見える）。
 * 自宅の部屋の絵なら（room がある）、切り取らずに部屋全体を見せ、置いた家具を重ねる。
 * マップの絵で小さい絵（small）があれば（タイトル画面）、まず小さい絵を出し、元の絵が読めたら上にふわっと重ねる。
 * ぼかした部分は小さい絵のまま（Phase 6 区切り3。遅い回線でも背景が早く出るように）。
 * 画像がなければ何も出さない（ふだんの背景色のまま）。
 */
export function Backdrop({ image, room }: { image: ImageAsset | MapAsset | undefined; room?: readonly PlacedFurniture[] | undefined }) {
  if (image === undefined) return null
  const src = assetUrl(image.src)
  const small = 'small' in image && image.small !== undefined && room === undefined ? assetUrl(image.small.src) : null
  return (
    <div className="backdrop" aria-hidden="true">
      <img className="backdrop__blur" src={small ?? src} alt="" decoding="async" />
      {room !== undefined ? (
        <div key={src} className="backdrop__room">
          <RoomScene image={image} placed={room} imageClassName="backdrop__sharp" />
        </div>
      ) : small === null ? (
        <img key={src} className="backdrop__sharp" src={src} alt="" decoding="async" />
      ) : (
        <ProgressiveSharp key={src} src={src} small={small} />
      )}
    </div>
  )
}

/** 小さい絵の上に、元の絵を読み終えたら重ねる（元の絵を先に置くのは、e2e などが最初の .backdrop__sharp を元の絵として読むため） */
function ProgressiveSharp({ src, small }: { src: string; small: string }) {
  const [ready, setReady] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  // 端末に保存してあって、onLoad より先に読み終えていた場合
  useEffect(() => {
    const img = ref.current
    if (img !== null && img.complete && img.naturalWidth > 0) setReady(true)
  }, [])
  return (
    <>
      <img ref={ref} className={`backdrop__sharp backdrop__sharp--full${ready ? ' backdrop__sharp--ready' : ''}`} src={src} alt="" decoding="async" onLoad={() => setReady(true)} />
      <img className="backdrop__sharp backdrop__sharp--small" src={small} alt="" decoding="async" />
    </>
  )
}
