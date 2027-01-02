// assets.config.json（どの画像を何として使うか）の形と検証。

import { EXPRESSIONS, type Expression } from '../../src/data/types.ts'
import type { Box } from './imageOps.ts'
import { DEFAULT_COVER_CUT, DEFAULT_ROOM_CUT, type CoverCutParams, type RoomCutParams } from './roomCut.ts'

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
  /** マップの小さい絵（タイトル画面で先に出す。約50KB。Phase 6 区切り3）の幅（px）と WebP の品質 */
  mapSmallWidth: number
  mapSmallQuality: number
  characters: CharacterSheetConfig[]
  /** id は施設ID か場面の背景のID。fallbackId：元の画像がまだないときに、代わりに使う背景（仮の絵） */
  backgrounds: { id: string; file: string; fallbackId?: string }[]
  /** 地区ごとのマップ（id は地区のマップの絵のキー。src/data/locations/districts.json の map） */
  maps: { id: string; file: string }[]
  /** おはなしの一枚絵（id は一枚絵のキー。元の画像は cg_キー） */
  cg: { id: string; file: string }[]
  /** 絵本の絵（id は絵本のページの image のキー。元の画像は book_キー。横長 4:3） */
  books: { id: string; file: string }[]
  /** 絵本の絵の幅（px） */
  bookWidth: number
  /** 枠線で囲んだマスを並べた画像（メニューの品物・説明の図）。左上から行ごとの順に keys のキーで切り出す */
  cellSheets: CellSheetConfig[]
  /** メニューの品物の絵の大きさ（正方形の1辺、px） */
  menuSize: number
  /** 説明の図の絵の幅（px） */
  figureWidth: number
  /** 枠線のない1枚の説明の図の絵（id は図の絵のキー。元の画像は fig_キー。そのまま figureWidth に縮める） */
  figures: { id: string; file: string }[]
  /** 家具のデータのフォルダ（家具の image のキーを読み、元の画像 fur_キー を探す） */
  furnitureData: string
  /** 家具の絵の長い辺の最大（px） */
  furnitureSize: number
  /** 部屋に描き込んだ家具（room_キー）の切り出し（docs/PHASE4_HOME_PLAN.md 2-6） */
  roomCut: RoomCutConfig
}

/** 部屋の絵に対する範囲（%）：[左, 上, 右, 下] */
export type PctRect = [number, number, number, number]
/** 多角形（部屋の絵の % の点 [横, 縦] を3つ以上） */
export interface PctPolygon {
  polygon: [number, number][]
}
/** 家具ごとの設定 fill の1つ：長方形 [左, 上, 右, 下] か、多角形 { "polygon": [[横, 縦], …] } */
export type PctFill = PctRect | PctPolygon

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
  /** 家具の場所のID（balance.json の room.slots。布団・カーテンの場所を除く）ごとの範囲 */
  slots: Record<string, RoomCutSlotConfig>
  /** 切り出しの値 */
  params: RoomCutParams
  /** 家具（絵のキー）ごとに変える値と、埋める範囲 */
  items: Record<string, RoomCutItemConfig>
  /** 布団・カーテンの場所のID（balance.json の room.slots の kind が cover）ごとの範囲（Phase 10。GAME_SPEC 6-3「部屋の模様替え」） */
  covers: Record<string, RoomCoverConfig>
  /** 布団・カーテンの切り出しの値 */
  coverParams: CoverCutParams
  /** 家具のかけらの直し（Phase 10 の計画の Q3） */
  fragment: FragmentConfig
}

/** 布団・カーテンの場所ごとの範囲（部屋の絵の %） */
export interface RoomCoverConfig {
  /** 限界：描き替えた所がここからはみ出したら取り込まない（元の布団・カーテンの輪郭からはみ出さない決まり） */
  limit: PctRect
  /** 描き替えた所を探す範囲。描き替えた所がこの端まで続いていたら取り込まない */
  search: PctRect
  /** カタログ・持ち物の小さな絵にする範囲（Q5：届いた部屋の絵から自動で作る。カーテンは左のカーテンだけ） */
  thumb: PctRect
}

