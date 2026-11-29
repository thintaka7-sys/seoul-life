// assets.config.json（どの画像を何として使うか）の形と検証。

import { EXPRESSIONS, type Expression } from '../../src/data/types.ts'
import type { Box, FurnitureTone } from './imageOps.ts'
import { DEFAULT_ROOM_CUT, type RoomCutParams } from './roomCut.ts'

export interface CharacterSheetConfig {
  /** キャラクターID（src/data/characters） */
  id: string
  /** 表情を横に並べた画像のファイル名 */
  sheet: string
  /** 左から順の表情 */
  expressions: Expression[]
  /** 緑みを取らずに残す範囲（元の画像の画素の位置）。かんざしの葉など、わざと緑で描いた部分 */
  keepGreen: Box[]
}

export interface AssetConfig {
  inputDir: string
  outputDir: string
  manifest: string
  webpQuality: number
  /** 立ち絵の高さ（px） */
  characterHeight: number
  /** 背景の幅（px） */
  backgroundWidth: number
  /** マップの幅（px） */
  mapWidth: number
  characters: CharacterSheetConfig[]
  /** id は施設ID か場面の背景のID。fallbackId：元の画像がまだないときに、代わりに使う背景（仮の絵） */
  backgrounds: { id: string; file: string; fallbackId?: string }[]
  map: { file: string } | null
  /** おはなしの一枚絵（id は一枚絵のキー。元の画像は cg_キー） */
  cg: { id: string; file: string }[]
  /** 枠線で囲んだマスを並べた画像（メニューの品物・説明の図）。左上から行ごとの順に keys のキーで切り出す */
  cellSheets: CellSheetConfig[]
  /** メニューの品物の絵の大きさ（正方形の1辺、px） */
  menuSize: number
  /** 説明の図の絵の幅（px） */
  figureWidth: number
  /** 家具のデータのフォルダ（家具の image のキーを読み、元の画像 fur_キー を探す） */
  furnitureData: string
  /** 家具の絵の長い辺の最大（px） */
  furnitureSize: number
  /**
   * 家具の色を部屋の絵に寄せる（線を薄く・鮮やかさを下げる）。keepColor の家具（絵のキー）は、色を落ち着かせる量を keepColorAmount 倍にする
   * （チェック柄のラグ・チョガクポ・パンダジなど、色が持ち味の物）
   */
  furnitureTone: FurnitureTone & { keepColor: string[]; keepColorAmount: number }
  /** 部屋に描き込んだ家具（room_キー）の切り出し（docs/PHASE4_HOME_PLAN.md 2-6） */
  roomCut: RoomCutConfig
}

/** 部屋の絵に対する範囲（%）：[左, 上, 右, 下] */
export type PctRect = [number, number, number, number]

export interface RoomCutSlotConfig {
  /** 目安（docs/ART_GUIDE.md 4-5-2 の表。Gemini に伝える範囲）。家具がはみ出したら知らせる */
  guide: PctRect
  /** 限界：家具がここからはみ出したら取り込まない（ほかの場所の家具と重ならないための範囲） */
  limit: PctRect
  /** 変わった所を探す範囲（影・光が落ちる所まで広め）。変わった所がこの端まで続いていたら取り込まない */
  search: PctRect
  /** いちばん下に敷く物（ラグ）。ほかの場所の限界と重なってよい */
  bottom: boolean
  /** 限界が重なってよい場所（この場所の家具が、いつもその奥にある。例：壁の物と、窓のそばの背の高い家具） */
  overlaps: string[]
}

export interface RoomCutConfig {
  /** 元の部屋の絵（家具のない部屋） */
  base: string
  /** 場所のID（balance.json の room.slots）ごとの範囲 */
  slots: Record<string, RoomCutSlotConfig>
  /** 切り出しの値 */
  params: RoomCutParams
  /** 家具（絵のキー）ごとに変える値 */
  items: Record<string, Partial<RoomCutParams>>
}

