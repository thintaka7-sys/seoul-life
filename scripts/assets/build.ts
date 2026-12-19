// assets-inbox/ の画像を加工して public/assets/ に WebP で置き、画像の一覧（manifest.json）を書き出す。
// 使い方: npm run assets [-- --preview <確認用の画像を書き出すフォルダ>]
//   ローカルで実行し、できた WebP と manifest.json をコミットする（CI では実行しない）。
//   元の画像がないものは飛ばす（ゲームでは仮の絵を出す）。

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp, { type Sharp } from 'sharp'
import type { AssetManifest, ImageAsset, RoomBox, RoomCutAsset } from '../../src/data/types.ts'
import { parseAssetConfig, type AssetConfig, type PctRect } from './config.ts'
import { findInput } from './inputFiles.ts'
import { DEFAULT_KEY_OPTIONS, FURNITURE_KEY_OPTIONS, alignFigures, contentBox, estimateKeyColor, findCellFrames, removeBackground, removeGreenSpill, removeMagentaSpill, splitFigures, type RGBAImage } from './imageOps.ts'
import { alignedBox, changesOutside, cutRoomItem, estimateShift, padLayer, toPlanes, type PxRect, type RGBPlanes } from './roomCut.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { values } = parseArgs({ options: { preview: { type: 'string' } } })
const config: AssetConfig = parseAssetConfig(JSON.parse(readFileSync(join(root, 'scripts/assets/assets.config.json'), 'utf8')))

async function readRgba(file: string): Promise<RGBAImage> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) }
}

function fromRgba(img: RGBAImage) {
  return sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length), { raw: { width: img.width, height: img.height, channels: 4 } })
}

/** WebP にして書き出し、一覧に載せる情報を返す（メタデータは付けない） */
async function writeWebp(pipeline: Sharp, outRelative: string, quality = config.webpQuality): Promise<ImageAsset> {
  const out = join(root, config.outputDir, outRelative)
  mkdirSync(dirname(out), { recursive: true })
  const buffer = await pipeline.webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer()
  writeFileSync(out, buffer)
  const meta = await sharp(buffer).metadata()
  const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 10)
  const publicPath = relative(join(root, 'public'), out).split('\\').join('/')
  console.log(`  → ${publicPath}（${meta.width}×${meta.height}、${Math.round(buffer.length / 1024)}KB）`)
  return { src: `${publicPath}?v=${hash}`, width: meta.width ?? 0, height: meta.height ?? 0 }
}

/** 確認用：透過した画像を、目立つ色の上に重ねた PNG を書き出す（緑の残りや欠けを目で確かめるため） */
async function writePreview(img: RGBAImage, name: string): Promise<void> {
  if (values.preview === undefined) return
  mkdirSync(values.preview, { recursive: true })
  const png = await fromRgba(img).png().toBuffer()
  for (const [label, color] of [
    ['magenta', '#FF00FF'],
    ['dark', '#202020'],
  ] as const) {
    // sharp は縮小を重ね合わせより先に行うため、重ねた結果を一度画像にしてから縮小する
    const composed = await sharp({ create: { width: img.width, height: img.height, channels: 4, background: color } })
      .composite([{ input: png }])
      .png()
      .toBuffer()
    await sharp(composed)
      .resize({ height: 900 })
      .png()
      .toFile(join(values.preview, `${name}_${label}.png`))
  }
}

/** 元の画像を探す（.png・.jpg・.jpeg・.jpe のどれでもよい。同じ名前が複数あれば新しいほう） */
function inputPath(file: string): string | null {
  const p = findInput(join(root, config.inputDir), file)
  if (p !== null) {
    console.log(`  元の画像：${relative(root, p).split(sep).join('/')}`)
    return p
  }
  console.warn(`  ！ ${config.inputDir}/${file} がないため飛ばします（ゲームでは仮の絵を出します）`)
  return null
}

const manifest: AssetManifest = { characters: {}, backgrounds: {}, maps: {}, cg: {}, books: {}, menu: {}, figures: {}, furniture: {}, roomFurniture: {} }
/** 最後にまとめて知らせること */
const notes: string[] = []

