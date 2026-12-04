// 効果音（ボタン・正解など）。Web Audio API で短い音を作って鳴らす（GAME_SPEC 10-4）。場面の効果音（ドアのベルなど）は sceneSounds.ts。
// ブラウザは、利用者が画面を操作する前に音を出させないため、最初のタップ（またはキー操作）で準備する。
// iPhone はマナーモード（消音スイッチ）のとき、この音は鳴らない（audioSession.ts で ambient にしている）。

import { logAudio } from './audioDebug'
import { isWaitingForVoiceInput, subscribeAudioSession } from './audioSession'
import { audioEngineSummary, canStartAudio, ensureAudioEngine } from './engine'
import { renderNotes } from './renderNotes'

export const SFX_NAMES = ['button', 'correct', 'wrong', 'xp', 'fanfare'] as const
export type SfxName = (typeof SFX_NAMES)[number]

/** 1つの音（音の高さ・始まる時刻・長さ・波形・大きさ） */
export interface Note {
  freq: number
  /** 鳴らし始めるまでの時間（秒） */
  at: number
  /** 長さ（秒） */
  dur: number
  wave: OscillatorType
  gain: number
  /** 終わりの音の高さ（指定すると、高さをなめらかに変える） */
  toFreq?: number
  /** 立ち上がりの後、gain のまま保つ時間（秒）。省略すると保たずにすぐ減っていく（声のように少し伸ばしたい音に使う） */
  sustain?: number
}

/** 効果音の作り方。どれも短く、小さめの音にする（学習の邪魔にならないように） */
export const SFX_RECIPES: Readonly<Record<SfxName, readonly Note[]>> = {
  // 軽い「ポッ」
  button: [{ freq: 880, toFreq: 660, at: 0, dur: 0.05, wave: 'sine', gain: 0.06 }],
  // 上がる2音「ピンポン」
  correct: [
    { freq: 784, at: 0, dur: 0.12, wave: 'triangle', gain: 0.16 },
    { freq: 1047, at: 0.1, dur: 0.22, wave: 'triangle', gain: 0.16 },
  ],
  // 下がるやわらかい音（責める感じにしない）
  wrong: [
    { freq: 330, toFreq: 247, at: 0, dur: 0.16, wave: 'triangle', gain: 0.12 },
    { freq: 262, toFreq: 196, at: 0.14, dur: 0.2, wave: 'triangle', gain: 0.1 },
  ],
  // きらきらした3音
  xp: [
    { freq: 1319, at: 0, dur: 0.07, wave: 'sine', gain: 0.07 },
    { freq: 1568, at: 0.06, dur: 0.07, wave: 'sine', gain: 0.07 },
    { freq: 2093, at: 0.12, dur: 0.14, wave: 'sine', gain: 0.06 },
  ],
  // 1日の終わりのファンファーレ（ド・ミ・ソ・ド）
  fanfare: [
    { freq: 523, at: 0, dur: 0.14, wave: 'triangle', gain: 0.14 },
    { freq: 659, at: 0.14, dur: 0.14, wave: 'triangle', gain: 0.14 },
    { freq: 784, at: 0.28, dur: 0.14, wave: 'triangle', gain: 0.14 },
    { freq: 1047, at: 0.42, dur: 0.5, wave: 'triangle', gain: 0.16 },
  ],
}

/** 効果音全体の長さ（秒） */
export function recipeLength(notes: readonly Note[]): number {
  return Math.max(0, ...notes.map((n) => n.at + n.dur))
}

/** 音を鳴らす部品（Web Audio の AudioContext を、使う部分だけに絞ったもの。テストでは偽物に差し替える） */
export interface SfxContext {
  /** 'running' のときだけ音が出る（'suspended'・iPhone の 'interrupted' などでは出ない） */
  readonly state: string
  resume(): Promise<void>
  /** 音の並びを、今から鳴らす */
  play(notes: readonly Note[]): void
  /** 無音を一瞬鳴らす（古い iPhone は、最初の操作の中で一度鳴らさないと音が出ないため） */
  warmUp(): void
}

