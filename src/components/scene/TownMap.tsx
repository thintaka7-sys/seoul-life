import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import type { ImageAsset, Location, MapArea } from '../../data/types'
import { assetUrl } from './assetUrl'
import { keepLabelsInside } from './mapLabels'

/** 地区のマップの出口（押すと、ほかの地区のマップに切り替える） */
export interface MapExit {
  nameJa: string
  mapArea: MapArea
  onSelect: () => void
}

interface TownMapProps {
  image: ImageAsset
  /** マップの上に置く施設（mapArea のあるもの） */
  locations: readonly (Location & { mapArea: NonNullable<Location['mapArea']> })[]
  isOpen: (locationId: string) => boolean
  /** 目標の施設（印を付ける。好きな順のイベントでは複数） */
  targetIds: ReadonlySet<string>
  onSelect: (locationId: string) => void
  /** ほかの地区のマップへの出口（地下鉄の駅の出口など） */
  exits?: readonly MapExit[]
}

const areaStyle = (area: MapArea): CSSProperties => ({ left: `${area.x}%`, top: `${area.y}%`, width: `${area.w}%`, height: `${area.h}%` })

/** 地区のマップの絵と、施設を押せる印 */
export function TownMap({ image, locations, isOpen, targetIds, onSelect, exits = [] }: TownMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  // 札の中身（開いたか・目標か）や画面の幅が変わったら、はみ出しを直し直す
  const labelsKey = locations.map((l) => `${l.id}:${isOpen(l.id) ? 1 : 0}:${targetIds.has(l.id) ? 1 : 0}`).join(',') + '|' + exits.map((e) => e.nameJa).join(',')
  useLayoutEffect(() => {
    const map = mapRef.current
    if (map === null) return
    keepLabelsInside(map)
    // 字の形（フォント）が読み込まれると札の幅が変わるので、そのあとにも直す
    let alive = true
    void document.fonts?.ready.then(() => {
      if (alive) keepLabelsInside(map)
    })
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        alive = false
      }
    }
    const observer = new ResizeObserver(() => keepLabelsInside(map))
    observer.observe(map)
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [labelsKey])

  return (
    <div ref={mapRef} className="town-map" style={{ aspectRatio: `${image.width} / ${image.height}` }}>
      <img className="town-map__img" src={assetUrl(image.src)} width={image.width} height={image.height} alt="" decoding="async" />
      {locations.map((loc) => {
        const open = isOpen(loc.id)
        const target = targetIds.has(loc.id)
        return (
          <button
            key={loc.id}
            type="button"
            className={`town-map__spot${open ? '' : ' town-map__spot--locked'}${target ? ' town-map__spot--target' : ''}`}
            style={areaStyle(loc.mapArea)}
            disabled={!open}
            onClick={() => onSelect(loc.id)}
          >
            <span className="town-map__label">
              {!open && <span aria-hidden="true">🔒 </span>}
              {loc.nameJa}
              {!open && <span className="visually-hidden">（まだ行けません）</span>}
              {open && target && <span className="town-map__badge">目標</span>}
            </span>
          </button>
        )
      })}
      {exits.map((exit) => (
        <button key={exit.nameJa} type="button" className="town-map__spot town-map__spot--exit" style={areaStyle(exit.mapArea)} onClick={exit.onSelect}>
          <span className="town-map__label">
            <span aria-hidden="true">🚇 </span>
            {exit.nameJa}
          </span>
        </button>
      ))}
    </div>
  )
}