for (const c of config.characters) {
  console.log(`立ち絵：${c.id}（${c.sheet}）`)
  const file = inputPath(c.sheet)
  if (file === null) continue
  const sheet = await readRgba(file)
  const key = estimateKeyColor(sheet)
  console.log(`  背景の緑：rgb(${key.r}, ${key.g}, ${key.b})`)
  const keyed = removeGreenSpill(removeBackground(sheet, key, DEFAULT_KEY_OPTIONS), key, c.keepGreen)
  const boxes = splitFigures(keyed, c.expressions.length)
  console.log(`  切り分け：${boxes.map((b) => `x ${b.x0}〜${b.x1}`).join('、')}`)
  const figures = alignFigures(keyed, boxes)
  const entry: AssetManifest['characters'][string] = {}
  for (const [i, expression] of c.expressions.entries()) {
    const figure = figures[i]
    if (figure === undefined) continue
    await writePreview(figure, `${c.id}_${expression}`)
    entry[expression] = await writeWebp(fromRgba(figure).resize({ height: config.characterHeight }), `char/${c.id}/${expression}.webp`)
  }
  manifest.characters[c.id] = entry
}

for (const b of config.backgrounds) {
  console.log(`背景：${b.id}（${b.file}）`)
  const file = inputPath(b.file)
  if (file === null) continue
  manifest.backgrounds[b.id] = await writeWebp(sharp(file).resize({ width: config.backgroundWidth }), `bg/${b.id}.webp`)
}
// 元の画像がまだない背景は、代わりの背景の絵を仮に使う（同じファイルを指す）
for (const b of config.backgrounds) {
  const fallback = b.fallbackId === undefined ? undefined : manifest.backgrounds[b.fallbackId]
  if (manifest.backgrounds[b.id] !== undefined || fallback === undefined) continue
  console.log(`  ！ 背景 ${b.id} は、届くまで ${b.fallbackId} の絵を仮に使います`)
  manifest.backgrounds[b.id] = fallback
}

// 家具：マゼンタの背景を透明にし、家具のまわりの余白を切り落として、長い辺を furnitureSize までに縮める
const furnitureKeys: string[] = []
/** 絵のキー → 置く場所のID */
const furnitureSlots = new Map<string, string>()
const furnitureDir = join(root, config.furnitureData)
for (const name of readdirSync(furnitureDir).filter((n) => n.endsWith('.json')).sort()) {
  const items: unknown = JSON.parse(readFileSync(join(furnitureDir, name), 'utf8'))
  if (!Array.isArray(items)) continue
  for (const item of items) {
    const record = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {}
    const image = record['image']
    const slot = record['slot']
    if (typeof image === 'string' && /^[a-z][a-z0-9_]*$/.test(image) && !furnitureKeys.includes(image)) {
      furnitureKeys.push(image)
      if (typeof slot === 'string') furnitureSlots.set(image, slot)
    }
  }
}
for (const key of furnitureKeys) {
  console.log(`家具：${key}（fur_${key}）`)
  const file = inputPath(`fur_${key}`)
  if (file === null) continue
  const source = await readRgba(file)
  const color = estimateKeyColor(source, 'magenta')
  console.log(`  背景のマゼンタ：rgb(${color.r}, ${color.g}, ${color.b})`)
  // カタログ・持ち物の小さな絵に使うので、色は元のまま（部屋には room_キー を重ねる。docs/PHASE4_HOME_PLAN.md 2-6）
  const keyed = removeMagentaSpill(removeBackground(source, color, FURNITURE_KEY_OPTIONS), color)
  const box = contentBox(keyed)
  if (box === null) {
    console.warn(`  ！ fur_${key} に家具が見つかりません（すべて透明になりました）。飛ばします`)
    continue
  }
  const pad = 2
  const area = { left: Math.max(0, box.x0 - pad), top: Math.max(0, box.y0 - pad), width: 0, height: 0 }
  area.width = Math.min(keyed.width, box.x1 + pad) - area.left
  area.height = Math.min(keyed.height, box.y1 + pad) - area.top
  // sharp は切り出しを縮小より先に行うため、切り出した結果を一度画像にしてから縮小する
  const cropped = await fromRgba(keyed).extract(area).png().toBuffer()
  const { data, info } = await sharp(cropped).raw().toBuffer({ resolveWithObject: true })
  await writePreview({ width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) }, `fur_${key}`)
  manifest.furniture[key] = await writeWebp(
    sharp(cropped).resize({ width: config.furnitureSize, height: config.furnitureSize, fit: 'inside', withoutEnlargement: true }),
    `fur/${key}.webp`,
  )
}

// 部屋に描き込んだ家具（room_キー）：元の部屋の絵（家具のない部屋）との差から、家具・影・光を切り出す（docs/PHASE4_HOME_PLAN.md 2-6）
// 切り出しは時間がかかるので、元の絵・設定・処理が前と同じなら、前の結果を使う（node_modules/.cache/room-cut）
const cutCode = createHash('sha256')
  .update(readFileSync(join(root, 'scripts/assets/roomCut.ts')))
  .update(readFileSync(fileURLToPath(import.meta.url)))
  .digest('hex')
