// BGM の2つのデッキの切り替え（BUG-015：曲を素早く切り替えると、前の曲と新しい曲が二重に鳴る）。
// 偽の audio 要素（play の返事を手で遅らせる・断る）と偽の AudioContext で、どの切り替えでも鳴っている曲が1曲だけになるかを確かめる。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  /** play() の返事：すぐ流れる・断る（操作の前）・手で返すまで待つ（読み込み中） */
  playMode: 'resolve' as 'resolve' | 'reject' | 'manual',
  canStart: true,
  ready: null as ((ctx: unknown) => void) | null,
}))

vi.mock('../data', () => ({
  audioAssets: {
    bgm: {
      home: { src: 'audio/bgm_home.mp3', duration: 60 },
      cafe: { src: 'audio/bgm_cafe.mp3', duration: 60 },
      story: { src: 'audio/bgm_story.mp3', duration: 60 },
    },
  },
}))
vi.mock('./audioDebug', () => ({ logAudio: () => undefined }))
vi.mock('./audioSession', () => ({ RESUME_AFTER_SPEECH_MS: 200, isSilentModeUnsafe: () => false, subscribeAudioSession: () => () => undefined }))
vi.mock('./recognition', () => ({ isListening: () => false, subscribeListening: () => () => undefined }))
vi.mock('./sfx', () => ({ UNLOCK_EVENTS: ['pointerdown'] }))
vi.mock('./engine', () => ({
  canStartAudio: () => h.canStart,
  currentAudioEngine: () => ({ bgm: {} }),
  onAudioEngineReady: (fn: (ctx: unknown) => void) => {
    h.ready = fn
  },
  resumeAudioEngineIfAllowed: () => Promise.resolve(),
}))

interface Waiting {
  resolve: () => void
  reject: (e: Error) => void
}

/** 偽の audio 要素。play() を呼ぶとすぐ paused が false になり（ブラウザと同じ）、返事は playMode のとおり */
class FakeAudio {
  src = ''
  paused = true
  currentTime = 0
  ended = false
  preload = ''
  waiting: Waiting | null = null
  play(): Promise<void> {
    this.paused = false
    return new Promise<void>((resolve, reject) => {
      if (h.playMode === 'resolve') resolve()
      else if (h.playMode === 'reject') {
        this.paused = true
        reject(new Error('NotAllowedError'))
      } else this.waiting = { resolve, reject }
    })
  }
  pause(): void {
    this.paused = true
    // 返事を待つ間に止めると、play() は失敗で返る（ブラウザの AbortError）
    const w = this.waiting
    this.waiting = null
    w?.reject(new Error('AbortError'))
  }
  /** 読み込みが終わって、待っていた play() に返事をする */
  loaded(): void {
    const w = this.waiting
    this.waiting = null
    w?.resolve()
  }
}

interface FakeGain {
  gain: { value: number; cancelScheduledValues: () => void; setValueAtTime: () => void; linearRampToValueAtTime: (v: number) => void }
  connect: (n: unknown) => unknown
}

let audios: FakeAudio[] = []
let gainOf = new Map<FakeAudio, FakeGain>()
let gestureListeners: (() => void)[] = []

function fakeGain(): FakeGain {
  const g: FakeGain = {
    // 音量の変化は、すぐ行き先の値にする（ここで確かめたいのは、どのデッキが鳴っているかなので）
    gain: { value: 0, cancelScheduledValues: () => undefined, setValueAtTime: () => undefined, linearRampToValueAtTime: (v: number) => void (g.gain.value = v) },
    connect: (n: unknown) => n,
  }
  return g
}

const ctx = {
  currentTime: 0,
  state: 'running',
  createGain: fakeGain,
  createMediaElementSource: (el: FakeAudio) => ({
    connect: (g: FakeGain) => {
      gainOf.set(el, g)
      return g
    },
  }),
}

type Bgm = typeof import('./bgm')

async function boot(): Promise<Bgm> {
  vi.resetModules()
  const bgm = await import('./bgm')
  bgm.initBgm()
  h.ready?.(ctx)
  return bgm
}

/** 流れている（止まっていない）曲。消し終える前の曲も数える（e2e・Antigravity の確かめと同じ数え方） */
const playing = (): string[] => audios.filter((a) => !a.paused).map((a) => a.src.replace(/^.*bgm_|\.mp3$/g, ''))
/** 聞こえている曲（流れていて、音量が 0 でない） */
const audible = (): string[] => audios.filter((a) => !a.paused && (gainOf.get(a)?.gain.value ?? 0) > 0).map((a) => a.src.replace(/^.*bgm_|\.mp3$/g, ''))
/** 読み込み中の曲の play() に、すべて返事をする */
const loadAll = (): void => audios.forEach((a) => a.loaded())
const gesture = (): void => gestureListeners.forEach((fn) => fn())
/** 消し終えるまで（重ねて切り替える 1.2秒 + 少し）待つ。定期の処理（250ms）も何回か回る */
const settle = (): Promise<void> => vi.advanceTimersByTimeAsync(3000).then(() => undefined)

