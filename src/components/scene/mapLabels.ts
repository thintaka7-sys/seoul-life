/** 札の左右のすき間（マップの端から） */
const LABEL_MARGIN = 4

/**
 * 札がマップの絵の外にはみ出すときは、内側へ横にずらす（Phase 9 区切り1。WebKit の e2e で見つけた）。
 * 札は押せる範囲のまん中に出るので、マップの端に近い施設（繁華街の薬局など）では、幅375 で「目標」の印を付けると右の端で切れ、
 * 幅320 では名前の長い札（地下鉄の駅の出口など）が左右で切れていた。押せる範囲はそのまま。
 */
export function keepLabelsInside(map: HTMLElement) {
  const box = map.getBoundingClientRect()
  for (const label of map.querySelectorAll<HTMLElement>('.town-map__label')) {
    label.style.translate = ''
    const r = label.getBoundingClientRect()
    if (r.width === 0) continue
    const left = box.left + LABEL_MARGIN - r.left
    const right = box.right - LABEL_MARGIN - r.right
    const dx = left > 0 ? left : right < 0 ? Math.max(right, left) : 0
    if (dx !== 0) label.style.translate = `${Math.round(dx)}px 0`
  }
}
