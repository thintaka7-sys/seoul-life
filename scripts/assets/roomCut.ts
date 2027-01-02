// 部屋の絵に家具を1つ描き込んだ絵（room_キー）と、元の部屋の絵（bg_home_room）の差から、
// 家具（ふつうに重ねる）・影（乗算で重ねる）・光（スクリーンで重ねる）を切り出す（docs/PHASE4_HOME_PLAN.md 2-6）。
// 画素の配列だけを扱う純粋な関数にして、小さな画像でテストできるようにする。ファイルの読み書きは build.ts（sharp）で行う。
//
// 流れ：
//  1. 色のずれを合わせる（Gemini は絵全体の色を少し変えることがある）
//  2. 差を測る。元の絵の数px の範囲の色に収まる変化は差にしない（線を描き直したずれを拾わないため）
//  3. 家具：新しく描かれた輪郭線で囲まれた所（この絵柄では、家具には輪郭線があり、影・光にはない）
//  4. 家具でない所のうち、暗くなった所は影、明るくなった所は光
//  5. 縁をなめらかにし、半透明の所の色は、下の部屋（影・光を重ねたもの）との混ざりを外して求める

/** 1画素3つの値（R, G, B）を、色ごとの面に分けたもの（値は 0〜255） */
export interface RGBPlanes {
  width: number
  height: number
  planes: [Float32Array, Float32Array, Float32Array]
}

/** 画素の範囲（x0 ≤ x < x1、y0 ≤ y < y1） */
export interface PxRect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** 多角形（元の絵の画素の点 [x, y] を3つ以上。画素の中心が中にあるかで決める） */
export interface PxPolygon {
  points: readonly (readonly [number, number])[]
}

/** 家具ごとの設定 fill の1つ：長方形（範囲の中で、元の部屋と違う所を家具にする）か、多角形（中をすべて家具にする） */
export type FillArea = PxRect | PxPolygon

export const isPolygon = (f: FillArea): f is PxPolygon => 'points' in f

/**
 * 多角形の中の画素を 1 にした、rect の大きさの印（偶奇の規則。画素の中心 (x+0.5, y+0.5) で決める。中心が左の辺の上なら中、右の辺の上なら外）。
 * 家具ごとの設定 fill の多角形に使う（Phase 10 区切り6 の直し。白い天板が白いカーテンにかかる所は、差では形がとれないため）
 */
export function polygonMask(points: PxPolygon['points'], rect: PxRect): Uint8Array {
  const w = rect.x1 - rect.x0
  const h = rect.y1 - rect.y0
  const out = new Uint8Array(Math.max(0, w * h))
  const n = points.length
  for (let y = 0; y < h; y++) {
    const py = rect.y0 + y + 0.5
    const xs: number[] = []
    for (let i = 0; i < n; i++) {
      const a = points[i]
      const b = points[(i + 1) % n]
      if (a === undefined || b === undefined) continue
      if (a[1] <= py === b[1] <= py) continue
      xs.push(a[0] + ((py - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    }
    xs.sort((p, q) => p - q)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k] ?? 0) - 0.5 - rect.x0))
      const to = Math.min(w - 1, Math.ceil((xs[k + 1] ?? 0) - 0.5 - rect.x0) - 1)
      for (let x = from; x <= to; x++) out[y * w + x] = 1
    }
  }
  return out
}

/**
 * 多角形の中の画素の不透明さを、かけらの直しの前（orig）に戻す。多角形は「ここは家具」と決めた所なので、
 * 布団・カーテンのかけらの直し（元の部屋と色の近い所を透明にする）で削らない（白い天板の縁が白いカーテンの上で削られたため。Phase 10 区切り6 の直し）。
 * item・orig は box の大きさの RGBA。新しい配列と、戻した画素の数を返す
 */
export function restoreInsidePolygons(item: Uint8ClampedArray, orig: Uint8ClampedArray, box: PxRect, polygons: readonly PxPolygon[]): { item: Uint8ClampedArray; restored: number } {
  const out = Uint8ClampedArray.from(item)
  let restored = 0
  for (const p of polygons) {
    const mask = polygonMask(p.points, box)
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || out[i * 4 + 3] === orig[i * 4 + 3]) continue
      out[i * 4 + 3] = orig[i * 4 + 3] ?? 0
      restored++
    }
  }
  return { item: out, restored }
}

export interface RoomCutParams {
  /** 線が数px ずれただけの変化は無視する（元の絵の、この半径の範囲の色に収まれば差なし） */
  shift: number
  /** これより小さい差は無視（JPEG・描き直しのゆらぎ） */
  noise: number
  /** これより大きい差のかたまりから広げる */
  seed: number
  /** これより小さいかたまりは捨てる（px） */
  minArea: number
  /** 輪郭線：まわりよりこれだけ暗い細い線 */
  line: number
  /** 家具の縁をなめらかにする（px） */
  feather: number
  /** まわりのこれ以上が家具・線なら、家具の面とみなす（輪郭線のすき間で、外の影とつながった面を戻す） */
  enclosed: number
  /** 家具の中の、これより小さい穴は埋める（px） */
  smallHole: number
  /** 光：明るくなった量のなめらかさ（これより細かく変わる所は、光ではなく家具の面とみなす） */
  lightSmooth: number
  /** 家具のかたまりのうち、光の中にある所・元の絵の線の所が、これより多ければ家具にしない */
  foreign: number
  /**
   * 影の色みを残す量（CSS の saturate と同じ計算。1 でそのまま、0 で灰色）。Gemini が描いた影の色（日なたの床 → 影の床の色の割合）は、
   * 白いラグなど、ほかの色の物の上に落ちると赤みがかって見えるため、半分にする（2026-11-29 に決定）
   */
  shadowSaturate: number
  /** 光の色みを残す量（shadowSaturate と同じ計算）。湯気が白いラグの上で水色に見えたため、半分にする（2026-11-29 に決定） */
  glowSaturate: number
}

export const DEFAULT_ROOM_CUT: RoomCutParams = { shift: 2, noise: 12, seed: 35, minArea: 600, line: 28, feather: 1.2, enclosed: 0.6, smallHole: 300, lightSmooth: 0.05, foreign: 0.6, shadowSaturate: 0.5, glowSaturate: 0.5 }

export interface RoomCutResult {
  /** 切り出した範囲（元の絵の画素）。家具・影・光の3枚とも、この範囲の大きさ */
  box: PxRect
  /** 家具（RGBA。ふつうに重ねる） */
  item: Uint8ClampedArray
  /** 影（RGB。乗算で重ねる。白＝変えない）。影がなければ null */
  shadow: Uint8ClampedArray | null
  /** 光（RGB。スクリーンで重ねる。黒＝変えない）。光がなければ null */
  glow: Uint8ClampedArray | null
  /** 家具そのものの範囲（元の絵の画素）。家具が見つからなければ null */
  itemBox: PxRect | null
  /** 変わった所が、探す範囲の端（絵の端は除く）に触れている：探す範囲の外まで続いていて、切れている */
  touchesSearchEdge: boolean
  /** 元の部屋に重ね直したときの、描き込んだ絵との差（切り出した範囲の平均。0〜255） */
  error: number
  /** 分け方の確認用（RGB。探した範囲の全体。赤＝家具、青＝影、黄＝光、緑＝新しい輪郭線） */
  debug: { rect: PxRect; data: Uint8ClampedArray }
  pixels: { item: number; shadow: number; glow: number }
}