/** 家具のかけらの直し：布団・カーテンの所で、家具の本体が元の部屋とほぼ同じ色（差が threshold 未満）の画素を透明にする */
export interface FragmentConfig {
  threshold: number
  /** 透明にした画素がこれより多い家具は、知らせる（本物の家具の部分が消えていないか、見るため） */
  warn: number
}

/** 家具ごとの設定：切り出しの値（params と同じ名前）と、埋める範囲 */
export interface RoomCutItemConfig extends Partial<RoomCutParams> {
  /** false なら、この家具には布団・カーテンのかけらの直しをしない（Q3。本物の家具の部分が消えてしまうとき） */
  coverFix?: boolean
  /**
   * 埋める範囲（部屋の絵の % で [左, 上, 右, 下]。いくつでも）。家具の色が元の部屋とほぼ同じで、穴や途切れになった所に使う
   * （例：机のいすの座面が床と同じ色。灯ろうの支柱が巾木と同じ色）。範囲の中では、元の部屋と違う所を家具にし、
   * 範囲にすっかり収まる、家具に囲まれた穴を埋める。
   * 多角形 { "polygon": [[横, 縦], …] }（%）も書ける。多角形の中はすべて家具にし、布団・カーテンのかけらの直しでも削らない
   * （白い天板が白いカーテンにかかるときなど、差では形がとれない所。縁の線をたどって決める。Phase 10 区切り6 の直し）
   */
  fill?: PctFill[]
  /**
   * 布団・カーテンのかけらを消す範囲（部屋の絵の % で [左, 上, 右, 下]。いくつでも。区切り0 の承認の A）。
   * 自動の直しで消えないかけらに使う。範囲の中で、布団・カーテンの重ね絵のある所だけ、家具の本体を透明にする。
   * 本・ランプ・鉢などを削らないよう、細い所は小さな四角をいくつか並べる。範囲は本物の布団・カーテンの絵で、組み合わせの写真を見て決める
   */
  coverErase?: PctRect[]
  /**
   * 布団・カーテンの所で、元の部屋との差がこれより小さい画素を、家具に囲まれた穴でも透明にする（区切り1。花びんの花のすき間）。
   * 書かなければしない（ふつうは、囲まれた穴は本物の家具の部分なので残す）。0〜255 の数
   */
  coverHoles?: number
}

export interface CellSheetConfig {
  kind: 'menu' | 'figure'
  file: string
  rows: number
  cols: number
  /** null のマスは切り出さない（第11章の menu_clothes_1 の下の段の真ん中と右。ドリルの図だけで使う） */
  keys: (string | null)[]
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

function pctRect(v: unknown, where: string): PctRect {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100)) throw new Error(`${where} は 0〜100 の数4つ [左, 上, 右, 下] にしてください`)
  const [x0, y0, x1, y1] = v as PctRect
  if (!(x0 < x1 && y0 < y1)) throw new Error(`${where} は 左 < 右、上 < 下 にしてください`)
  return [x0, y0, x1, y1]
}

