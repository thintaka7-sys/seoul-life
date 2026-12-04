// ゲームの中で作る場面の効果音（Phase 5 第4章・第5章。開発者の指示で、素材のファイルを使わずに作る）。
// 作り方は効果音（sfx.ts）と同じ：音の高さ・始まる時刻・長さ・波形・大きさの並び。
// ここにある音は、音のファイル（audio.json）より先に使う。

import type { SceneSound } from '../data/types'
import type { Note } from './sfx'

export const SCENE_SOUND_RECIPES: Readonly<Partial<Record<SceneSound, readonly Note[]>>> = {
  // コンビニのドアのチャイム：高い音から低い音への「ピンポーン」（ミ→ド）。倍音を少し重ねて、鐘らしくする
  door_chime: [
    { freq: 659, at: 0, dur: 0.9, wave: 'sine', gain: 0.2 },
    { freq: 1319, at: 0, dur: 0.35, wave: 'sine', gain: 0.05 },
    { freq: 523, at: 0.45, dur: 1.4, wave: 'sine', gain: 0.2 },
    { freq: 1047, at: 0.45, dur: 0.45, wave: 'sine', gain: 0.05 },
  ],
  // レジでバーコードを読む「ピッ」：短く高い電子音
  scanner: [{ freq: 1800, at: 0, dur: 0.1, wave: 'square', gain: 0.06 }],
  // 電子レンジの温め終わりの「チン」：高い鐘の音が長く残る。倍音は鐘らしく、整数倍からずらす
  microwave: [
    { freq: 1568, at: 0, dur: 1.6, wave: 'sine', gain: 0.18 },
    { freq: 4321, at: 0, dur: 0.4, wave: 'sine', gain: 0.04 },
    { freq: 3136, at: 0, dur: 0.7, wave: 'sine', gain: 0.03 },
  ],
  // 公園の鳥の声（第5章）：高い音がすばやく上がり下がりする短いさえずりを、2羽ぶん少しずらして重ねる。小さめに
  birds: [
    { freq: 3200, toFreq: 4300, at: 0, dur: 0.07, wave: 'sine', gain: 0.05 },
    { freq: 3300, toFreq: 4400, at: 0.11, dur: 0.07, wave: 'sine', gain: 0.05 },
    { freq: 4200, toFreq: 2900, at: 0.24, dur: 0.14, wave: 'sine', gain: 0.045 },
    { freq: 2500, toFreq: 3400, at: 0.62, dur: 0.09, wave: 'sine', gain: 0.035 },
    { freq: 2600, toFreq: 3500, at: 0.76, dur: 0.09, wave: 'sine', gain: 0.035 },
    { freq: 3500, toFreq: 2300, at: 0.9, dur: 0.18, wave: 'sine', gain: 0.03 },
    { freq: 3400, toFreq: 4500, at: 1.25, dur: 0.06, wave: 'sine', gain: 0.04 },
    { freq: 4400, toFreq: 3000, at: 1.34, dur: 0.12, wave: 'sine', gain: 0.04 },
  ],
  // スマホのメッセージの通知音（第5章）：やわらかい2音の「ポロン」（ミ→シ）。正解の音（ソ→ド・三角の波）と区別できるように、高さと波形を変える
  phone_message: [
    { freq: 1319, at: 0, dur: 0.18, wave: 'sine', gain: 0.14 },
    { freq: 2638, at: 0, dur: 0.08, wave: 'sine', gain: 0.03 },
    { freq: 1976, at: 0.13, dur: 0.45, wave: 'sine', gain: 0.14 },
    { freq: 3952, at: 0.13, dur: 0.12, wave: 'sine', gain: 0.025 },
  ],
  // 小さな犬の「ワン、ワン」（第5章 story_016。ハナさんの犬のコン）。怖くないよう、高めの声で短く、うなりを入れない。
  // 1回の「ワン」：低めから一気に上がる「ゥ」のあと、高い声を少し保ちながら下がる。倍音（2〜5倍）を重ねて声らしくする
  dog: [...bark(0, 900, 600), ...bark(0.3, 1000, 660)],
}

/** 「ワン」1回ぶん。from から to へ下がる声（基本の高さ）に倍音を重ね、はじめに短い上がり（ゥ）を付ける */
function bark(at: number, from: number, to: number): Note[] {
  const partials = [0.075, 0.065, 0.045, 0.025, 0.012]
  const onset: Note[] = [0.03, 0.018].map((gain, i) => ({ freq: from * 0.65 * (i + 1), toFreq: from * (i + 1), at, dur: 0.045, wave: 'sine', gain }))
  const body: Note[] = partials.map((gain, i) => ({ freq: from * (i + 1), toFreq: to * (i + 1), at: at + 0.025, dur: 0.19, sustain: 0.05, wave: 'sine', gain }))
  return [...onset, ...body]
}