// ---------- 小さな道具（面・マスク） ----------

const LUMA = [0.299, 0.587, 0.114] as const
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

/** 1行（または1列）を、端の値をくり返してぼかす。src の off から step おきに n 個 */
function blurLine(src: Float32Array, off: number, step: number, n: number, k: Float32Array, r: number, buf: Float32Array, out: Float32Array): void {
  for (let i = 0; i < n; i++) buf[i + r] = src[off + i * step] as number
  const first = buf[r] as number
  const last = buf[r + n - 1] as number
  for (let i = 0; i < r; i++) {
    buf[i] = first
    buf[r + n + i] = last
  }
  for (let i = 0; i < n; i++) {
    let acc = 0
    for (let j = 0; j <= 2 * r; j++) acc += (k[j] as number) * (buf[i + j] as number)
    out[off + i * step] = acc
  }
}

/** ガウスぼかし（縦横に分けて。端は端の値をくり返す） */
export function gaussianBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma <= 0) return Float32Array.from(src)
  const r = Math.max(1, Math.ceil(sigma * 3))
  const k = new Float32Array(2 * r + 1)
  let sum = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma))
    k[i + r] = v
    sum += v
  }
  for (let i = 0; i < k.length; i++) k[i] = (k[i] as number) / sum
  const buf = new Float32Array(Math.max(w, h) + 2 * r)
  const tmp = new Float32Array(w * h)
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) blurLine(src, y * w, 1, w, k, r, buf, tmp)
  // 縦は、行ごとにまとめて足す（メモリを順に読むため）
  for (let y = 0; y < h; y++) {
    const o = y * w
    for (let j = -r; j <= r; j++) {
      const kj = k[j + r] as number
      const yy = y + j < 0 ? 0 : y + j > h - 1 ? h - 1 : y + j
      const s = yy * w
      for (let x = 0; x < w; x++) out[o + x] = (out[o + x] as number) + kj * (tmp[s + x] as number)
    }
  }
  return out
}

/** 1行（または1列）の、半径 r の範囲の最小・最大 */
function rankLine(src: Float32Array, off: number, step: number, n: number, r: number, isMin: boolean, buf: Float32Array, out: Float32Array): void {
  for (let i = 0; i < n; i++) buf[i] = src[off + i * step] as number
  for (let i = 0; i < n; i++) {
    const a = i - r < 0 ? 0 : i - r
    const b = i + r > n - 1 ? n - 1 : i + r
    let v = buf[a] as number
    if (isMin) {
      for (let j = a + 1; j <= b; j++) {
        const u = buf[j] as number
        if (u < v) v = u
      }
    } else {
      for (let j = a + 1; j <= b; j++) {
        const u = buf[j] as number
        if (u > v) v = u
      }
    }
    out[off + i * step] = v
  }
}

/** 正方形（1辺 2r+1）の範囲の最小（min）・最大（max） */
export function rankFilter(src: Float32Array, w: number, h: number, r: number, mode: 'min' | 'max'): Float32Array {
  const isMin = mode === 'min'
  const buf = new Float32Array(Math.max(w, h))
  const tmp = new Float32Array(w * h)
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) rankLine(src, y * w, 1, w, r, isMin, buf, tmp)
  // 縦は、行ごとにまとめて比べる（メモリを順に読むため）
  for (let y = 0; y < h; y++) {
    const o = y * w
    out.set(tmp.subarray((y - r < 0 ? 0 : y - r) * w, (y - r < 0 ? 0 : y - r) * w + w), o)
    for (let yy = Math.max(0, y - r) + 1; yy <= Math.min(h - 1, y + r); yy++) {
      const s = yy * w
      if (isMin) {
        for (let x = 0; x < w; x++) if ((tmp[s + x] as number) < (out[o + x] as number)) out[o + x] = tmp[s + x] as number
      } else {
        for (let x = 0; x < w; x++) if ((tmp[s + x] as number) > (out[o + x] as number)) out[o + x] = tmp[s + x] as number
      }
    }
  }
  return out
}

/** 細い暗い線（ブラックハット：閉じた絵 − 絵 が threshold を超える所） */
export function darkLines(gray: Float32Array, w: number, h: number, r: number, threshold: number): Uint8Array {
  const closed = rankFilter(rankFilter(gray, w, h, r, 'max'), w, h, r, 'min')
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = (closed[i] ?? 0) - (gray[i] ?? 0) > threshold ? 1 : 0
  return out
}

/** 1次元の距離の2乗（Felzenszwalb・Huttenlocher） */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s: number
    for (;;) {
      const vk = v[k] ?? 0
      s = ((f[q] ?? 0) + q * q - ((f[vk] ?? 0) + vk * vk)) / (2 * q - 2 * vk)
      if (s <= (z[k] ?? 0) && k > 0) k--
      else break
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while ((z[k + 1] ?? 0) < q) k++
    const vk = v[k] ?? 0
    d[q] = (q - vk) * (q - vk) + (f[vk] ?? 0)
  }
}

/** マスクの立っている画素までの距離の2乗（立っている画素がなければ大きな数） */
export function distanceSq(mask: Uint8Array, w: number, h: number): Float64Array {
  const INF = 1e12
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const d = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  const out = new Float64Array(w * h)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = mask[y * w + x] ? 0 : INF
    edt1d(f, h, d, v, z)
    for (let y = 0; y < h; y++) out[y * w + x] = d[y] ?? INF
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = out[y * w + x] ?? INF
    edt1d(f, w, d, v, z)
    for (let x = 0; x < w; x++) out[y * w + x] = d[x] ?? INF
  }
  return out
}

/** 半径 r の円で太らせる */
export function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const d = distanceSq(mask, w, h)
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = (d[i] ?? Infinity) <= r * r ? 1 : 0
  return out
}

/** 半径 r の円でやせさせる（絵の端からはやせさせない） */
export function erode(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const inv = new Uint8Array(w * h)
  for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1
  const d = distanceSq(inv, w, h)
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = mask[i] && (d[i] ?? Infinity) > r * r ? 1 : 0
  return out
}

/** 閉じる（太らせてからやせさせる：小さなすき間をふさぐ） */
export function closeMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  return erode(dilate(mask, w, h, r), w, h, r)
}

export interface Components {
  labels: Int32Array
  /** ラベルごと（0 は使わない）：画素の数・囲む範囲 */
  stats: { area: number; x0: number; y0: number; x1: number; y1: number }[]
}