function pctFill(v: unknown, where: string): PctFill {
  if (!isObj(v)) return pctRect(v, where)
  const { polygon, ...rest } = v
  if (Object.keys(rest).length > 0) throw new Error(`${where} の多角形は { "polygon": [[横, 縦], …] } だけにしてください`)
  if (!Array.isArray(polygon) || polygon.length < 3) throw new Error(`${where}.polygon は点 [横, 縦]（0〜100）を3つ以上にしてください`)
  return {
    polygon: polygon.map((p: unknown, i) => {
      if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100)) throw new Error(`${where}.polygon[${i}] は 0〜100 の数2つ [横, 縦] にしてください`)
      return [p[0] as number, p[1] as number]
    }),
  }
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
  const items: Record<string, RoomCutItemConfig> = {}
  for (const [key, v] of Object.entries(rawItems)) {
    if (!/^[a-z][a-z0-9_]*$/.test(key)) throw new Error(`${where}.items の「${key}」は絵のキー（英小文字・数字・_）にしてください`)
    const at = `${where}.items.${key}`
    if (!isObj(v)) throw new Error(`${at} はオブジェクトにしてください`)
    const { fill, coverFix, coverErase, coverHoles, ...rest } = v
    const item: RoomCutItemConfig = parseCutParams(rest, at, null)
    if (coverFix !== undefined) {
      if (typeof coverFix !== 'boolean') throw new Error(`${at}.coverFix は true か false にしてください`)
      item.coverFix = coverFix
    }
    if (fill !== undefined) {
      if (!Array.isArray(fill) || fill.length === 0) throw new Error(`${at}.fill は範囲 [左, 上, 右, 下] か多角形 { "polygon": … } の配列にしてください`)
      item.fill = fill.map((r, i) => pctFill(r, `${at}.fill[${i}]`))
    }
    if (coverErase !== undefined) {
      if (!Array.isArray(coverErase) || coverErase.length === 0) throw new Error(`${at}.coverErase は範囲 [左, 上, 右, 下] の配列にしてください`)
      item.coverErase = coverErase.map((r, i) => pctRect(r, `${at}.coverErase[${i}]`))
    }
    if (coverHoles !== undefined) {
      if (typeof coverHoles !== 'number' || !Number.isFinite(coverHoles) || coverHoles <= 0 || coverHoles > 255) throw new Error(`${at}.coverHoles は 0 より大きく 255 以下の数にしてください`)
      item.coverHoles = coverHoles
    }
    items[key] = item
  }
  const rawCovers = raw['covers'] ?? {}
  if (!isObj(rawCovers)) throw new Error(`${where}.covers は場所のIDごとのオブジェクトにしてください`)
  const covers: Record<string, RoomCoverConfig> = {}
  for (const [id, c] of Object.entries(rawCovers)) {
    const at = `${where}.covers.${id}`
    if (!isObj(c)) throw new Error(`${at} はオブジェクトにしてください`)
    if (slots[id] !== undefined) throw new Error(`${at}：${id} は家具の場所（slots）にもあります`)
    const limit = pctRect(c['limit'], `${at}.limit`)
    const search = pctRect(c['search'], `${at}.search`)
    const thumb = pctRect(c['thumb'], `${at}.thumb`)
    if (!inside(limit, search)) throw new Error(`${at}：limit（限界）は search（探す範囲）の中にしてください`)
    if (!inside(thumb, search)) throw new Error(`${at}：thumb（小さな絵の範囲）は search（探す範囲）の中にしてください`)
    covers[id] = { limit, search, thumb }
  }
  // 消す範囲は、布団・カーテンの限界と重ならなければ意味がない（書きまちがい）
  for (const [key, item] of Object.entries(items)) {
    for (const [i, r] of (item.coverErase ?? []).entries()) {
      if (!Object.values(covers).some((c) => pctOverlap(r, c.limit))) throw new Error(`${where}.items.${key}.coverErase[${i}]：布団・カーテンの限界（covers の limit）と重なっていません`)
    }
  }
  const rawCoverParams = raw['coverParams'] ?? {}
  if (!isObj(rawCoverParams)) throw new Error(`${where}.coverParams はオブジェクトにしてください`)
  const coverParams: CoverCutParams = { ...DEFAULT_COVER_CUT }
  for (const [k, v] of Object.entries(rawCoverParams)) {
    if (!(k in DEFAULT_COVER_CUT)) throw new Error(`${where}.coverParams.${k} は布団・カーテンの切り出しの値ではありません（${Object.keys(DEFAULT_COVER_CUT).join(', ')}）`)
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`${where}.coverParams.${k} は0以上の数にしてください`)
    coverParams[k as keyof CoverCutParams] = v
  }
  const rawFragment = raw['fragment'] ?? { threshold: 18, warn: 1500 }
  if (!isObj(rawFragment)) throw new Error(`${where}.fragment はオブジェクトにしてください`)
  const fragment: FragmentConfig = { threshold: posInt(rawFragment, 'threshold'), warn: posInt(rawFragment, 'warn') }
  return { base: str(raw, 'base', where), slots, params, items, covers, coverParams, fragment }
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
  const books = raw['books'] === undefined ? [] : list(raw, 'books').map((b, i) => ({ id: str(b, 'id', `books[${i}]`), file: str(b, 'file', `books[${i}]`) }))
  const cellSheets = (raw['cellSheets'] === undefined ? [] : list(raw, 'cellSheets')).map((s, i): CellSheetConfig => {
    const where = `cellSheets[${i}]`
    const kind = s['kind']
    if (kind !== 'menu' && kind !== 'figure') throw new Error(`${where}.kind は menu か figure にしてください`)
    const rows = posInt(s, 'rows')
    const cols = posInt(s, 'cols')
    const keys = s['keys']
    if (!Array.isArray(keys) || !keys.every((k) => k === null || (typeof k === 'string' && /^[a-z][a-z0-9_]*$/.test(k)))) throw new Error(`${where}.keys は英小文字のキー（使わないマスは null）の配列にしてください`)
    if (keys.length !== rows * cols) throw new Error(`${where}.keys の数を、マスの数（${rows * cols}）に合わせてください`)
    return { kind, file: str(s, 'file', where), rows, cols, keys, inset: posInt(s, 'inset') }
  })
  const figures = raw['figures'] === undefined ? [] : list(raw, 'figures').map((b, i) => ({ id: str(b, 'id', `figures[${i}]`), file: str(b, 'file', `figures[${i}]`) }))
  const allKeys = [...cellSheets.flatMap((s) => s.keys.flatMap((k) => (k === null ? [] : [`${s.kind}:${k}`]))), ...figures.map((f) => `figure:${f.id}`)]
  if (new Set(allKeys).size !== allKeys.length) throw new Error('cellSheets の keys と figures の id に、同じキーが重複しています')
  const rawMaps = raw['maps'] ?? []
  if (!Array.isArray(rawMaps)) throw new Error('maps は配列にしてください')
  const maps = rawMaps.map((m, i) => {
    const where = `maps[${i}]`
    if (!isObj(m)) throw new Error(`${where} はオブジェクトにしてください`)
    const id = str(m, 'id', where)
    if (!/^[a-z][a-z0-9_]*$/.test(id)) throw new Error(`${where}.id は英小文字のキーにしてください`)
    return { id, file: str(m, 'file', where) }
  })
  if (new Set(maps.map((m) => m.id)).size !== maps.length) throw new Error('maps の id が重複しています')
  return {
    inputDir: str(raw, 'inputDir', ''),
    outputDir: str(raw, 'outputDir', ''),
    manifest: str(raw, 'manifest', ''),
    webpQuality: quality,
    characterHeight: posInt(raw, 'characterHeight'),
    backgroundWidth: posInt(raw, 'backgroundWidth'),
    mapWidth: posInt(raw, 'mapWidth'),
    mapSmallWidth: raw['mapSmallWidth'] === undefined ? 360 : posInt(raw, 'mapSmallWidth'),
    mapSmallQuality: raw['mapSmallQuality'] === undefined ? 55 : Math.min(100, posInt(raw, 'mapSmallQuality')),
    characters,
    backgrounds,
    maps,
    cg,
    books,
    bookWidth: books.length === 0 && raw['bookWidth'] === undefined ? 1200 : posInt(raw, 'bookWidth'),
    cellSheets,
    menuSize: posInt(raw, 'menuSize'),
    figureWidth: posInt(raw, 'figureWidth'),
    figures,
    furnitureData: str(raw, 'furnitureData', ''),
    furnitureSize: posInt(raw, 'furnitureSize'),
    roomCut: parseRoomCut(raw['roomCut']),
  }
}
