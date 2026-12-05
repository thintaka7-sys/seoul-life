import { useState } from 'react'
import { useGame, nowIso } from '../app/GameContext'
import { Button } from '../components/Button'
import { Hud } from '../components/Hud'
import { TownMap } from '../components/scene/TownMap'
import { ScreenLayout } from '../components/ScreenLayout'
import { assets, content } from '../data'
import type { Location } from '../data/types'
import { nextEvent, unlockedLocations } from '../game/events/events'
import { districtOf, initialDistrict, openDistricts } from '../game/map/districts'

type MappedLocation = Location & { mapArea: NonNullable<Location['mapArea']> }

export function MainPage() {
  const { state, dispatch } = useGame()
  const progress = state.save?.progress
  const target = progress === undefined ? undefined : nextEvent(content.events, progress)?.location
  // 最初から行ける施設と、終えたイベントで開いた施設（GAME_SPEC 6-1・計画 Q13）
  const unlocked = unlockedLocations(content.events, content.balance.initialLocations, progress?.completedEvents ?? [])
  // 地区（GAME_SPEC 6-1）：施設が開いた地区だけ切り替えに出す。開いたときは目標の地区を出し、手で切り替えたらそのまま（区切り4の計画 Q3）
  const districts = openDistricts(content.districts, content.locations, unlocked)
  const [shownId, setShownId] = useState(() => initialDistrict(districts, content.locations, target, progress?.currentLocationId ?? null))
  const shown = districts.find((d) => d.id === shownId) ?? districts[0]
  const targetDistrict = districtOf(content.locations, target)
  const go = (locationId: string) => dispatch({ type: 'goToLocation', locationId, now: nowIso() })

  const here = content.locations.filter((l) => shown === undefined || l.district === shown.id)
  const image = shown === undefined ? undefined : assets.maps[shown.map]
  const mapped = here.filter((l): l is MappedLocation => l.mapArea !== undefined)
  const exits = (shown?.exits ?? []).filter((e) => districts.some((d) => d.id === e.to)).map((e) => ({ nameJa: e.nameJa, mapArea: e.mapArea, onSelect: () => setShownId(e.to) }))
  // マップの絵に載せていない施設は、下のボタンの一覧で選ぶ（マップの絵がなければ、すべてボタンの一覧）
  const listed = image === undefined ? here : here.filter((l) => l.mapArea === undefined)

  return (
    <ScreenLayout
      title="街のマップ"
      footer={
        <>
          <Button onClick={() => dispatch({ type: 'openSettings' })}>設定</Button>
          <Button onClick={() => dispatch({ type: 'backToTitle' })}>タイトルへ</Button>
        </>
      }
    >
      <Hud />
      {districts.length > 1 && (
        <div className="district-tabs" role="group" aria-label="地区" style={{ gridTemplateColumns: `repeat(${districts.length}, minmax(0, 1fr))` }}>
          {districts.map((d) => {
            const marked = d.id === targetDistrict && d.id !== shown?.id
            return (
              <button key={d.id} type="button" className="district-tab" aria-pressed={d.id === shown?.id} onClick={() => setShownId(d.id)}>
                {d.nameJa}
                {marked && (
                  <span className="district-tab__badge">
                    <span aria-hidden="true">● </span>目標
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
      <p className="panel-text">行きたい場所を選んでください。</p>
      {image !== undefined && <TownMap key={shown?.id} image={image} locations={mapped} isOpen={(id) => unlocked.has(id)} targetId={target} onSelect={go} exits={exits} />}
      {listed.length > 0 && (
        <ul className="tile-grid">
          {listed.map((loc) => {
            const open = unlocked.has(loc.id)
            return (
              <li key={loc.id}>
                <Button className={`tile${loc.id === target ? ' tile--target' : ''}`} disabled={!open} onClick={() => go(loc.id)}>
                  <span className="tile__name">{loc.nameJa}</span>
                  {!open && <span className="tile__note">🔒 まだ行けません</span>}
                  {open && loc.id === target && <span className="tile__note">目標</span>}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </ScreenLayout>
  )
}