const cutCacheDir = join(root, 'node_modules/.cache/room-cut')

async function readPlanes(file: string, width?: number): Promise<RGBPlanes> {
  const pipeline = sharp(file).removeAlpha()
  const { data, info } = await (width === undefined ? pipeline : pipeline.resize({ width })).raw().toBuffer({ resolveWithObject: true })
  return toPlanes(info.width, info.height, data, 3)
}

const round4 = (v: number) => Math.round(v * 1e4) / 1e4
const pctOf = (r: PxRect, w: number, h: number): RoomBox => ({ x: round4((r.x0 / w) * 100), y: round4((r.y0 / h) * 100), w: round4(((r.x1 - r.x0) / w) * 100), h: round4(((r.y1 - r.y0) / h) * 100) })
const pxOf = (p: PctRect, w: number, h: number): PxRect => ({ x0: Math.round((p[0] / 100) * w), y0: Math.round((p[1] / 100) * h), x1: Math.round((p[2] / 100) * w), y1: Math.round((p[3] / 100) * h) })
const showPct = (r: PxRect, w: number, h: number) =>
  `x ${((r.x0 / w) * 100).toFixed(1)}〜${((r.x1 / w) * 100).toFixed(1)}%・y ${((r.y0 / h) * 100).toFixed(1)}〜${((r.y1 / h) * 100).toFixed(1)}%`
const showRange = (p: PctRect) => `x ${p[0]}〜${p[2]}%・y ${p[1]}〜${p[3]}%`
/** 限界からのはみ出しを認める量（%。元の絵で5画素ほど。接する場所どうしの家具が、同じ高さで接するため） */
const LIMIT_TOLERANCE = 0.2
/** はみ出した量（%。はみ出していなければ 0） */
const overflow = (r: PxRect, p: PctRect, w: number, h: number) => Math.max(p[0] - (r.x0 / w) * 100, (r.x1 / w) * 100 - p[2], p[1] - (r.y0 / h) * 100, (r.y1 / h) * 100 - p[3], 0)
const grayOf = (p: RGBPlanes) => p.planes[0].map((v, i) => 0.299 * v + 0.587 * (p.planes[1][i] ?? 0) + 0.114 * (p.planes[2][i] ?? 0))

interface CutCache {
  hash: string
  entry: RoomCutAsset
  messages: string[]
  notes: string[]
}