export interface CellSheetConfig {
  kind: 'menu' | 'figure'
  file: string
  rows: number
  cols: number
  keys: string[]
  /** 枠線から内側へ、切り落とす幅（元の画像の画素） */
  inset: number
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(o: Record<string, unknown>, key: string, where: string): string {
  const v = o[key]
  if (typeof v !== 'string' || v === '') throw new Error(`${where}.${key} は空でない文字列にしてください`)
  return v
}

function posInt(o: Record<string, unknown>, key: string): number {
  const v = o[key]
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw new Error(`${key} は正の整数にしてください`)
  return v
}

function unit(o: Record<string, unknown>, key: string, where: string): number {
  const v = o[key]
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) throw new Error(`${where}.${key} は 0〜1 の数にしてください`)
  return v
}

function parseTone(raw: unknown): AssetConfig['furnitureTone'] {
  const where = 'furnitureTone'
  if (!isObj(raw)) throw new Error(`${where} はオブジェクトにしてください`)
  const lift = raw['lift']
  if (!isObj(lift)) throw new Error(`${where}.lift はオブジェクト（r・g・b）にしてください`)
  const channel = (c: string) => {
    const v = lift[c]
    if (!Array.isArray(v) || v.length < 2 || !v.every((x) => typeof x === 'number' && x >= 0 && x <= 1)) throw new Error(`${where}.lift.${c} は 0〜1 の数の配列（2個以上）にしてください`)
    return v as number[]
  }
  const keepColor = raw['keepColor']
  if (!Array.isArray(keepColor) || !keepColor.every((k) => typeof k === 'string')) throw new Error(`${where}.keepColor は絵のキーの配列にしてください`)
  const contrast = raw['contrast']
  if (typeof contrast !== 'number' || !(contrast > 0) || contrast > 2) throw new Error(`${where}.contrast は 0より大きく2以下の数にしてください`)
  return {
    lift: { r: channel('r'), g: channel('g'), b: channel('b') },
    saturate: unit(raw, 'saturate', where),
    sepia: unit(raw, 'sepia', where),
    contrast,
    keepColor,
    keepColorAmount: unit(raw, 'keepColorAmount', where),
  }
}

function pctRect(v: unknown, where: string): PctRect {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100)) throw new Error(`${where} は 0〜100 の数4つ [左, 上, 右, 下] にしてください`)
  const [x0, y0, x1, y1] = v as PctRect
  if (!(x0 < x1 && y0 < y1)) throw new Error(`${where} は 左 < 右、上 < 下 にしてください`)
  return [x0, y0, x1, y1]
}

const inside = (a: PctRect, b: PctRect) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3]
/** 2つの範囲が重なるか（辺が接するだけなら重ならない） */
export const pctOverlap = (a: PctRect, b: PctRect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

function parseCutParams(raw: unknown, where: string, base: RoomCutParams | null): Partial<RoomCutParams> {
  if (!isObj(raw)) throw new Error(`${where} はオブジェクトにしてください`)
  const out: Partial<RoomCutParams> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (!(k in DEFAULT_ROOM_CUT)) throw new Error(`${where}.${k} は切り出しの値ではありません（${Object.keys(DEFAULT_ROOM_CUT).join(', ')}）`)
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`${where}.${k} は0以上の数にしてください`)
    out[k as keyof RoomCutParams] = v
  }
  if (base !== null) {
    const missing = Object.keys(DEFAULT_ROOM_CUT).filter((k) => !(k in out))
    if (missing.length > 0) throw new Error(`${where} に ${missing.join(', ')} がありません`)
  }
  return out
}

