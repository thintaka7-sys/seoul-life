// ゲームの中で作る場面の効果音（Phase 5 第4章。開発者の指示で、素材のファイルを使わずに作る）。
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
}