interface EventTargetLike {
  addEventListener(type: string, listener: () => void, options?: { passive?: boolean; capture?: boolean }): void
}

export interface SfxEnvironment {
  /** 操作を待つ相手（ふつうは window） */
  target: EventTargetLike | null
  createContext: () => SfxContext | null
  /** 今が「音を出してよい操作」の最中か。分からない環境では true を返す */
  isUserActive: () => boolean
  /**
   * マイクで聞いている間・閉じた後のかけ直しの間か（waiting）と、それが変わった知らせ（subscribe）。
   * この間に鳴らそうとした効果音（話して答えた正解の音など）は、終わってから鳴らす。ない環境では待たない
   */
  voiceInput?: { waiting: () => boolean; subscribe: (listener: () => void) => void }
}

/**
 * 音の準備のきっかけにする操作。
 * スマホでは、指が触れた瞬間（pointerdown・touchstart）はブラウザが「音を出してよい操作」と認めない。
 * 指を離したとき（pointerup・touchend）とタップ（click）なら認められるので、それも待つ（BUG-002）。
 */
export const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const

export interface SfxPlayer {
  setEnabled(value: boolean): void
  /** 操作を待ち始める（何度呼んでも1回だけ） */
  init(): void
  play(name: SfxName): void
}

export function createSfxPlayer(env: SfxEnvironment): SfxPlayer {
  let context: SfxContext | null = null
  let enabled = true
  let started = false
  /** マイクの後のかけ直しが終わるのを待っている効果音 */
  let pending: SfxName[] = []

  /** 「音を出してよい操作」の最中なら、音を出せる状態にする。止まっていたら再開する */
  function prepare(): SfxContext | null {
    if (!env.isUserActive()) return context
    if (context === null) {
      context = env.createContext()
      context?.warmUp()
    }
    if (context !== null && context.state !== 'running') void context.resume().catch(() => undefined)
    return context
  }

  /** かけ直しが終わったら、待っていた効果音を鳴らす。マイクをまた使い始めたら、待っていた音はやめる */
  function flush() {
    if (pending.length === 0) return
    const names = pending
    pending = []
    if (env.voiceInput?.waiting() === true) {
      logAudio(`効果音：${names.join('・')}：鳴らさない（またマイクを使い始めた）`)
      return
    }
    const ctx = context
    if (ctx === null) return
    const playAll = () => {
      for (const name of names) {
        logAudio(`効果音：${name}（マイクの後のかけ直しを待ってから）`, true)
        ctx.play(SFX_RECIPES[name])
      }
    }
    if (ctx.state === 'running') {
      playAll()
      return
    }
    // 設定「話して答えたあと、BGM・効果音を止める」がオンなら、resume は音の出口を動かさない（鳴らさない）
    ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') playAll()
        else logAudio(`効果音：${names.join('・')}：鳴らさない（マイクの後、音の出口が ${ctx.state} のまま）`)
      })
      .catch(() => undefined)
  }
  env.voiceInput?.subscribe(flush)

  return {
    setEnabled(value) {
      enabled = value
    },
    init() {
      if (started || env.target === null) return
      started = true
      // 準備が終わってもやめない（iPhone は読み上げのあとやアプリを切り替えたあとに音が止まることがあり、次の操作で再開するため）
      for (const type of UNLOCK_EVENTS) env.target.addEventListener(type, prepare, { passive: true, capture: true })
    },
    play(name) {
      if (!enabled) {
        logAudio(`効果音：${name}：鳴らさない（設定でオフ）`)
        return
      }
      if (env.voiceInput?.waiting() === true) {
        // 話して答えた直後は、マイクの後のかけ直し（約0.3秒）が終わってから鳴らす（2026-12-03 の人間の判断）
        logAudio(`効果音：${name}：マイクの後のかけ直しを待つ`)
        if (!pending.includes(name)) pending.push(name)
        return
      }
      const ctx = prepare()
      if (ctx === null) {
        logAudio(`効果音：${name}：鳴らさない（音の出口がまだない）`)
        return
      }
      logAudio(`効果音：${name}：鳴らす前 ${audioEngineSummary()} 操作の最中=${env.isUserActive() ? 'はい' : 'いいえ'}`)
      if (ctx.state === 'running') {
        logAudio(`効果音：${name}`, true)
        ctx.play(SFX_RECIPES[name])
        return
      }
      // 止まっているときは、再開できたら鳴らす（ボタンを押したときなど、操作の最中に呼ばれた場合）
      if (!env.isUserActive()) {
        logAudio(`効果音：${name}：鳴らさない（音の出口が ${ctx.state}・操作の外）`)
        return
      }
      ctx
        .resume()
        .then(() => {
          if (ctx.state !== 'running') {
            logAudio(`効果音：${name}：鳴らさない（動かそうとしたが ${ctx.state} のまま）`)
            return
          }
          logAudio(`効果音：${name}（音の出口を動かしてから）`, true)
          ctx.play(SFX_RECIPES[name])
        })
        .catch(() => undefined)
    },
  }
}