function parseRoomCut(raw: unknown): RoomCutConfig {
  const where = 'roomCut'
  if (!isObj(raw)) throw new Error(`${where} はオブジェクトにしてください`)
  const rawSlots = raw['slots']
  if (!isObj(rawSlots)) throw new Error(`${where}.slots は場所のIDごとのオブジェクトにしてください`)
  const slots: Record<string, RoomCutSlotConfig> = {}
  for (const [id, s] of Object.entries(rawSlots)) {
    const at = `${where}.slots.${id}`
    if (!isObj(s)) throw new Error(`${at} はオブジェクトにしてください`)
    const guide = pctRect(s['guide'], `${at}.guide`)
    const limit = pctRect(s['limit'], `${at}.limit`)
    const search = pctRect(s['search'], `${at}.search`)
    if (!inside(guide, limit)) throw new Error(`${at}：guide（目安）は limit（限界）の中にしてください`)
    if (!inside(limit, search)) throw new Error(`${at}：limit（限界）は search（探す範囲）の中にしてください`)
    const bottom = s['bottom'] ?? false
    if (typeof bottom !== 'boolean') throw new Error(`${at}.bottom は true か false にしてください`)
    const overlaps = s['overlaps'] ?? []
    if (!Array.isArray(overlaps) || !overlaps.every((o) => typeof o === 'string')) throw new Error(`${at}.overlaps は場所のIDの配列にしてください`)
    slots[id] = { guide, limit, search, bottom, overlaps }
  }
  for (const [id, s] of Object.entries(slots)) {
    for (const o of s.overlaps) if (slots[o] === undefined || o === id) throw new Error(`${where}.slots.${id}.overlaps の「${o}」は、ほかの場所のIDにしてください`)
  }
  // ほかの場所の家具と重ならないように：いちばん下に敷く物（ラグ）でない場所どうしの限界は、重ならないこと
  const ids = Object.keys(slots)
  for (const [i, a] of ids.entries()) {
    for (const b of ids.slice(i + 1)) {
      const sa = slots[a]
      const sb = slots[b]
      if (sa === undefined || sb === undefined || sa.bottom || sb.bottom || sa.overlaps.includes(b) || sb.overlaps.includes(a)) continue
      if (pctOverlap(sa.limit, sb.limit)) throw new Error(`${where}.slots：${a} と ${b} の limit（限界）が重なっています`)
    }
  }
  const params = { ...DEFAULT_ROOM_CUT, ...parseCutParams(raw['params'] ?? DEFAULT_ROOM_CUT, `${where}.params`, DEFAULT_ROOM_CUT) }
  const rawItems = raw['items'] ?? {}
  if (!isObj(rawItems)) throw new Error(`${where}.items は絵のキーごとのオブジェクトにしてください`)
  const items: Record<string, Partial<RoomCutParams>> = {}
  for (const [key, v] of Object.entries(rawItems)) {
    if (!/^[a-z][a-z0-9_]*$/.test(key)) throw new Error(`${where}.items の「${key}」は絵のキー（英小文字・数字・_）にしてください`)
    items[key] = parseCutParams(v, `${where}.items.${key}`, null)
  }
  return { base: str(raw, 'base', where), slots, params, items }
}

function list(o: Record<string, unknown>, key: string): Record<string, unknown>[] {
  const v = o[key]
  if (!Array.isArray(v) || !v.every(isObj)) throw new Error(`${key} はオブジェクトの配列にしてください`)
  return v
}