/** つながった所ごとにラベルを付ける（conn：4 か 8） */
export function components(mask: Uint8Array, w: number, h: number, conn: 4 | 8): Components {
  const labels = new Int32Array(w * h)
  const stats: Components['stats'] = [{ area: 0, x0: 0, y0: 0, x1: 0, y1: 0 }]
  const stack = new Int32Array(w * h)
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || labels[start]) continue
    const id = stats.length
    const s = { area: 0, x0: w, y0: h, x1: 0, y1: 0 }
    let top = 0
    stack[top++] = start
    labels[start] = id
    while (top > 0) {
      const p = stack[--top] ?? 0
      const x = p % w
      const y = (p - x) / w
      s.area++
      if (x < s.x0) s.x0 = x
      if (y < s.y0) s.y0 = y
      if (x + 1 > s.x1) s.x1 = x + 1
      if (y + 1 > s.y1) s.y1 = y + 1
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || (conn === 4 && dx !== 0 && dy !== 0)) continue
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const q = ny * w + nx
          if (mask[q] && !labels[q]) {
            labels[q] = id
            stack[top++] = q
          }
        }
      }
    }
    stats.push(s)
  }
  return { labels, stats }
}

/** keep が true を返す、つながった所だけを残す */
function keepComponents(mask: Uint8Array, w: number, h: number, conn: 4 | 8, keep: (id: number, area: number) => boolean): Uint8Array {
  const { labels, stats } = components(mask, w, h, conn)
  const ok = stats.map((s, id) => id > 0 && keep(id, s.area))
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = ok[labels[i] ?? 0] ? 1 : 0
  return out
}

/** 囲まれた穴を埋める（絵の端につながる所は埋めない）。maxArea を渡すと、それより大きい穴は埋めない（端につながっていても、小さければ埋める） */
export function fillHoles(mask: Uint8Array, w: number, h: number, maxArea = Infinity): Uint8Array {
  const inv = new Uint8Array(w * h)
  for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1
  const { labels, stats } = components(inv, w, h, 4)
  const border = new Set<number>()
  if (maxArea === Infinity) {
    for (let x = 0; x < w; x++) border.add(labels[x] ?? 0).add(labels[(h - 1) * w + x] ?? 0)
    for (let y = 0; y < h; y++) border.add(labels[y * w] ?? 0).add(labels[y * w + w - 1] ?? 0)
  }
  const fill = stats.map((s, id) => id > 0 && !border.has(id) && s.area <= maxArea)
  const out = Uint8Array.from(mask)
  for (let i = 0; i < out.length; i++) if (fill[labels[i] ?? 0]) out[i] = 1
  return out
}

function and(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = a[i] && b[i] ? 1 : 0
  return out
}
function or(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = a[i] || b[i] ? 1 : 0
  return out
}
function not(a: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = a[i] ? 0 : 1
  return out
}
const toFloat = (a: Uint8Array) => Float32Array.from(a)

/** 色ごとに a·x + b で合わせる（最小二乗）。合わせられなければ そのまま */
function fitLinear(xs: Float32Array, ys: Float32Array, sel: Uint8Array): [number, number] {
  let n = 0
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < xs.length; i++) {
    if (!sel[i]) continue
    const x = xs[i] ?? 0
    const y = ys[i] ?? 0
    n++
    sx += x
    sy += y
    sxx += x * x
    sxy += x * y
  }
  const den = n * sxx - sx * sx
  if (n < 100 || Math.abs(den) < 1e-6) return [1, 0]
  const a = (n * sxy - sx * sy) / den
  return [a, (sy - a * sx) / n]
}

function crop(src: RGBPlanes, r: PxRect): RGBPlanes {
  const w = r.x1 - r.x0
  const h = r.y1 - r.y0
  const planes = src.planes.map((p) => {
    const out = new Float32Array(w * h)
    for (let y = 0; y < h; y++) out.set(p.subarray((r.y0 + y) * src.width + r.x0, (r.y0 + y) * src.width + r.x1), y * w)
    return out
  }) as RGBPlanes['planes']
  return { width: w, height: h, planes }
}

function luma(p: RGBPlanes['planes']): Float32Array {
  const out = new Float32Array(p[0].length)
  for (let i = 0; i < out.length; i++) out[i] = LUMA[0] * (p[0][i] ?? 0) + LUMA[1] * (p[1][i] ?? 0) + LUMA[2] * (p[2][i] ?? 0)
  return out
}

/** RGBA（1画素4バイト）の画像を、色ごとの面にする */
export function toPlanes(width: number, height: number, data: Uint8ClampedArray | Uint8Array, channels = 4): RGBPlanes {
  const n = width * height
  const planes: RGBPlanes['planes'] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < n; i++) {
    planes[0][i] = data[i * channels] ?? 0
    planes[1][i] = data[i * channels + 1] ?? 0
    planes[2][i] = data[i * channels + 2] ?? 0
  }
  return { width, height, planes }
}

/** 色みを k だけ残す（CSS の saturate と同じ行列。値は 0〜1。そのまま書き換える） */
function saturatePlanes(planes: RGBPlanes['planes'], k: number): void {
  const [pr, pg, pb] = planes
  for (let i = 0; i < pr.length; i++) {
    const r = pr[i] ?? 0
    const g = pg[i] ?? 0
    const b = pb[i] ?? 0
    pr[i] = clamp((0.213 + 0.787 * k) * r + (0.715 - 0.715 * k) * g + (0.072 - 0.072 * k) * b, 0, 1)
    pg[i] = clamp((0.213 - 0.213 * k) * r + (0.715 + 0.285 * k) * g + (0.072 - 0.072 * k) * b, 0, 1)
    pb[i] = clamp((0.213 - 0.213 * k) * r + (0.715 - 0.715 * k) * g + (0.072 + 0.928 * k) * b, 0, 1)
  }
}

// ---------- 切り出し ----------

/**
 * base（元の部屋の絵）と drawn（家具を描き込んだ絵）の差から、search の範囲で家具・影・光を切り出す。
 * 2枚は同じ大きさで、ずれていないこと（呼ぶ前に確かめる）。変わった所がなければ null。
 * fill（元の絵の画素の範囲か多角形）：家具の色が元の部屋とほぼ同じで、穴や途切れになる所を埋める範囲（家具ごとの設定。下の 3c）
 */
