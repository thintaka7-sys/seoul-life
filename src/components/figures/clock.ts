// 時計の図（figures の clock）の形の計算。描くのは Figure.tsx の ClockFigure（SVG）

/** 文字盤の大きさ（SVG の viewBox は 0 0 SIZE SIZE） */
export const CLOCK_SIZE = 200
const C = CLOCK_SIZE / 2

export const CLOCK_RADIUS = {
  face: 94,
  /** 文字盤の数字の中心 */
  numbers: 70,
  /** 目盛りの外側（内側は、時の目盛りが 10、分の目盛りが 5 内側） */
  ticks: 88,
  hourHand: 46,
  minuteHand: 72,
} as const

/** 12時の向きから時計回りの角度（度） */
export function hourHandAngle(hour: number, minute: number): number {
  return ((hour % 12) + minute / 60) * 30
}

export function minuteHandAngle(minute: number): number {
  return minute * 6
}

/** 中心から、角度（度。12時の向きから時計回り）と長さで決まる点 */
export function pointAt(angle: number, length: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180
  return { x: round(C + length * Math.sin(rad)), y: round(C - length * Math.cos(rad)) }
}

/** 文字盤の 1〜12 の数字の位置 */
export function clockNumbers(): { n: number; x: number; y: number }[] {
  return Array.from({ length: 12 }, (_, i) => ({ n: i + 1, ...pointAt((i + 1) * 30, CLOCK_RADIUS.numbers) }))
}

/** 目盛り（60本。5分ごとは長く太い） */
export function clockTicks(): { x1: number; y1: number; x2: number; y2: number; hour: boolean }[] {
  return Array.from({ length: 60 }, (_, i) => {
    const hour = i % 5 === 0
    const outer = pointAt(i * 6, CLOCK_RADIUS.ticks)
    const inner = pointAt(i * 6, CLOCK_RADIUS.ticks - (hour ? 10 : 5))
    return { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y, hour }
  })
}

/** 読み上げソフト向けの説明（例：2時30分の時計） */
export function clockLabel(hour: number, minute: number): string {
  return `${hour}時${minute === 0 ? '' : `${minute}分`}の時計`
}

function round(v: number): number {
  return Math.round(v * 100) / 100
}