/** 設定を確かめて型付きにする。間違いがあれば理由つきで例外を投げる（加工の前に止める） */
export function parseAssetConfig(raw: unknown): AssetConfig {
  if (!isObj(raw)) throw new Error('設定はオブジェクトにしてください')
  const quality = posInt(raw, 'webpQuality')
  if (quality > 100) throw new Error('webpQuality は 1〜100 にしてください')
  const characters = list(raw, 'characters').map((c, i) => {
    const where = `characters[${i}]`
    const expressions = c['expressions']
    if (!Array.isArray(expressions) || expressions.length === 0) throw new Error(`${where}.expressions は1つ以上の表情の配列にしてください`)
    const parsed = expressions.map((e) => {
      const found = EXPRESSIONS.find((k) => k === e)
      if (found === undefined) throw new Error(`${where}.expressions の「${String(e)}」は表情のキーではありません（${EXPRESSIONS.join(', ')}）`)
      return found
    })
    if (new Set(parsed).size !== parsed.length) throw new Error(`${where}.expressions に同じ表情が重複しています`)
    const rawKeep = c['keepGreen'] ?? []
    if (!Array.isArray(rawKeep)) throw new Error(`${where}.keepGreen は配列にしてください`)
    const keepGreen = rawKeep.map((k: unknown, j): Box => {
      const at = `${where}.keepGreen[${j}]`
      if (!isObj(k)) throw new Error(`${at} は { "x", "y", "w", "h" } にしてください`)
      const [x, y, w, h] = (['x', 'y', 'w', 'h'] as const).map((key) => {
        const v = k[key]
        if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new Error(`${at}.${key} は0以上の整数にしてください`)
        return v
      })
      return { x0: x ?? 0, y0: y ?? 0, x1: (x ?? 0) + (w ?? 0), y1: (y ?? 0) + (h ?? 0) }
    })
    return { id: str(c, 'id', where), sheet: str(c, 'sheet', where), expressions: parsed, keepGreen }
  })
  const backgrounds = list(raw, 'backgrounds').map((b, i): AssetConfig['backgrounds'][number] => {
    const where = `backgrounds[${i}]`
    const entry = { id: str(b, 'id', where), file: str(b, 'file', where) }
    return b['fallbackId'] === undefined ? entry : { ...entry, fallbackId: str(b, 'fallbackId', where) }
  })
  for (const b of backgrounds) {
    if (b.fallbackId !== undefined && !backgrounds.some((o) => o.id === b.fallbackId && o.fallbackId === undefined)) {
      throw new Error(`backgrounds の ${b.id} の fallbackId（${b.fallbackId}）は、fallbackId のない背景の id にしてください`)
    }
  }
  const cg = raw['cg'] === undefined ? [] : list(raw, 'cg').map((b, i) => ({ id: str(b, 'id', `cg[${i}]`), file: str(b, 'file', `cg[${i}]`) }))
  const cellSheets = (raw['cellSheets'] === undefined ? [] : list(raw, 'cellSheets')).map((s, i): CellSheetConfig => {
    const where = `cellSheets[${i}]`
    const kind = s['kind']
    if (kind !== 'menu' && kind !== 'figure') throw new Error(`${where}.kind は menu か figure にしてください`)
    const rows = posInt(s, 'rows')
    const cols = posInt(s, 'cols')
    const keys = s['keys']
    if (!Array.isArray(keys) || !keys.every((k) => typeof k === 'string' && /^[a-z][a-z0-9_]*$/.test(k))) throw new Error(`${where}.keys は英小文字のキーの配列にしてください`)
    if (keys.length !== rows * cols) throw new Error(`${where}.keys の数を、マスの数（${rows * cols}）に合わせてください`)
    return { kind, file: str(s, 'file', where), rows, cols, keys, inset: posInt(s, 'inset') }
  })
  const allKeys = cellSheets.flatMap((s) => s.keys.map((k) => `${s.kind}:${k}`))
  if (new Set(allKeys).size !== allKeys.length) throw new Error('cellSheets の keys に同じキーが重複しています')
  const rawMap = raw['map']
  const map = rawMap === null || rawMap === undefined ? null : isObj(rawMap) ? { file: str(rawMap, 'file', 'map') } : null
  return {
    inputDir: str(raw, 'inputDir', ''),
    outputDir: str(raw, 'outputDir', ''),
    manifest: str(raw, 'manifest', ''),
    webpQuality: quality,
    characterHeight: posInt(raw, 'characterHeight'),
    backgroundWidth: posInt(raw, 'backgroundWidth'),
    mapWidth: posInt(raw, 'mapWidth'),
    characters,
    backgrounds,
    map,
    cg,
    cellSheets,
    menuSize: posInt(raw, 'menuSize'),
    figureWidth: posInt(raw, 'figureWidth'),
    furnitureData: str(raw, 'furnitureData', ''),
    furnitureSize: posInt(raw, 'furnitureSize'),
    furnitureTone: parseTone(raw['furnitureTone']),
    roomCut: parseRoomCut(raw['roomCut']),
  }
}