export function cutRoomItem(base: RGBPlanes, drawn: RGBPlanes, search: PxRect, params: RoomCutParams = DEFAULT_ROOM_CUT, fill: readonly FillArea[] = []): RoomCutResult | null {
  const P = params
  const M = 32
  const work: PxRect = { x0: Math.max(0, search.x0 - M), y0: Math.max(0, search.y0 - M), x1: Math.min(base.width, search.x1 + M), y1: Math.min(base.height, search.y1 + M) }
  const W = work.x1 - work.x0
  const H = work.y1 - work.y0
  const N = W * H
  const bg = crop(base, work).planes
  const raw = crop(drawn, work).planes
  const roi = new Uint8Array(N)
  for (let y = search.y0; y < search.y1; y++) for (let x = search.x0; x < search.x1; x++) roi[(y - work.y0) * W + (x - work.x0)] = 1

  // 1) 色のずれを合わせる（差の小さい所で）
  const sel = new Uint8Array(N)
  for (let i = 0; i < N; i++) sel[i] = Math.max(Math.abs((raw[0][i] ?? 0) - (bg[0][i] ?? 0)), Math.abs((raw[1][i] ?? 0) - (bg[1][i] ?? 0)), Math.abs((raw[2][i] ?? 0) - (bg[2][i] ?? 0))) < 20 ? 1 : 0
  const im = raw.map((p, c) => {
    const [a, b] = fitLinear(p, bg[c] ?? p, sel)
    return p.map((v) => clamp(v * a + b, 0, 255))
  }) as RGBPlanes['planes']

  // 2) 差：元の絵の近くの色の範囲から、どれだけ外れたか（線のずれは差にならない）
  const lo = bg.map((p) => rankFilter(p, W, H, P.shift, 'min'))
  const hi = bg.map((p) => rankFilter(p, W, H, P.shift, 'max'))
  const dRaw = new Float32Array(N)
  const dPlainRaw = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    let d = 0
    let dp = 0
    for (let c = 0; c < 3; c++) {
      const v = im[c]?.[i] ?? 0
      d = Math.max(d, (lo[c]?.[i] ?? 0) - v, v - (hi[c]?.[i] ?? 0))
      dp = Math.max(dp, Math.abs(v - (bg[c]?.[i] ?? 0)))
    }
    dRaw[i] = d
    dPlainRaw[i] = dp
  }
  const d = gaussianBlur(dRaw, W, H, 1.2)
  const dplain = gaussianBlur(dPlainRaw, W, H, 1.2)
  const above = (t: number) => {
    const m = new Uint8Array(N)
    for (let i = 0; i < N; i++) m[i] = (d[i] ?? 0) > t && roi[i] ? 1 : 0
    return m
  }
  const seed = erode(above(P.seed), W, H, 3)
  const cand = keepComponents(above(P.noise), W, H, 8, (_, area) => area >= P.minArea)
  const candLab = components(cand, W, H, 8)
  const seeded = new Set<number>()
  for (let i = 0; i < N; i++) if (seed[i] && candLab.labels[i]) seeded.add(candLab.labels[i] ?? 0)
  const changed = new Uint8Array(N)
  for (let i = 0; i < N; i++) changed[i] = seeded.has(candLab.labels[i] ?? 0) ? 1 : 0
  if (!changed.some((v) => v)) return null
  const near = dilate(changed, W, H, 4)

  // 3) 家具：新しく描かれた輪郭線で囲まれた所
  const Lim = luma(im)
  const Lbg = luma(bg)
  const linesIm = darkLines(Lim, W, H, 4, P.line)
  const linesBg = dilate(darkLines(Lbg, W, H, 4, P.line), W, H, 3)
  const newline = and(and(linesIm, not(linesBg)), near)
  // 光（明るくなっただけで、なめらかな所。ランプのまわりの壁・湯気）の中にある元の絵の線は、囲む線に使わない
  const gl = new Float32Array(N)
  for (let i = 0; i < N; i++) gl[i] = ((Lim[i] ?? 0) - (Lbg[i] ?? 0)) / Math.max(255 - (Lbg[i] ?? 0), 1)
  const glSmooth = gaussianBlur(gl, W, H, 6)
  const rough = gaussianBlur(
    gl.map((v, i) => Math.abs(v - (glSmooth[i] ?? 0))),
    W,
    H,
    2,
  )
  const lightlike = new Uint8Array(N)
  for (let i = 0; i < N; i++) lightlike[i] = changed[i] && (Lim[i] ?? 0) > (Lbg[i] ?? 0) + 4 && (rough[i] ?? 1) < P.lightSmooth ? 1 : 0
  const lightArea = closeMask(lightlike, W, H, 4)
  // 囲む線：新しい線と、変わった所に接する元の絵の線（冷蔵庫の縁・ベッドの縁など、家具が後ろに隠れる所）
  const shell = closeMask(or(newline, and(and(linesIm, near), not(lightArea))), W, H, 6)
  let obj = and(fillHoles(shell, W, H), near)
  // 家具の中で輪郭線のない広い面も、変わっていれば家具
  obj = and(fillHoles(closeMask(or(obj, and(changed, dilate(obj, W, H, 2))), W, H, 4), W, H), near)
  obj = keepComponents(obj, W, H, 8, (_, area) => area >= P.minArea)

  // 3b) 輪郭線のすき間で外の影とつながった家具の面を戻す：線で区切ったかたまりごとに、まわりの大部分が家具・線なら家具にする
  const solid = or(obj, shell)
  const rest = and(and(changed, not(obj)), not(dilate(shell, W, H, 1)))
  const restLab = components(rest, W, H, 4)
  for (let id = 1; id < restLab.stats.length; id++) {
    const s = restLab.stats[id]
    if (s === undefined || s.area < 30) continue
    const bx0 = Math.max(0, s.x0 - 4)
    const by0 = Math.max(0, s.y0 - 4)
    const bw = Math.min(W, s.x1 + 4) - bx0
    const bh = Math.min(H, s.y1 + 4) - by0
    const local = new Uint8Array(bw * bh)
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) local[y * bw + x] = restLab.labels[(by0 + y) * W + bx0 + x] === id ? 1 : 0
    const dist = distanceSq(local, bw, bh)
    let ring = 0
    let solidRing = 0
    for (let i = 0; i < local.length; i++) {
      const dv = dist[i] ?? Infinity
      if (local[i] || dv > 9) continue
      ring++
      const x = i % bw
      const y = (i - x) / bw
      if (solid[(by0 + y) * W + bx0 + x]) solidRing++
    }
    if (ring > 0 && solidRing / ring > P.enclosed) {
      for (let i = 0; i < local.length; i++) {
        if (!local[i]) continue
        const x = i % bw
        const y = (i - x) / bw
        obj[(by0 + y) * W + bx0 + x] = 1
      }
    }
  }
  obj = and(fillHoles(closeMask(obj, W, H, 2), W, H), near)
  // 囲むのに使った元の絵の線のうち、変わっていない所は外す（家具の外側に付いた、カーテンの縁などの線）
  const same = new Uint8Array(N)
  for (let i = 0; i < N; i++) same[i] = (d[i] ?? 0) < P.noise && linesBg[i] ? 1 : 0
  const outer = and(obj, not(erode(and(obj, not(same)), W, H, 2)))
  obj = and(obj, not(and(same, outer)))
  obj = keepComponents(obj, W, H, 8, (_, area) => area >= P.minArea)
  // 線のずれを許した差では、元の絵の線の上が「変わっていない」になり、家具に細い穴が開く。家具の形の中は、ふつうの差で判定し直す
  const hull = closeMask(obj, W, H, 6)
  for (let i = 0; i < N; i++) if (hull[i] && (dplain[i] ?? 0) > P.noise) obj[i] = 1
  obj = fillHoles(obj, W, H, P.smallHole)
  // 3c) 埋める範囲（家具ごとの設定 fill）：家具の色が元の部屋とほぼ同じ所は「変わっていない」とされ、穴や途切れになる
  // （机のいすの座面が床と同じ色、灯ろうの支柱が巾木と同じ色）。範囲の中では、元の部屋と違う所を家具にし、
  // 範囲にすっかり収まる、家具に囲まれた穴を埋める。範囲の外は変えない（脚の間など、本当に向こうが見える所を残すため）
  // 多角形のときは、中をすべて家具にする（縁の線をたどって形を決めた所。白い天板が白いカーテンにかかるときなど。Phase 10 区切り6 の直し）
  for (const f of fill) {
    if (isPolygon(f)) {
      const mask = polygonMask(f.points, work)
      for (let i = 0; i < N; i++) if (mask[i]) obj[i] = 1
      continue
    }
    const fx0 = clamp(f.x0 - work.x0, 0, W)
    const fy0 = clamp(f.y0 - work.y0, 0, H)
    const fx1 = clamp(f.x1 - work.x0, 0, W)
    const fy1 = clamp(f.y1 - work.y0, 0, H)
    for (let y = fy0; y < fy1; y++) for (let x = fx0; x < fx1; x++) if ((dplain[y * W + x] ?? 0) > P.noise) obj[y * W + x] = 1
    const holes = and(fillHoles(obj, W, H), not(obj))
    const lab = components(holes, W, H, 4)
    for (let id = 1; id < lab.stats.length; id++) {
      const s = lab.stats[id]
      if (s === undefined || s.x0 < fx0 || s.y0 < fy0 || s.x1 > fx1 || s.y1 > fy1) continue
      for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) if (lab.labels[y * W + x] === id) obj[y * W + x] = 1
    }
  }
  // 家具でないかたまりを外す：大部分が光の中にある物（光で少し描き直されたカーテンのタッセルなど）・元の絵の線ばかりの物（冷蔵庫の縁など）。
  // いちばん大きなかたまりの半分以上の物は、家具の本体なので外さない（白くてなめらかな、ふかふかのラグなど）
  const lightNear = dilate(lightArea, W, H, 6)
  const objLab = components(obj, W, H, 8)
  const inLight = new Float64Array(objLab.stats.length)
  const onLines = new Float64Array(objLab.stats.length)
  for (let i = 0; i < N; i++) {
    const id = objLab.labels[i] ?? 0
    if (id === 0) continue
    if (lightNear[i]) inLight[id] = (inLight[id] ?? 0) + 1
    if (linesBg[i]) onLines[id] = (onLines[id] ?? 0) + 1
  }
  const largest = Math.max(0, ...objLab.stats.slice(1).map((s) => s.area))
  const keepObj = objLab.stats.map((s, id) => id > 0 && (s.area >= largest / 2 || ((inLight[id] ?? 0) / s.area <= P.foreign && (onLines[id] ?? 0) / s.area <= P.foreign)))
  for (let i = 0; i < N; i++) obj[i] = keepObj[objLab.labels[i] ?? 0] ? 1 : 0

  // 4) 影：家具でなく、暗くなった所。光：家具でなく、暗くなっていない所
  const shadow = new Uint8Array(N)
  const glow = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    if (!changed[i] || obj[i]) continue
    const k = (Lim[i] ?? 0) / Math.max(Lbg[i] ?? 0, 1)
    if (k < 0.98) shadow[i] = 1
    else glow[i] = 1
  }

  // 5) 影：乗算の値 = im / bg（色ごと、1以下）。家具の縁の下まで少し伸ばす（家具の縁の半透明の所は、影の付いた床の上に重なるため）
  const shadowF = toFloat(shadow)
  const den = gaussianBlur(shadowF, W, H, 3)
  const under = or(shadow, and(and(obj, not(erode(obj, W, H, 4))), dilate(shadow, W, H, 6)))
  const sm = gaussianBlur(toFloat(under), W, H, 2.5)
  const mul = bg.map((b, c) => {
    const ratio = new Float32Array(N)
    for (let i = 0; i < N; i++) ratio[i] = clamp((im[c]?.[i] ?? 0) / Math.max(b[i] ?? 0, 1), 0, 1)
    const fine = gaussianBlur(ratio, W, H, 1.5)
    const num = gaussianBlur(
      ratio.map((v, i) => v * (shadowF[i] ?? 0)),
      W,
      H,
      3,
    )
    const out = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const r = shadow[i] ? (fine[i] ?? 1) : (num[i] ?? 0) / Math.max(den[i] ?? 0, 1e-3)
      out[i] = 1 - (1 - clamp(r, 0, 1)) * (sm[i] ?? 0)
    }
    return out
  })
  // 影の色みを減らす（家具の縁・光の計算も、この影で行う）
  saturatePlanes(mul as RGBPlanes['planes'], P.shadowSaturate)
  // 光：スクリーンの値 G = 1 − (255 − im)/(255 − 影を付けた bg)。縁をなめらかに
  const gm = gaussianBlur(toFloat(glow), W, H, 2.5)
  const G = bg.map((b, c) => {
    const g = new Float32Array(N)
    for (let i = 0; i < N; i++) g[i] = clamp(1 - (255 - (im[c]?.[i] ?? 0)) / Math.max(255 - (b[i] ?? 0) * (mul[c]?.[i] ?? 1), 1), 0, 1)
    const blurred = gaussianBlur(g, W, H, 1.5)
    for (let i = 0; i < N; i++) blurred[i] = obj[i] ? 0 : (blurred[i] ?? 0) * (gm[i] ?? 0)
    return blurred
  })
  // 光の色みを減らす（家具の縁の計算も、この光で行う）
  saturatePlanes(G as RGBPlanes['planes'], P.glowSaturate)

  // 6) 家具の不透明度：縁をなめらかに。半透明の所の色は、下の部屋（影・光を重ねたもの）との混ざりを外して求める
  const aBlur = gaussianBlur(toFloat(obj), W, H, P.feather)
  const alpha = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const a = clamp(((aBlur[i] ?? 0) - 0.1) / 0.8, 0, 1)
    alpha[i] = obj[i] ? Math.max(a, 0.6) : a
  }

  // 7) 切り出す範囲（家具・影・光を囲む）
  let bx0 = W
  let by0 = H
  let bx1 = 0
  let by1 = 0
  for (let i = 0; i < N; i++) {
    const used = (alpha[i] ?? 0) > 0.01 || mul.some((m) => 1 - (m[i] ?? 1) > 0.01) || G.some((g) => (g[i] ?? 0) > 0.01)
    if (!used) continue
    const x = i % W
    const y = (i - x) / W
    if (x < bx0) bx0 = x
    if (y < by0) by0 = y
    if (x + 1 > bx1) bx1 = x + 1
    if (y + 1 > by1) by1 = y + 1
  }
  if (bx1 <= bx0) return null
  const bw = bx1 - bx0
  const bh = by1 - by0
  const item = new Uint8ClampedArray(bw * bh * 4)
  const shadowOut = new Uint8ClampedArray(bw * bh * 3)
  const glowOut = new Uint8ClampedArray(bw * bh * 3)
  let hasShadow = false
  let hasGlow = false
  let err = 0
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const i = (by0 + y) * W + bx0 + x
      const o = y * bw + x
      const a = alpha[i] ?? 0
      for (let c = 0; c < 3; c++) {
        const m = mul[c]?.[i] ?? 1
        const g = G[c]?.[i] ?? 0
        const v = im[c]?.[i] ?? 0
        const underC = 255 - (255 - (bg[c]?.[i] ?? 0) * m) * (1 - g)
        const f = a > 0.98 || a < 1e-3 ? v : clamp((v - (1 - a) * underC) / a, 0, 255)
        item[o * 4 + c] = Math.round(f)
        shadowOut[o * 3 + c] = Math.round(m * 255)
        glowOut[o * 3 + c] = Math.round(g * 255)
        if (m < 0.995) hasShadow = true
        if (g > 0.005) hasGlow = true
        err += Math.abs(underC * (1 - a) + f * a - v) / 3
      }
      item[o * 4 + 3] = Math.round(a * 255)
    }
  }

  let ix0 = W
  let iy0 = H
  let ix1 = 0
  let iy1 = 0
  for (let i = 0; i < N; i++) {
    if (!obj[i]) continue
    const x = i % W
    const y = (i - x) / W
    if (x < ix0) ix0 = x
    if (y < iy0) iy0 = y
    if (x + 1 > ix1) ix1 = x + 1
    if (y + 1 > iy1) iy1 = y + 1
  }

  // 探す範囲の端（絵の端は除く）に、変わった所が触れているか
  let touches = false
  for (let i = 0; i < N && !touches; i++) {
    if (!changed[i]) continue
    const x = i % W + work.x0
    const y = Math.floor(i / W) + work.y0
    const edge = (x - search.x0 < 2 && search.x0 > 0) || (search.x1 - 1 - x < 2 && search.x1 < base.width) || (y - search.y0 < 2 && search.y0 > 0) || (search.y1 - 1 - y < 2 && search.y1 < base.height)
    if (edge) touches = true
  }

  // 確認用の絵：探した範囲（まわりを暗く）、赤＝家具、青＝影、黄＝光、緑＝新しい輪郭線
  const debug = new Uint8ClampedArray(N * 3)
  for (let i = 0; i < N; i++) {
    let rgb: [number, number, number] = [(bg[0][i] ?? 0) * 0.45, (bg[1][i] ?? 0) * 0.45, (bg[2][i] ?? 0) * 0.45]
    if (roi[i]) rgb = [rgb[0] * 0.7 + 50, rgb[1] * 0.7 + 50, rgb[2] * 0.7 + 50]
    if (shadow[i]) rgb = [60, 110, 240]
    if (glow[i]) rgb = [250, 220, 60]
    if (obj[i]) rgb = [230, 60, 60]
    if (newline[i]) rgb = [60, 220, 90]
    debug.set(rgb, i * 3)
  }

  const count = (m: Uint8Array) => m.reduce((s, v) => s + v, 0)
  // ごく小さい影・光（ゆらぎ）は、層を作らない
  const MIN_LAYER = 100
  return {
    box: { x0: work.x0 + bx0, y0: work.y0 + by0, x1: work.x0 + bx1, y1: work.y0 + by1 },
    item,
    shadow: hasShadow && count(shadow) >= MIN_LAYER ? shadowOut : null,
    glow: hasGlow && count(glow) >= MIN_LAYER ? glowOut : null,
    itemBox: ix1 > ix0 ? { x0: work.x0 + ix0, y0: work.y0 + iy0, x1: work.x0 + ix1, y1: work.y0 + iy1 } : null,
    touchesSearchEdge: touches,
    error: err / (bw * bh),
    debug: { rect: work, data: debug },
    pixels: { item: count(obj), shadow: count(shadow), glow: count(glow) },
  }
}