const roomBaseFile = findInput(join(root, config.inputDir), config.roomCut.base)
if (roomBaseFile === null) {
  console.warn(`部屋に描き込んだ家具：元の部屋の絵 ${config.roomCut.base} がないため飛ばします`)
} else {
  const baseMeta = await sharp(roomBaseFile).metadata()
  const W = baseMeta.width ?? 0
  const H = baseMeta.height ?? 0
  const baseBytes = readFileSync(roomBaseFile)
  let base: RGBPlanes | null = null
  for (const key of furnitureKeys) {
    const file = findInput(join(root, config.inputDir), `room_${key}`)
    if (file === null) continue
    console.log(`部屋に描き込んだ家具：${key}（${relative(root, file).split(sep).join('/')}）`)
    const slotId = furnitureSlots.get(key) ?? ''
    const slot = config.roomCut.slots[slotId]
    if (slot === undefined) {
      notes.push(`room_${key}：置く場所 ${slotId} の範囲が assets.config.json の roomCut.slots にありません。取り込みません`)
      continue
    }
    const { fill = [], ...itemParams } = config.roomCut.items[key] ?? {}
    const params = { ...config.roomCut.params, ...itemParams }
    const hash = createHash('sha256')
      .update(cutCode)
      .update(baseBytes)
      .update(readFileSync(file))
      .update(JSON.stringify({ slot, params, fill, width: config.backgroundWidth, quality: config.webpQuality }))
      .digest('hex')
    const cacheFile = join(cutCacheDir, `${key}.json`)
    const cached = existsSync(cacheFile) ? (JSON.parse(readFileSync(cacheFile, 'utf8')) as CutCache) : null
    const outputs = (e: RoomCutAsset) => [e.item, e.shadow, e.glow].flatMap((img) => (img === null ? [] : [join(root, 'public', img.src.replace(/\?.*$/, ''))]))
    if (cached !== null && cached.hash === hash && outputs(cached.entry).every((f) => existsSync(f))) {
      console.log('  元の絵も設定も前と同じなので、前に切り出した絵を使います')
      for (const m of cached.messages) console.log(m)
      notes.push(...cached.notes)
      manifest.roomFurniture[key] = cached.entry
      continue
    }

    const meta = await sharp(file).metadata()
    if (meta.width !== W || meta.height !== H) {
      notes.push(`room_${key}：大きさ（${meta.width}×${meta.height}）が元の部屋の絵（${W}×${H}）と違います。取り込みません（切り取り・拡大をしないで作り直してください）`)
      continue
    }
    // ずれ：半分に縮めた絵で、2画素（元の絵の約4画素）までずらして比べる
    const halfBase = await readPlanes(roomBaseFile, Math.round(W / 2))
    const halfDrawn = await readPlanes(file, Math.round(W / 2))
    const shift = estimateShift(grayOf(halfBase), grayOf(halfDrawn), halfBase.width, halfBase.height, 2)
    if (shift.dx !== 0 || shift.dy !== 0) {
      notes.push(`room_${key}：元の部屋の絵から、横 ${shift.dx * 2}・縦 ${shift.dy * 2} 画素くらいずれています。取り込みません（ずらさないで作り直してください）`)
      continue
    }
    base ??= await readPlanes(roomBaseFile)
    const drawn = await readPlanes(file)
    const search = pxOf(slot.search, W, H)
    const result = cutRoomItem(
      base,
      drawn,
      search,
      params,
      fill.map((r) => pxOf(r, W, H)),
    )
    if (result === null || result.itemBox === null) {
      notes.push(`room_${key}：家具が見つかりません（元の部屋の絵と同じに見えます）。取り込みません`)
      continue
    }
    const messages: string[] = []
    const itemNotes: string[] = []
    const say = (m: string) => {
      console.log(m)
      messages.push(m)
    }
    say(`  家具の範囲：${showPct(result.itemBox, W, H)}（家具 ${result.pixels.item}・影 ${result.pixels.shadow}・光 ${result.pixels.glow} 画素。重ね直したときの差 ${result.error.toFixed(1)}）`)
    if (values.preview !== undefined) {
      // 確認用：分け方（赤＝家具、青＝影、黄＝光、緑＝新しい輪郭線）
      mkdirSync(values.preview, { recursive: true })
      const r = result.debug.rect
      await sharp(Buffer.from(result.debug.data.buffer, result.debug.data.byteOffset, result.debug.data.length), { raw: { width: r.x1 - r.x0, height: r.y1 - r.y0, channels: 3 } })
        .png()
        .toFile(join(values.preview, `room_${key}_check.png`))
    }
    if (result.touchesSearchEdge) {
      notes.push(`room_${key}：変わった所が、探す範囲（${showRange(slot.search)}）の外まで続いています。取り込みません（家具が大きすぎるか、場所の外に描かれています）`)
      continue
    }
    if (overflow(result.itemBox, slot.limit, W, H) > LIMIT_TOLERANCE) {
      notes.push(`room_${key}：家具（${showPct(result.itemBox, W, H)}）が、ほかの場所と重ならない範囲（${showRange(slot.limit)}）からはみ出しています。取り込みません`)
      continue
    }
    const over = overflow(result.itemBox, slot.guide, W, H)
    if (over > 1) itemNotes.push(`家具（${showPct(result.itemBox, W, H)}）が、目安の範囲（${showRange(slot.guide)}、ART_GUIDE 4-5-2）より最大 ${over.toFixed(1)}% 大きくなっています（取り込みます）`)
    // 探す範囲の外で大きく変わった所（4分の1に縮めた絵で）
    const q = 4
    const outside = changesOutside(
      await readPlanes(roomBaseFile, Math.round(W / q)),
      await readPlanes(file, Math.round(W / q)),
      { x0: search.x0 / q, y0: search.y0 / q, x1: search.x1 / q, y1: search.y1 / q },
      { shift: 1, seed: params.seed },
      150,
    )
    for (const r of outside) itemNotes.push(`探す範囲の外（${showPct({ x0: r.x0 * q, y0: r.y0 * q, x1: r.x1 * q, y1: r.y1 * q }, W, H)}）も変わっています（家具以外が描き変わっていないか、見てください）`)
    for (const n of itemNotes) say(`  ！ ${n}`)

    // 部屋の背景と同じ縮め方で、ちょうど整数の画素になる所まで範囲を広げる（重ねたときに部屋の絵とずれないように）
    const box = alignedBox(result.box, W, H, config.backgroundWidth)
    const scale = config.backgroundWidth / W
    const outW = Math.round((box.x1 - box.x0) * scale)
    const outH = Math.round((box.y1 - box.y0) * scale)
    const layer = async (data: Uint8ClampedArray, channels: 3 | 4, fill: number[], name: string) => {
      const padded = padLayer(data, result.box, box, channels, fill)
      const pipeline = sharp(Buffer.from(padded.buffer, padded.byteOffset, padded.length), { raw: { width: box.x1 - box.x0, height: box.y1 - box.y0, channels } }).resize({
        width: outW,
        height: outH,
        fit: 'fill',
      })
      return writeWebp(pipeline, `room/${name}.webp`)
    }
    const entry: RoomCutAsset = {
      box: pctOf(box, W, H),
      itemBox: pctOf(result.itemBox, W, H),
      item: await layer(result.item, 4, [0, 0, 0, 0], key),
      shadow: result.shadow === null ? null : await layer(result.shadow, 3, [255, 255, 255], `${key}_shadow`),
      glow: result.glow === null ? null : await layer(result.glow, 3, [0, 0, 0], `${key}_glow`),
    }
    manifest.roomFurniture[key] = entry
    const prefixed = itemNotes.map((n) => `room_${key}：${n}`)
    notes.push(...prefixed)
    mkdirSync(cutCacheDir, { recursive: true })
    writeFileSync(cacheFile, JSON.stringify({ hash, entry, messages, notes: prefixed } satisfies CutCache))
  }
}