/** ブラウザの AudioContext を SfxContext の形で包む。音は out（効果音の音量のつまみ）を通して出す */
function wrapAudioContext(ctx: AudioContext, out: AudioNode): SfxContext {
  return {
    get state() {
      return ctx.state
    },
    // 読み上げのためにマナーモードでも鳴る扱いの間は、音の出口を動かさない（engine.ts）
    resume: () => (canStartAudio() ? ctx.resume() : Promise.resolve()),
    warmUp() {
      try {
        const source = ctx.createBufferSource()
        source.buffer = ctx.createBuffer(1, 1, 22050)
        source.connect(ctx.destination)
        source.start(0)
      } catch {
        // 無音を鳴らせなくても、ふつうの音は試す
      }
    },
    play(notes) {
      playNotes(ctx, out, notes)
    },
  }
}

/** 作った波形（作り方ごと・音の出口ごと）。同じ効果音は2回目から作り直さない */
const rendered = new WeakMap<BaseAudioContext, Map<readonly Note[], AudioBuffer>>()

/**
 * 音の並びを、今から鳴らす（効果音と、ゲームの中で作る場面の効果音 sceneSounds.ts で使う）。
 * 波形を先に作り（renderNotes.ts）、音のファイルと同じく時刻を指定しないで鳴らす（iPhone で音の出口の時計が遅れても鳴るように）
 */
export function playNotes(ctx: BaseAudioContext, out: AudioNode, notes: readonly Note[]): void {
  let cache = rendered.get(ctx)
  if (cache === undefined) {
    cache = new Map()
    rendered.set(ctx, cache)
  }
  let buffer = cache.get(notes)
  if (buffer === undefined) {
    const data = renderNotes(notes, ctx.sampleRate)
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    buffer.getChannelData(0).set(data)
    cache.set(notes, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(out)
  source.start()
}

function browserEnvironment(): SfxEnvironment {
  if (typeof window === 'undefined') return { target: null, createContext: () => null, isUserActive: () => false }
  return {
    target: window,
    createContext() {
      // BGM・場面の効果音と、同じ AudioContext を使う（engine.ts）
      const engine = ensureAudioEngine()
      return engine === null ? null : wrapAudioContext(engine.ctx, engine.sfx)
    },
    // 操作の外で音の準備をすると、ブラウザが警告を出すうえに失敗するので、操作の最中かを確かめる
    isUserActive: () => (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive ?? true,
    voiceInput: { waiting: isWaitingForVoiceInput, subscribe: (listener) => void subscribeAudioSession(listener) },
  }
}

const player = createSfxPlayer(browserEnvironment())
let sfxEnabled = true

/** 設定の「効果音」を反映する */
export function setSfxEnabled(value: boolean): void {
  sfxEnabled = value
  player.setEnabled(value)
}

/** 効果音がオンか（場面の効果音もこれに従う） */
export function isSfxEnabled(): boolean {
  return sfxEnabled
}

/** 起動時に1回呼ぶ。最初の操作で音の準備をする（それより前には音を出さない） */
export function initSfx(): void {
  player.init()
}

/** 効果音を鳴らす。オフのとき・準備前・音を出せない環境では何もしない */
export function playSfx(name: SfxName): void {
  player.play(name)
}