// ---------- 取り込む前の確かめ ----------

/**
 * 2枚のずれ（整数の画素）を測る：r 画素までずらして、差がいちばん小さくなるずれ。
 * 大きな絵は縮めた絵で測る（呼ぶ側で縮める）。返す値は、渡した絵の画素
 */
export function estimateShift(a: Float32Array, b: Float32Array, w: number, h: number, r: number): { dx: number; dy: number } {
  let best = { dx: 0, dy: 0 }
  let bestErr = Infinity
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      let sum = 0
      let n = 0
      for (let y = r; y < h - r; y += 2) {
        for (let x = r; x < w - r; x += 2) {
          sum += Math.abs((a[y * w + x] ?? 0) - (b[(y + dy) * w + x + dx] ?? 0))
          n++
        }
      }
      const e = sum / Math.max(n, 1)
      if (e < bestErr - 1e-9) {
        bestErr = e
        best = { dx, dy }
      }
    }
  }
  return best
}

/**
 * 探す範囲の外で、大きく変わった所（Gemini が家具以外を描き変えていないか）。
 * 線のずれは差にしない。minArea 以上のかたまりを囲む範囲を返す（なければ空）
 */
export function changesOutside(base: RGBPlanes, drawn: RGBPlanes, search: PxRect, params: Pick<RoomCutParams, 'shift' | 'seed'>, minArea: number): PxRect[] {
  const { width: W, height: H } = base
  const N = W * H
  const lo = base.planes.map((p) => rankFilter(p, W, H, params.shift, 'min'))
  const hi = base.planes.map((p) => rankFilter(p, W, H, params.shift, 'max'))
  const mask = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    const x = i % W
    const y = (i - x) / W
    if (x >= search.x0 && x < search.x1 && y >= search.y0 && y < search.y1) continue
    let dv = 0
    for (let c = 0; c < 3; c++) {
      const v = drawn.planes[c]?.[i] ?? 0
      dv = Math.max(dv, (lo[c]?.[i] ?? 0) - v, v - (hi[c]?.[i] ?? 0))
    }
    mask[i] = dv > params.seed ? 1 : 0
  }
  const { stats } = components(erode(mask, W, H, 1), W, H, 8)
  return stats.filter((s, id) => id > 0 && s.area >= minArea).map((s) => ({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }))
}