for (const c of config.cg) {
  console.log(`一枚絵：${c.id}（${c.file}）`)
  const file = inputPath(c.file)
  if (file === null) continue
  manifest.cg[c.id] = await writeWebp(sharp(file).resize({ width: config.backgroundWidth, withoutEnlargement: true }), `cg/${c.id}.webp`)
}

for (const b of config.books) {
  console.log(`絵本の絵：${b.id}（${b.file}）`)
  const file = inputPath(b.file)
  if (file === null) continue
  manifest.books[b.id] = await writeWebp(sharp(file).resize({ width: config.bookWidth, withoutEnlargement: true }), `books/${b.id}.webp`)
}

for (const s of config.cellSheets) {
  console.log(`${s.kind === 'menu' ? 'メニューの絵' : '説明の図の絵'}：${s.keys.map((k) => k ?? '（使わない）').join('・')}（${s.file}）`)
  const file = inputPath(s.file)
  if (file === null) continue
  const sheet = await readRgba(file)
  const boxes = findCellFrames(sheet, s.rows, s.cols, s.inset)
  for (const [i, key] of s.keys.entries()) {
    const box = boxes[i]
    if (box === undefined || key === null) continue
    const area = { left: box.x0, top: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0 }
    if (s.kind === 'menu') {
      // メニューの品物は正方形のカードとして使う（短いほうの辺に合わせて、真ん中を切り出す）
      const side = Math.min(area.width, area.height)
      const square = { left: area.left + Math.floor((area.width - side) / 2), top: area.top + Math.floor((area.height - side) / 2), width: side, height: side }
      manifest.menu[key] = await writeWebp(sharp(file).extract(square).resize({ width: config.menuSize, height: config.menuSize }), `menu/${key}.webp`)
    } else {
      manifest.figures[key] = await writeWebp(sharp(file).extract(area).resize({ width: config.figureWidth, withoutEnlargement: true }), `fig/${key}.webp`)
    }
  }
}

for (const f of config.figures) {
  console.log(`説明の図の絵：${f.id}（${f.file}）`)
  const file = inputPath(f.file)
  if (file === null) continue
  manifest.figures[f.id] = await writeWebp(sharp(file).resize({ width: config.figureWidth, withoutEnlargement: true }), `fig/${f.id}.webp`)
}

for (const { id, file: name } of config.maps) {
  console.log(`マップ（${id}：${name}）`)
  const file = inputPath(name)
  if (file === null) continue
  const full = await writeWebp(sharp(file).resize({ width: config.mapWidth }), `map/${id}.webp`)
  // 小さい絵：タイトル画面で先に出し、元の絵が読めたら切り替える（Phase 6 区切り3。遅い回線で背景が早く出るように）
  const small = await writeWebp(sharp(file).resize({ width: config.mapSmallWidth }), `map/${id}_small.webp`, config.mapSmallQuality)
  manifest.maps[id] = { ...full, small }
}

if (notes.length > 0) {
  console.warn('\n見てほしいこと：')
  for (const n of notes) console.warn(`  ！ ${n}`)
}

const manifestPath = join(root, config.manifest)
mkdirSync(dirname(manifestPath), { recursive: true })
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
console.log(`画像の一覧：${config.manifest}`)
