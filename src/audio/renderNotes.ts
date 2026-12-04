// 効果音の作り方（Note の並び）から、音の波形（サンプルの並び）を作る。
// 以前は、Web Audio の発振器（OscillatorNode）を「音の出口の時計（currentTime）＋0.01秒」に合わせて鳴らしていた。
// iPhone では、読み上げで音の扱いを切り替えた後などに、この時計が実際に出ている音より遅れることがあるらしく、
// 予定した時刻がすでに過ぎていて、効果音が鳴らなかった（Phase 5 区切り1 のスマホ確認、2026-12-02）。
// BGM（audio 要素）と音のファイルの効果音は時刻を指定しないで鳴らすので、鳴っていた。
// そこで、効果音も先に波形を作っておき、音のファイルと同じく時刻を指定しないで鳴らす（sfx.ts の playNotes）。

import type { Note } from './sfx'

/** 立ち上がりの時間（秒）。以前の鳴らし方（発振器）と同じ */
const ATTACK = 0.012
/** 音の始まり・終わりの小さな値（指数で変えるため 0 にしない）。以前の鳴らし方と同じ */
const FLOOR = 0.0001
/** 終わりに足す無音（秒） */
const TAIL = 0.03

/** 波形の1周期のうち、位相 phase（ラジアン）の値。四角・三角は、ナイキスト周波数までの倍音を重ねる（発振器と同じく、ざらつかないように） */
function sample(wave: OscillatorType, phase: number, freq: number, nyquist: number): number {
  if (wave === 'sine' || wave === 'custom') return Math.sin(phase)
  let v = 0
  if (wave === 'square') {
    for (let k = 1; k * freq < nyquist; k += 2) v += Math.sin(k * phase) / k
    return (4 / Math.PI) * v
  }
  if (wave === 'triangle') {
    for (let k = 1, sign = 1; k * freq < nyquist; k += 2, sign = -sign) v += (sign * Math.sin(k * phase)) / (k * k)
    return (8 / (Math.PI * Math.PI)) * v
  }
  // sawtooth
  for (let k = 1; k * freq < nyquist; k++) v += Math.sin(k * phase) / k
  return (2 / Math.PI) * v
}

/** 音の大きさ：始まりから ATTACK 秒で gain まで上がり、sustain 秒そのまま保ち、dur 秒で FLOOR まで下がる（指数）。その後は 0 */
export function envelope(t: number, n: Pick<Note, 'dur' | 'gain' | 'sustain'>): number {
  if (t < 0 || t > n.dur) return 0
  if (t < ATTACK) return FLOOR * Math.pow(n.gain / FLOOR, t / ATTACK)
  const hold = ATTACK + Math.min(n.sustain ?? 0, Math.max(n.dur - ATTACK, 0))
  if (t < hold) return n.gain
  return n.gain * Math.pow(FLOOR / n.gain, (t - hold) / Math.max(n.dur - hold, 1e-6))
}

/** 効果音の作り方から、1チャンネルの波形を作る */
export function renderNotes(notes: readonly Note[], sampleRate: number): Float32Array {
  const end = Math.max(0, ...notes.map((n) => n.at + n.dur))
  const out = new Float32Array(Math.ceil((end + TAIL) * sampleRate))
  const nyquist = sampleRate / 2
  for (const n of notes) {
    const first = Math.round(n.at * sampleRate)
    const count = Math.ceil(n.dur * sampleRate)
    let phase = 0
    for (let i = 0; i < count && first + i < out.length; i++) {
      const t = i / sampleRate
      // 音の高さ：toFreq があれば、dur 秒かけて指数で変える
      const freq = n.toFreq === undefined ? n.freq : n.freq * Math.pow(n.toFreq / n.freq, t / n.dur)
      out[first + i] = (out[first + i] ?? 0) + sample(n.wave, phase, freq, nyquist) * envelope(t, n)
      phase += (2 * Math.PI * freq) / sampleRate
      if (phase > 2 * Math.PI) phase -= 2 * Math.PI
    }
  }
  return out
}