// ---------- 書き出し ----------

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/**
 * 幅 W の絵を幅 outW に縮めたとき、ちょうど整数の画素になる所まで、範囲を外へ広げる
 * （重ねた家具が、同じように縮めた部屋の絵と画素単位でそろうように）。そろえる間隔が 128 画素を超える場合は広げない
 */
export function alignedBox(r: PxRect, W: number, H: number, outW: number): PxRect {
  const step = W / gcd(W, outW)
  if (step > 128) return { ...r }
  const down = (v: number) => Math.floor(v / step) * step
  const up = (v: number, max: number) => Math.min(max, Math.ceil(v / step) * step)
  return { x0: down(r.x0), y0: down(r.y0), x1: up(r.x1, W), y1: up(r.y1, H) }
}

/** from の範囲の画素を、それを含む to の範囲に置き、まわりを fill で埋める */
export function padLayer(data: Uint8ClampedArray, from: PxRect, to: PxRect, channels: number, fill: readonly number[]): Uint8ClampedArray {
  const fw = from.x1 - from.x0
  const tw = to.x1 - to.x0
  const th = to.y1 - to.y0
  const out = new Uint8ClampedArray(tw * th * channels)
  for (let i = 0; i < tw * th; i++) for (let c = 0; c < channels; c++) out[i * channels + c] = fill[c] ?? 0
  for (let y = from.y0; y < from.y1; y++) {
    const src = (y - from.y0) * fw * channels
    out.set(data.subarray(src, src + fw * channels), ((y - to.y0) * tw + (from.x0 - to.x0)) * channels)
  }
  return out
}

// ---------- 布団・カーテン（部屋の絵に描いてある物を描き替えた重ね絵。GAME_SPEC 6-3「部屋の模様替え」。Phase 10） ----------

