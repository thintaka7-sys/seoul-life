import { describe, expect, it } from 'vitest'
import { SFX_NAMES, SFX_RECIPES, createSfxPlayer, playSfx, recipeLength } from './sfx'

describe('効果音の作り方', () => {
  it('どの効果音も短く（1秒まで）、小さめの音（0.2まで）にしている', () => {
    for (const name of SFX_NAMES) {
      const notes = SFX_RECIPES[name]
      expect(notes.length, name).toBeGreaterThan(0)
      expect(recipeLength(notes), name).toBeLessThanOrEqual(1)
      for (const n of notes) {
        expect(n.gain, name).toBeGreaterThan(0)
        expect(n.gain, name).toBeLessThanOrEqual(0.2)
        expect(n.freq, name).toBeGreaterThanOrEqual(100)
        expect(n.freq, name).toBeLessThanOrEqual(4000)
      }
    }
  })

  it('音を出せない環境（準備前）でも、鳴らそうとして止まらない', () => {
    expect(() => playSfx('correct')).not.toThrow()
  })
})

/** 偽の音の部品。resume を呼ぶと、許される状況なら running になる */
function fakeEnv({ allowResume = true }: { allowResume?: boolean } = {}) {
  const listeners = new Map<string, () => void>()
  let active = false
  const played: string[] = []
  let created = 0
  const ctx = {
    state: 'suspended',
    warmedUp: 0,
    resume() {
      if (allowResume && active) ctx.state = 'running'
      return Promise.resolve()
    },
    play(notes: readonly { freq: number }[]) {
      played.push(String(notes[0]?.freq))
    },
    warmUp() {
      ctx.warmedUp++
    },
  }
  const env = {
    target: { addEventListener: (type: string, fn: () => void) => listeners.set(type, fn) },
    createContext: () => {
      created++
      return ctx
    },
    isUserActive: () => active,
  }
  /** 操作を起こす。activates はその操作が「音を出してよい操作」か */
  const fire = (type: string, activates: boolean) => {
    active = activates
    listeners.get(type)?.()
    active = false
  }
  const during = (fn: () => void) => {
    active = true
    fn()
    active = false
  }
  return { env, ctx, fire, during, played, listeners, created: () => created }
}

describe('効果音の準備（BUG-002）', () => {
  it('指を離したとき・タップでも準備を待つ', () => {
    const f = fakeEnv()
    createSfxPlayer(f.env).init()
    for (const type of ['pointerup', 'touchend', 'click']) expect(f.listeners.has(type), type).toBe(true)
  })

  it('スマホで指が触れた瞬間（音を出してよい操作でない）に失敗しても、次のタップで準備できる', async () => {
    const f = fakeEnv()
    const p = createSfxPlayer(f.env)
    p.init()
    f.fire('pointerdown', false)
    expect(f.created()).toBe(0)
    f.fire('click', true)
    await Promise.resolve()
    expect(f.ctx.state).toBe('running')
    expect(f.ctx.warmedUp).toBe(1)
    p.play('correct')
    expect(f.played).toHaveLength(1)
  })

  it('準備の後で止まっても（iPhone の interrupted）、次の操作で再開する', async () => {
    const f = fakeEnv()
    const p = createSfxPlayer(f.env)
    p.init()
    f.fire('touchend', true)
    await Promise.resolve()
    f.ctx.state = 'interrupted'
    p.play('correct')
    expect(f.played).toHaveLength(0)
    f.fire('pointerup', true)
    await Promise.resolve()
    expect(f.ctx.state).toBe('running')
    expect(f.created()).toBe(1)
  })

  it('ボタンを押したときに止まっていたら、再開してから鳴らす', async () => {
    const f = fakeEnv()
    const p = createSfxPlayer(f.env)
    f.during(() => p.play('wrong'))
    await Promise.resolve()
    await Promise.resolve()
    expect(f.played).toEqual([String(SFX_RECIPES.wrong[0]?.freq)])
  })

  it('操作の外では音の部品を作らない・鳴らさない（ブラウザの警告を出さない）', () => {
    const f = fakeEnv()
    const p = createSfxPlayer(f.env)
    p.init()
    p.play('xp')
    f.fire('pointerdown', false)
    expect(f.created()).toBe(0)
    expect(f.played).toHaveLength(0)
  })

  it('設定でオフのときは鳴らさない', async () => {
    const f = fakeEnv()
    const p = createSfxPlayer(f.env)
    p.setEnabled(false)
    f.during(() => p.play('correct'))
    await Promise.resolve()
    expect(f.played).toHaveLength(0)
  })
})

