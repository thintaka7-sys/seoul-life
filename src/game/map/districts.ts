// 地区ごとのマップ（GAME_SPEC 6-1。第7章で繁華街の地区を開く）。
// 地区は、そこにある施設が1つでも開いたらマップの切り替えに出る。マップを開いたときは、目標の施設がある地区を先に出す（区切り4の計画 Q3。好きな順のイベントは区切り7）。

import type { District, Location } from '../../data/types'

/** マップの切り替えに出す地区（そこにある施設が1つでも開いている地区。並びは地区のデータの順） */
export function openDistricts(districts: readonly District[], locations: readonly Location[], unlocked: ReadonlySet<string>): District[] {
  return districts.filter((d) => locations.some((l) => l.district === d.id && unlocked.has(l.id)))
}

/** 施設がある地区のID（施設がなければ undefined） */
export function districtOf(locations: readonly Location[], locationId: string | null | undefined): string | undefined {
  return locationId === null || locationId === undefined ? undefined : locations.find((l) => l.id === locationId)?.district
}

/**
 * マップを開いたときに出す地区。目標の施設（始められるイベントの施設。好きな順のときは複数）から決める（GAME_SPEC v2.20）。
 * 最後にいた施設の地区に目標があればそこ → 最初の目標（ファイルで先のイベント）の地区 → 最後にいた施設の地区 → 出ている最初の地区、の順に、出ている地区から選ぶ
 */
export function initialDistrict(open: readonly District[], locations: readonly Location[], targetLocationIds: readonly string[], currentLocationId: string | null): string | undefined {
  const isOpen = (id: string | undefined) => id !== undefined && open.some((d) => d.id === id)
  const targets = targetDistricts(locations, targetLocationIds)
  const current = districtOf(locations, currentLocationId)
  if (isOpen(current) && current !== undefined && targets.has(current)) return current
  const first = [...targets].find(isOpen)
  if (first !== undefined) return first
  if (isOpen(current)) return current
  return open[0]?.id
}

/** 目標の施設がある地区（ファイルの順の目標から、重なりなし） */
export function targetDistricts(locations: readonly Location[], targetLocationIds: readonly string[]): Set<string> {
  return new Set(targetLocationIds.flatMap((id) => districtOf(locations, id) ?? []))
}