export interface CoverCutParams {
  /** これより大きい差（R・G・B のうち、いちばん大きい差。ぼかしたあと）を、描き替えた所とする */
  noise: number
  /** 差をぼかす（px。JPEG のざらつきで、1画素だけ差が出た所を消す） */
  blur: number
  /** これより小さいかたまりは捨てる（px） */
  minArea: number
  /** すき間をふさぐ半径（px）。閉じたあと、輪郭の中の穴は大きさによらず全部うめる */
  close: number
  /** 縁をなめらかにする（px） */
  feather: number
  /** 探す範囲の外で、差が noise を超える画素がこれ（%）より多い絵は、外が元の部屋と同じになっていない（取り込まない） */
  outside: number
}

export const DEFAULT_COVER_CUT: CoverCutParams = { noise: 8, blur: 1, minArea: 1200, close: 10, feather: 1.5, outside: 1 }

export interface CoverCutResult {
  /** 切り出した範囲（元の絵の画素） */
  box: PxRect
  /** 重ね絵（RGBA。ふつうに重ねる）。box の大きさ */
  item: Uint8ClampedArray
  /** 重ね絵の濃さ（0〜1）。box の大きさ。家具のかけらの直しに使う */
  alpha: Float32Array
  /** 描き替えた所が、探す範囲の端（絵の端は除く）に触れている */
  touchesSearchEdge: boolean
  /** 描き替えた所の画素の数 */
  pixels: number
}

/**
 * 閉じる。範囲の端の外は「描き替えていない」として扱う（そのまま閉じると、端の近くの所が端まで広がる）
 */
function closeInside(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const p = r + 1
  const pw = w + 2 * p
  const ph = h + 2 * p
  const padded = new Uint8Array(pw * ph)
  for (let y = 0; y < h; y++) padded.set(mask.subarray(y * w, (y + 1) * w), (y + p) * pw + p)
  const closed = closeMask(padded, pw, ph, r)
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) out.set(closed.subarray((y + p) * pw + p, (y + p) * pw + p + w), y * w)
  return out
}

/**
 * 探す範囲の外で、元の部屋の絵との差（R・G・B のうち、いちばん大きい差）が noise を超える画素の割合（%）。
 * 布団・カーテンの絵は、描き替えた所の外を元の部屋の画素にして届く（ART_GUIDE 4-22）ので、JPEG のざらつきだけならほぼ 0。
 * Gemini の絵を合わせただけの絵（区切り0 の試し）は 5〜12%（Phase 10 区切り1。2026-12-31）
 */
export function coverOutsideDiff(base: RGBPlanes, drawn: RGBPlanes, search: PxRect, noise: number): number {
  let count = 0
  let over = 0
  for (let y = 0; y < base.height; y++) {
    for (let x = 0; x < base.width; x++) {
      if (x >= search.x0 && x < search.x1 && y >= search.y0 && y < search.y1) continue
      const i = y * base.width + x
      count++
      let d = 0
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs((drawn.planes[c as 0 | 1 | 2][i] ?? 0) - (base.planes[c as 0 | 1 | 2][i] ?? 0)))
      if (d > noise) over++
    }
  }
  return count === 0 ? 0 : (over / count) * 100
}

/**
 * base（元の部屋の絵）と drawn（布団かカーテンだけを描き替えた絵）の差から、search の範囲で、描き替えた所を切り出す。
 * 家具（cutRoomItem）とちがい、輪郭線・影・光には分けない：描き替えた所は、描き替えた絵の色のまま、部屋の絵の上に重ねる。
 * 新しい布団・カーテンの輪郭が元より小さいときも、元の物が見えていた所は差になるので、重ね絵がおおう。
 *
 * 描き替えた所の外は元の部屋の画素（ART_GUIDE 4-22。coverOutsideDiff で確かめる）なので、ずれを許さず、色も合わせずに、
 * 小さな差（noise）まで拾う。閉じたあと、輪郭の中の穴は大きさによらず全部うめる（Phase 10 区切り1 の Q2 の A。2026-12-31）。
 * それまでは、家具と同じく数px のずれを許し、穴は小さい物だけうめていた。届いた絵では、しまの布団の灰色のしまが元の布団の影の
 * 灰色に近く「描き替えていない」になり、しまが途切れて元の布団が透けた（描き替えた所の 2〜5% が元のまま見えた）。
 * うめすぎても、描き替えた所の外は元の部屋と同じ画素なので、見た目は変わらない。
 * ふつうの家具の切り出し（cutRoomItem）は変えていない。
 * 2枚は同じ大きさで、ずれていないこと（呼ぶ前に確かめる）。変わった所がなければ null
 */
export function cutCover(base: RGBPlanes, drawn: RGBPlanes, search: PxRect, params: CoverCutParams = DEFAULT_COVER_CUT): CoverCutResult | null {
  const P = params
  const W = search.x1 - search.x0
  const H = search.y1 - search.y0
  const N = W * H
  const bg = crop(base, search).planes
  const im = crop(drawn, search).planes
  const dRaw = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    let d = 0
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs((im[c as 0 | 1 | 2][i] ?? 0) - (bg[c as 0 | 1 | 2][i] ?? 0)))
    dRaw[i] = d
  }
  const d = P.blur > 0 ? gaussianBlur(dRaw, W, H, P.blur) : dRaw
  let mask: Uint8Array = new Uint8Array(N)
  for (let i = 0; i < N; i++) mask[i] = (d[i] ?? 0) > P.noise ? 1 : 0
  // 1画素の点を消し（開く）、すき間をふさいでから（細いしまが別々のかたまりのまま捨てられないように）、小さなかたまりを捨て、穴をうめる
  mask = dilate(erode(mask, W, H, 1), W, H, 1)
  mask = closeInside(mask, W, H, P.close)
  mask = keepComponents(mask, W, H, 8, (_, area) => area >= P.minArea)
  mask = fillHoles(mask, W, H)
  if (!mask.some((v) => v)) return null

  let touches = false
  let pixels = 0
  let x0 = W
  let y0 = H
  let x1 = 0
  let y1 = 0
  const pad = Math.ceil(P.feather * 3)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue
      pixels++
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x + 1)
      y1 = Math.max(y1, y + 1)
      const edge = (x < 2 && search.x0 > 0) || (W - 1 - x < 2 && search.x1 < base.width) || (y < 2 && search.y0 > 0) || (H - 1 - y < 2 && search.y1 < base.height)
      if (edge) touches = true
    }
  }
  x0 = Math.max(0, x0 - pad)
  y0 = Math.max(0, y0 - pad)
  x1 = Math.min(W, x1 + pad)
  y1 = Math.min(H, y1 + pad)
  const soft = P.feather > 0 ? gaussianBlur(toFloat(mask), W, H, P.feather) : toFloat(mask)
  const bw = x1 - x0
  const bh = y1 - y0
  const item = new Uint8ClampedArray(bw * bh * 4)
  const alpha = new Float32Array(bw * bh)
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const i = (y + y0) * W + (x + x0)
      const o = y * bw + x
      // 縁だけがなめらかになる（描き替えた所は、穴を埋めて閉じてあるので、中はほぼ 1）
      const a = clamp(soft[i] ?? 0, 0, 1)
      alpha[o] = a
      item[o * 4] = im[0][i] ?? 0
      item[o * 4 + 1] = im[1][i] ?? 0
      item[o * 4 + 2] = im[2][i] ?? 0
      item[o * 4 + 3] = Math.round(a * 255)
    }
  }
  return { box: { x0: search.x0 + x0, y0: search.y0 + y0, x1: search.x0 + x1, y1: search.y0 + y1 }, item, alpha, touchesSearchEdge: touches, pixels }
}

