// 効果音 sizzle（鉄板で焼く「ジュージュー」。第7章 story_019・story_020）を作る。
// CC0 の素材で、試聴して決められるものが見つからなかったため（区切り4の計画 Q2 の A）、雑音から作る。
// 雨や砂嵐に聞こえないように、次のようにする：
// - 低い音を除いた高めの帯域（約2.5〜9kHz）の「シャー」にする（雨は低い音まで広く、砂嵐は帯域が平ら）
// - 「シャー」の大きさを、不規則に細かく揺らす（油の泡）。とても高い音は削る
// - 油がはねる「パチッ」を、不規則な間隔と大きさで重ねる（雨粒のような一定の「ポツ」にならないよう、ごく短く高い音にする）
// - はじめに材料を鉄板にのせた「ジュッ」と強くなり、その後おだやかに続いて消える
// 使い方：node scripts/audio/sizzle.ts → assets-inbox/audio/sfx/sizzle.wav（そのあと npm run audio）

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const SECONDS = 2.4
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
const random = seeded(7)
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

/** 全体の大きさ：はじめの「ジュッ」（0.05秒で立ち上がり、0.5秒ほどで落ち着く）→ 続く → 最後の0.6秒で消える */
function envelope(t: number): number {
  const attack = Math.min(1, t / 0.05)
  const burst = 1 + 0.6 * Math.exp(-t / 0.35)
  const fade = t > SECONDS - 0.6 ? Math.max(0, (SECONDS - t) / 0.6) ** 1.5 : 1
  return attack * burst * fade
}

// 「シャー」：高めの帯域の雑音（とても高い音は削る。砂嵐のような耳ざわりな音にしない）。
// 大きさを、不規則に細かく揺らす（約25Hz までのゆらぎ。油の泡がふつふつする感じ。規則的な波にすると波の音や雨に近づく）
const hp1 = biquad('highpass', 2500, 0.7)
const hp2 = biquad('highpass', 2500, 0.7)
const lp1 = biquad('lowpass', 8000, 0.7)
const lp2 = biquad('lowpass', 8000, 0.7)
const hiss = new Float32Array(N)
let flutter = 0
const smooth = 1 - Math.exp((-2 * Math.PI * 25) / RATE)
for (let i = 0; i < N; i++) {
  flutter += smooth * (noise() * 6 - flutter)
  hiss[i] = lp2(lp1(hp2(hp1(noise())))) * Math.max(0.25, 1 + 0.45 * flutter)
}

// 「パチッ」：油がはねる音。ごく短い（0.5〜3ミリ秒）鋭い音を、不規則な間隔（はじめは多く、だんだん減る）と大きさで。
// 「シャー」より目立たせる（粒が聞こえないと、雨や砂嵐に聞こえるため）
const crackle = new Float32Array(N)
const popHp = biquad('highpass', 1500, 0.7)
const raw = new Float32Array(N)
let t = 0.01
while (t < SECONDS - 0.2) {
  const rate = 22 + 40 * Math.exp(-t / 0.6)
  t += -Math.log(1 - random()) / rate
  const start = Math.round(t * RATE)
  const big = random() < 0.25
  const amp = big ? 0.8 + 0.2 * random() : 0.2 + 0.35 * random()
  const len = Math.round(RATE * (big ? 0.002 + 0.001 * random() : 0.0005 + 0.0012 * random()))
  for (let k = 0; k < len && start + k < N; k++) raw[start + k] = (raw[start + k] ?? 0) + amp * Math.exp(-k / (len / 4)) * noise()
}
for (let i = 0; i < N; i++) crackle[i] = popHp(raw[i] ?? 0)

// 混ぜて、全体の大きさを付け、いちばん大きいところを -3dB にそろえる（最後の大きさは npm run audio がそろえる）
const out = new Float32Array(N)
for (let i = 0; i < N; i++) out[i] = ((hiss[i] ?? 0) * 0.5 + (crackle[i] ?? 0) * 1.5) * envelope(i / RATE)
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
const file = join(root, 'assets-inbox', 'audio', 'sfx', 'sizzle.wav')
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, Buffer.concat([header, data]))
console.log(`→ ${file}（${SECONDS}秒）`)
