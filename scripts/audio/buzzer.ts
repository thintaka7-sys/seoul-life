// 効果音 buzzer（カフェの呼び出しベル 진동벨 が、テーブルの上で震えて鳴る音。第12章 story_039「ブルブル鳴るベル」）を作る。
// 前の素材（OpenGameArt「Electric Buzz」）は電気の「ビリビリ」に聞こえ、呼び出しベルに聞こえなかった（開発者が iPhone で確かめた。2026-12-27）。
// sizzle・subway と同じように、音の部品から作る（Phase 8 完了の前の直しの計画 Q2 の A）。約2.3秒で、次の順に鳴る：
// 1. 「ブーッ」を2回（0.05〜0.6秒・0.8〜1.35秒）：ベルの中のモーターが回り、ベルがテーブルを細かく叩く。
//    電気の「ビー」（同じ形の波がずっと続く音）にならないように、次のようにする：
//    - 音の元は、モーターの1回転ごとにベルがテーブルに当たる「コツ」の粒（約150回／秒）。粒ごとに大きさを少し変える
//    - 粒は、プラスチックの響き（約450Hz・約1.1kHz）と、テーブルの低い響き（約130Hz）で鳴らし、高い音は削る（こもった「ブー」）
//    - 震え始めはモーターがゆっくり回り始め（約0.08秒で速くなる）、止まるときは少し遅くなる。大きさも少しゆらぐ（ベルがテーブルの上で動く）
// 2. 「ピピピ」（1.5秒から）：短く高い電子音（約2.7kHz）を3回。少し角のある音（ベルの小さなスピーカー）
// 使い方：node scripts/audio/buzzer.ts → assets-inbox/audio/sfx/buzzer.wav（そのあと npm run audio）

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const SECONDS = 2.3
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
const random = seeded(12)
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

const out = new Float32Array(N)
const add = (i: number, v: number) => {
  out[i] = (out[i] ?? 0) + v
}

// ---------- 1. 「ブーッ」 ----------
/** from〜to 秒のあいだ、ベルが震える */
function buzz(from: number, to: number) {
  const plastic1 = biquad('bandpass', 450, 2.2)
  const plastic2 = biquad('bandpass', 1100, 3)
  const table = biquad('bandpass', 130, 1.5)
  const lp1 = biquad('lowpass', 2200, 0.7)
  const lp2 = biquad('lowpass', 2200, 0.7)
  const wobble = random() * Math.PI * 2
  let phase = 0
  let hit = 0
  for (let i = Math.round(from * RATE); i < Math.round((to + 0.06) * RATE) && i < N; i++) {
    const t = i / RATE
    const s = t - from
    // モーターの回る速さ：回り始めは遅く、約0.08秒で約150回／秒。止めたあと（to から）は少し遅くなって消える
    const spin = t <= to ? 95 + 55 * Math.min(1, s / 0.08) : 150 - 40 * Math.min(1, (t - to) / 0.06)
    phase += spin / RATE
    if (phase >= 1) {
      phase -= 1
      // テーブルに当たる「コツ」の粒。大きさを少しずつ変える
      hit = 0.75 + 0.25 * random()
    }
    const exciter = noise() * hit
    hit *= Math.exp(-1 / (RATE * 0.0025))
    const body = plastic1(exciter) * 1.0 + plastic2(exciter) * 0.45 + table(exciter) * 1.6
    // 大きさ：立ち上がり 0.03秒、止めたあと 0.06秒で消える。ベルが動いて少しゆらぐ（約7回／秒）
    const env = (t <= to ? Math.min(1, s / 0.03) : Math.max(0, 1 - (t - to) / 0.06)) * (0.85 + 0.15 * Math.sin(2 * Math.PI * 7 * s + wobble))
    add(i, lp2(lp1(body)) * env)
  }
}
buzz(0.05, 0.6)
buzz(0.8, 1.35)

// 「ブーッ」のいちばん大きいところを 1 にそろえてから「ピピピ」を足す（大きさの釣り合いを決めやすくするため）
const buzzPeak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
for (let i = 0; i < N; i++) out[i] = (out[i] ?? 0) / (buzzPeak === 0 ? 1 : buzzPeak)

// ---------- 2. 「ピピピ」 ----------
const BEEP_FREQ = 2700
const BEEP_LENGTH = 0.085
for (const at of [1.5, 1.65, 1.8]) {
  const start = Math.round(at * RATE)
  const len = Math.round(BEEP_LENGTH * RATE)
  for (let k = 0; k < len && start + k < N; k++) {
    const t = k / RATE
    const env = Math.min(1, t / 0.004, (BEEP_LENGTH - t) / 0.008)
    const x = 2 * Math.PI * BEEP_FREQ * t
    // 少し角のある音（奇数の倍音を少し）
    add(start + k, 0.4 * env * (Math.sin(x) + 0.22 * Math.sin(3 * x) + 0.08 * Math.sin(5 * x)))
  }
}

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
const file = join(root, 'assets-inbox', 'audio', 'sfx', 'buzzer.wav')
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, Buffer.concat([header, data]))
console.log(`→ ${file}（${SECONDS}秒）`)