/**
 * 家具の切り抜きに入っている、元の布団・カーテンのかけらを消す（Phase 10 の計画の Q3）。
 * cover（部屋の絵と同じ大きさ。布団・カーテンの重ね絵の濃さの、いちばん大きい値）が 0.5 を超える所で、
 * 家具の本体が元の部屋とほぼ同じ色（差が threshold 未満）の画素を透明にする。1画素だけの点は消さない（3×3 で開く）。
 * かけらは切り抜きの縁に残った物なので、**切り抜きの外（透明な所・範囲の端）につながっている所だけ**を消す。
 * 家具の輪郭の中に囲まれた所（白い鉢・本の白い所など、たまたま布団・カーテンと同じ色の、本物の家具の部分）は消さない
 * （区切り0 の試しで、勉強机の上の白い鉢の下半分が、白い布団と同じ色で消えていた。2026-12-30）。
 * 最初の布団・カーテンのときは、透明にした所から元の部屋（ほぼ同じ色）が見えるので、見た目はほとんど変わらない。
 * item は box の大きさの RGBA（cutRoomItem の item）。新しい配列と、透明にした画素の数を返す
 */
export function removeCoverFragments(item: Uint8ClampedArray, box: PxRect, base: RGBPlanes, cover: Float32Array, threshold: number): { item: Uint8ClampedArray; removed: number } {
  const w = box.x1 - box.x0
  const h = box.y1 - box.y0
  const kill = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x
      const g = (y + box.y0) * base.width + (x + box.x0)
      if ((cover[g] ?? 0) <= 0.5 || (item[o * 4 + 3] ?? 0) <= 0.05 * 255) continue
      let d = 0
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs((item[o * 4 + c] ?? 0) - (base.planes[c]?.[g] ?? 0)))
      if (d < threshold) kill[o] = 1
    }
  }
  const opened = dilate(erode(kill, w, h, 1), w, h, 1)
  const out = Uint8ClampedArray.from(item)
  // 開いたあとで、もとの印の所だけ（開くと太ることがあるので）
  const cand = new Uint8Array(w * h)
  for (let i = 0; i < cand.length; i++) cand[i] = opened[i] && kill[i] ? 1 : 0
  // 切り抜きの外：透明な所（と範囲の端）を2画素太らせた所。そこにつながるかたまりだけを消す
  const clear = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) clear[y * w + x] = (item[(y * w + x) * 4 + 3] ?? 0) <= 0.05 * 255 || x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0
  const outside = dilate(clear, w, h, 2)
  const { labels, stats } = components(cand, w, h, 8)
  const touches = new Uint8Array(stats.length)
  for (let i = 0; i < cand.length; i++) if (cand[i] && outside[i]) touches[labels[i] ?? 0] = 1
  const sel = new Uint8Array(w * h)
  let removed = 0
  for (let i = 0; i < sel.length; i++) {
    if (cand[i] && touches[labels[i] ?? 0]) {
      sel[i] = 1
      removed++
    }
  }
  if (removed === 0) return { item: out, removed }
  // 縁はなめらかに
  const soft = gaussianBlur(toFloat(sel), w, h, 1)
  for (let i = 0; i < sel.length; i++) {
    const s = sel[i] ? 1 : clamp(soft[i] ?? 0, 0, 1)
    if (s > 0) out[i * 4 + 3] = Math.round((out[i * 4 + 3] ?? 0) * (1 - s))
  }
  return { item: out, removed }
}

/**
 * 布団・カーテンの所で、元の部屋とほぼ同じ画素を、**家具に囲まれた穴でも**透明にする（家具ごとの設定 coverHoles。区切り1 の承認。2026-12-31）。
 * 花びんの花のすき間のように、家具の絵を描き直すときに「家具のほかは元の部屋に戻した」所が、切り出しで穴を埋めて家具に入ると、
 * 新しいカーテンの上に元の白いカーテンが残る。removeCoverFragments は家具の輪郭の中の穴を消さない（本物の白い鉢などを守るため）ので、
 * 元の部屋との差がとても小さい所（threshold 未満。JPEG の分だけ違う所）だけを、つながりを見ずに消す。
 * cover（重ね絵の濃さのいちばん大きい値）が 0.5 を超える所だけ。1画素の点も消す（花のすき間は細いため）。縁はぼかさない（花びらを削らないため）。
 * 最初の布団・カーテンのときは、透明にした所から元の部屋（ほぼ同じ色）が見えるので、見た目は変わらない。新しい配列と、透明にした画素の数を返す
 */
export function clearCoverHoles(item: Uint8ClampedArray, box: PxRect, base: RGBPlanes, cover: Float32Array, threshold: number): { item: Uint8ClampedArray; removed: number } {
  const w = box.x1 - box.x0
  const h = box.y1 - box.y0
  const out = Uint8ClampedArray.from(item)
  let removed = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x
      const g = (y + box.y0) * base.width + (x + box.x0)
      if ((cover[g] ?? 0) <= 0.5 || (out[o * 4 + 3] ?? 0) <= 0.05 * 255) continue
      let d = 0
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs((out[o * 4 + c] ?? 0) - (base.planes[c]?.[g] ?? 0)))
      if (d < threshold) {
        out[o * 4 + 3] = 0
        removed++
      }
    }
  }
  return { item: out, removed }
}

/**
 * 家具ごとに決めた「消す範囲」で、元の布団・カーテンのかけらを消す（区切り0 の承認の A。2026-12-31）。
 * 自動の直し（removeCoverFragments）で消えない、元の部屋と少し違う色のかけら（勉強机の、立てた本とランプのすき間など）に使う。
 * rects（元の絵の画素。部屋の絵の座標）の中で、布団・カーテンの重ね絵の濃さ cover に応じて、家具の本体を透明にする
 * （濃さ 1 の所はすっかり透明、重ね絵の縁では少しだけ）。範囲の外と、重ね絵のない所は変えない（本物の家具を削らないため、範囲の縁はぼかさない）。
 * width は部屋の絵の幅（cover の並び）。新しい配列と、透明にした画素（もとの濃さの半分より多く減らした所）の数を返す
 */
export function eraseCoverRects(item: Uint8ClampedArray, box: PxRect, width: number, cover: Float32Array, rects: PxRect[]): { item: Uint8ClampedArray; removed: number } {
  const w = box.x1 - box.x0
  const out = Uint8ClampedArray.from(item)
  let removed = 0
  for (const r of rects) {
    const x0 = Math.max(r.x0, box.x0)
    const y0 = Math.max(r.y0, box.y0)
    const x1 = Math.min(r.x1, box.x1)
    const y1 = Math.min(r.y1, box.y1)
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const c = clamp(cover[y * width + x] ?? 0, 0, 1)
        if (c <= 0) continue
        const o = ((y - box.y0) * w + (x - box.x0)) * 4 + 3
        const before = out[o] ?? 0
        const after = Math.round(before * (1 - c))
        if (before > 0 && after < before / 2) removed++
        out[o] = after
      }
    }
  }
  return { item: out, removed }
}