/** 偽の音の部品に、マイクの後のかけ直しを足したもの */
function fakeVoiceEnv(options: { allowResume?: boolean } = {}) {
  const f = fakeEnv(options)
  let waiting = false
  let listener: (() => void) | null = null
  const env = {
    ...f.env,
    voiceInput: {
      waiting: () => waiting,
      subscribe: (l: () => void) => {
        listener = l
      },
    },
  }
  /** マイクの状態を変えて、知らせる（audioSession の changed にあたる） */
  const setWaiting = (value: boolean) => {
    waiting = value
    listener?.()
  }
  return { ...f, env, setWaiting }
}

describe('話して答えた直後の効果音（マイクの後のかけ直しを待つ）', () => {
  const correct = String(SFX_RECIPES.correct[0]?.freq)

  it('かけ直しの間に鳴らそうとした音は、終わってから鳴らす', async () => {
    const f = fakeVoiceEnv()
    const p = createSfxPlayer(f.env)
    p.init()
    f.fire('click', true)
    await Promise.resolve()
    f.ctx.state = 'suspended' // マイクの間は音の出口を止めている
    f.setWaiting(true)
    f.during(() => p.play('correct'))
    expect(f.played).toEqual([])
    // iPhone では、マイクの後は操作の外でも音の出口を動かせた（スマホ確認 2026-12-03 の記録）
    f.ctx.resume = () => {
      f.ctx.state = 'running'
      return Promise.resolve()
    }
    f.setWaiting(false)
    await Promise.resolve()
    await Promise.resolve()
    expect(f.played).toEqual([correct])
    // 2回目の知らせでは、もう鳴らさない
    f.setWaiting(false)
    await Promise.resolve()
    expect(f.played).toEqual([correct])
  })

  it('同じ音は1回だけ。音の出口が動いていれば、すぐ鳴らす', () => {
    const f = fakeVoiceEnv()
    const p = createSfxPlayer(f.env)
    f.ctx.state = 'running'
    f.during(() => p.play('button'))
    f.setWaiting(true)
    p.play('correct')
    p.play('correct')
    p.play('xp')
    f.setWaiting(false)
    expect(f.played).toEqual([String(SFX_RECIPES.button[0]?.freq), correct, String(SFX_RECIPES.xp[0]?.freq)])
  })

  it('設定「話して答えたあと止める」がオン（音の出口を動かせない）なら、鳴らさない', async () => {
    const f = fakeVoiceEnv({ allowResume: false })
    const p = createSfxPlayer(f.env)
    f.during(() => p.play('button'))
    f.setWaiting(true)
    p.play('correct')
    f.setWaiting(false)
    await Promise.resolve()
    await Promise.resolve()
    expect(f.played).toEqual([])
  })

  it('待っている間にまたマイクを使い始めたら、待っていた音はやめる', async () => {
    const f = fakeVoiceEnv()
    const p = createSfxPlayer(f.env)
    f.ctx.state = 'running'
    f.during(() => p.play('button'))
    f.setWaiting(true)
    p.play('correct')
    f.setWaiting(true)
    f.setWaiting(false)
    await Promise.resolve()
    expect(f.played).toEqual([String(SFX_RECIPES.button[0]?.freq)])
  })
})