beforeEach(() => {
  vi.useFakeTimers()
  h.playMode = 'resolve'
  h.canStart = true
  h.ready = null
  audios = []
  gainOf = new Map()
  gestureListeners = []
  vi.stubGlobal(
    'Audio',
    class extends FakeAudio {
      constructor() {
        super()
        audios.push(this)
      }
    },
  )
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    addEventListener: (_type: string, fn: () => void) => gestureListeners.push(fn),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('BGM の切り替えで、鳴る曲は1曲だけ（BUG-015）', () => {
  it('ふつうに切り替える：前の曲は消え、新しい曲だけが流れる', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    expect(playing()).toEqual(['home'])
    bgm.setBgm('cafe', 1)
    await settle()
    expect(playing()).toEqual(['cafe'])
    expect(audible()).toEqual(['cafe'])
  })

  it('読み込み中に次の曲へ切り替える（アルバムでカフェの曲のおはなしを閉じて、すぐ自宅の曲へ）', async () => {
    const bgm = await boot()
    h.playMode = 'manual'
    bgm.setBgm('cafe', 1)
    bgm.setBgm('home', 1)
    // カフェの曲は、消し終える前に読み込みが終わる
    loadAll()
    await settle()
    gesture()
    loadAll()
    await settle()
    expect(playing()).toEqual(['home'])
    expect(audible()).toEqual(['home'])
  })

  it('消し始めたあとで、読み込み待ちの play() が失敗で返る（止めたため）。次のタップで前の曲を流し直さない', async () => {
    const bgm = await boot()
    h.playMode = 'manual'
    bgm.setBgm('cafe', 1)
    bgm.setBgm('home', 1)
    // カフェの曲の読み込みが終わらないうちに、消し終えて止める（play() は AbortError）
    await settle()
    h.playMode = 'resolve'
    loadAll()
    gesture()
    await settle()
    expect(playing()).toEqual(['home'])
    expect(audible()).toEqual(['home'])
  })

  it('最初の操作の前（再生を断られる）に切り替わり、そのあとタップする', async () => {
    const bgm = await boot()
    h.playMode = 'reject'
    bgm.setBgm('cafe', 1)
    bgm.setBgm('home', 1)
    await settle()
    expect(playing()).toEqual([])
    h.playMode = 'resolve'
    gesture()
    await settle()
    expect(playing()).toEqual(['home'])
    expect(audible()).toEqual(['home'])
  })

  it('読み込み中に切り替えて、すぐ元の曲に戻す', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    h.playMode = 'manual'
    bgm.setBgm('cafe', 1)
    bgm.setBgm('home', 1)
    loadAll()
    await settle()
    gesture()
    loadAll()
    await settle()
    expect(playing()).toEqual(['home'])
    expect(audible()).toEqual(['home'])
  })

  it('3曲を続けて切り替える（読み込み中に2回）', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    h.playMode = 'manual'
    bgm.setBgm('story', 1)
    bgm.setBgm('cafe', 1)
    bgm.setBgm('home', 1)
    await vi.advanceTimersByTimeAsync(500)
    loadAll()
    await settle()
    gesture()
    loadAll()
    await settle()
    expect(playing()).toEqual(['home'])
  })

  it('画面が見えない間に切り替える：戻ったら新しい曲だけが流れる', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    bgm.suspendBgm()
    expect(playing()).toEqual([])
    bgm.setBgm('cafe', 1)
    await settle()
    expect(playing()).toEqual([])
    bgm.resumeBgm()
    await settle()
    gesture()
    await settle()
    expect(playing()).toEqual(['cafe'])
  })

  it('BGM をオフにすると、読み込み中の曲も含めて流さない。タップしても流れない', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    h.playMode = 'manual'
    bgm.setBgm('cafe', 1)
    bgm.setBgmEnabled(false)
    loadAll()
    await settle()
    gesture()
    loadAll()
    await settle()
    expect(playing()).toEqual([])
    bgm.setBgmEnabled(true)
    h.playMode = 'resolve'
    await settle()
    expect(playing()).toEqual(['cafe'])
  })

  it('曲の終わりで、同じ曲の始めを重ねてつなぐ：つないだあとは1曲だけ', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    const first = audios.find((a) => !a.paused)
    if (first === undefined) throw new Error('流れていない')
    first.currentTime = 58
    await settle()
    expect(playing()).toEqual(['home'])
    expect(audios.find((a) => !a.paused)).not.toBe(first)
  })

  it('（安全網）曲を外したデッキが、こちらの知らない道筋で流れ出しても、止める', async () => {
    const bgm = await boot()
    bgm.setBgm('home', 1)
    await settle()
    bgm.setBgm('cafe', 1)
    await settle()
    // 曲を外した（自宅の曲だった）デッキを、外から流してしまう
    const stray = audios.find((a) => a.paused)
    if (stray === undefined) throw new Error('止まったデッキがない')
    void stray.play()
    expect(playing().length).toBe(2)
    await settle()
    expect(playing()).toEqual(['cafe'])
  })
})
