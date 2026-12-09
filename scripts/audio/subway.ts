// 効果音 subway（地下鉄が駅に着いて、扉が開く音。第9章 story_026）を作る。
// OpenGameArt で、電車の扉の音・扉が閉まる前の合図の音を探したが、見つからなかったため（区切り6の計画 Q1 の A）、
// sizzle と同じように、音の部品から作る。約3秒で、次の順に鳴る：
// 1. 電車が減速して止まる（0〜1.6秒）：床下の低い「ゴー」が小さくなり、モーターの「ウィーン」が下がっていく。
//    レールのつなぎ目の「タタン」の間隔が広がり、止まる直前に、ブレーキの小さな「キー」、止まったときの「ガタン」
// 2. 空気の「プシュー」（1.65〜2.3秒）：扉の空気が抜ける音。高めの帯域の雑音が、すっと立ち上がって消える
// 3. 扉が開く（2.3〜3.0秒）：扉がすべる「スー」と、開ききったときの軽い「トン」
// 使い方：node scripts/audio/subway.ts → assets-inbox/audio/sfx/subway.wav（そのあと npm run audio）

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const SECONDS = 3.05
const N = Math.round(RATE * SECONDS)

/** 種を固定した乱数（mulberry32）。作るたびに同じ音になるように */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = seeded(9)
const noise = () => random() * 2 - 1

/** 2次のフィルター（RBJ の式） */
function biquad(kind: 'highpass' | 'lowpass' | 'bandpass', freq: number, q: number) {
  const w = (2 * Math.PI * freq) / RATE
  const alpha = Math.sin(w) / (2 * q)
  const cos = Math.cos(w)
  let b0: number, b1: number, b2: number
  if (kind === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
  else if (kind === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
  else [b0, b1, b2] = [alpha, 0, -alpha]
  const a0 = 1 + alpha
  const a1 = -2 * cos
  const a2 = 1 - alpha
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x: number) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

/** t が from〜to のあいだだけ 0→1→0 になる山（上がり rise 秒・下がり fall 秒） */
function hump(t: number, from: number, to: number, rise: number, fall: number): number {
  if (t < from || t > to) return 0
  return Math.min(1, (t - from) / rise, (to - t) / fall)
}

const out = new Float32Array(N)
const add = (i: number, v: number) => {
  out[i] = (out[i] ?? 0) + v
}

// ---------- 1. 減速して止まる ----------
const STOP = 1.5

// 床下の「ゴー」：低い雑音。止まるまでに小さくなる
const rumbleLp1 = biquad('lowpass', 260, 0.7)
const rumbleLp2 = biquad('lowpass', 260, 0.7)
for (let i = 0; i < N; i++) {
  const t = i / RATE
  const level = t < STOP ? (1 - t / STOP) ** 1.3 : 0
  add(i, rumbleLp2(rumbleLp1(noise())) * 2.2 * level * Math.min(1, t / 0.08))
}

// モーターの「ウィーン」：高さが 620Hz から 170Hz まで下がる（地下鉄の電車らしい音）。倍音を少し足す
let phase = 0
for (let i = 0; i < N; i++) {
  const t = i / RATE
  if (t > STOP) break
  const k = t / STOP
  const freq = 170 + 450 * (1 - k) ** 1.4
  phase += (2 * Math.PI * freq) / RATE
  const level = 0.16 * (1 - k) ** 0.8 * Math.min(1, t / 0.08)
  add(i, level * (Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase)))
}

/** 短い打つ音（低めの雑音の粒）。レールのつなぎ目・止まったときの「ガタン」・扉の「トン」に使う */
function knock(at: number, amp: number, cutoff: number, length: number) {
  const lp1 = biquad('lowpass', cutoff, 0.9)
  const lp2 = biquad('lowpass', cutoff, 0.9)
  const start = Math.round(at * RATE)
  const len = Math.round(length * RATE)
  for (let k = 0; k < len && start + k < N; k++) add(start + k, lp2(lp1(noise())) * amp * 4 * Math.exp(-k / (len / 5)))
}

// レールのつなぎ目の「タタン」：だんだん間隔が広く、小さくなる
for (const [at, amp] of [
  [0.12, 0.55],
  [0.22, 0.5],
  [0.62, 0.42],
  [0.78, 0.38],
  [1.12, 0.26],
  [1.34, 0.22],
] as const) {
  knock(at, amp, 900, 0.07)
}

// ブレーキの「キー」：止まる直前に、小さく高い音（少し揺らす）
let squeal = 0
for (let i = 0; i < N; i++) {
  const t = i / RATE
  const level = hump(t, 1.05, STOP, 0.15, 0.08)
  if (level === 0) continue
  squeal += (2 * Math.PI * (2350 + 25 * Math.sin(2 * Math.PI * 7 * t))) / RATE
  add(i, 0.05 * level * Math.sin(squeal))
}

// 止まったときの「ガタン」
knock(STOP, 0.7, 500, 0.12)

// ---------- 2. 空気の「プシュー」 ----------
const airHp1 = biquad('highpass', 1400, 0.7)
const airHp2 = biquad('highpass', 1400, 0.7)
const airLp = biquad('lowpass', 7000, 0.7)
const AIR = 1.65
for (let i = 0; i < N; i++) {
  const t = i / RATE
  if (t < AIR || t > AIR + 0.7) continue
  const s = t - AIR
  const level = Math.min(1, s / 0.02) * Math.exp(-s / 0.22)
  add(i, airLp(airHp2(airHp1(noise()))) * 0.9 * level)
}

// ---------- 3. 扉が開く ----------
const DOOR = 2.3
const slideBp1 = biquad('bandpass', 900, 0.8)
const slideBp2 = biquad('bandpass', 900, 0.8)
for (let i = 0; i < N; i++) {
  const t = i / RATE
  const level = hump(t, DOOR, DOOR + 0.55, 0.12, 0.2)
  if (level === 0) continue
  add(i, slideBp2(slideBp1(noise())) * 1.4 * level)
}
// 開ききったときの「トン」
knock(DOOR + 0.55, 0.45, 650, 0.08)

// 最後の0.05秒で消し、いちばん大きいところを -3dB にそろえる（最後の大きさは npm run audio がそろえる）
for (let i = 0; i < N; i++) {
  const t = i / RATE
  if (t > SECONDS - 0.05) out[i] = (out[i] ?? 0) * Math.max(0, (SECONDS - t) / 0.05)
}
const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
const scale = peak === 0 ? 0 : 0.707 / peak

// 16bit・モノラルの WAV に書き出す
const data = Buffer.alloc(N * 2)
for (let i = 0; i < N; i++) data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((out[i] ?? 0) * scale * 32767))), i * 2)
const header = Buffer.alloc(44)
header.write('RIFF', 0)
header.writeUInt32LE(36 + data.length, 4)
header.write('WAVE', 8)
header.write('fmt ', 12)
header.writeUInt32LE(16, 16)
header.writeUInt16LE(1, 20)
header.writeUInt16LE(1, 22)
header.writeUInt32LE(RATE, 24)
header.writeUInt32LE(RATE * 2, 28)
header.writeUInt16LE(2, 32)
header.writeUInt16LE(16, 34)
header.write('data', 36)
header.writeUInt32LE(data.length, 40)

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const file = join(root, 'assets-inbox', 'audio', 'sfx', 'subway.wav')
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, Buffer.concat([header, data]))
console.log(`→ ${file}（${SECONDS}秒）`)
