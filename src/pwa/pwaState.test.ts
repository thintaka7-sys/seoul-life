import { beforeEach, describe, expect, it } from 'vitest'
import { getPwaState, installGuide, isIos, newVersionActivated, PRECACHE_MAX_WAIT_MS, PRECACHE_QUIET_MS, PRECACHE_TITLE_WAIT_MS, readyToPrecache, promptInstall, resetPwaStateForTest, setInstallPrompt, setUpdated, setUpdatePoint, subscribePwa, takeResume, type InstallPromptEvent } from './pwaState'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'

describe('ホーム画面への追加の案内', () => {
  it('iPhone と iPad（Mac と名乗るが指で操作できる）を見分ける', () => {
    expect(isIos({ userAgent: iphone, platform: 'iPhone', maxTouchPoints: 5 })).toBe(true)
    expect(isIos({ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true)
    expect(isIos({ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false)
    expect(isIos({ userAgent: android, platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false)
  })

  it('ホーム画面から開いていれば standalone、iPhone は手順、確認を出せるブラウザはボタン、ほかはメニューから', () => {
    const base = { userAgent: android, platform: 'Linux', maxTouchPoints: 5, canPrompt: false, standalone: false }
    expect(installGuide({ ...base, standalone: true, userAgent: iphone })).toBe('standalone')
    expect(installGuide({ ...base, userAgent: iphone, canPrompt: true })).toBe('ios')
    expect(installGuide({ ...base, canPrompt: true })).toBe('prompt')
    expect(installGuide(base)).toBe('other')
  })
})

describe('新しい版と追加の確認', () => {
  beforeEach(() => resetPwaStateForTest())

  it('新しい版が受け持ったとき、タイトル画面・一覧などの画面なら、すぐに読み直す（どの画面だったかを渡す）', () => {
    const reloads: string[] = []
    setUpdatePoint('title')
    newVersionActivated((at) => reloads.push(at))
    expect(reloads).toEqual(['title'])
    setUpdatePoint('safe')
    newVersionActivated((at) => reloads.push(at))
    expect(reloads).toEqual(['title', 'safe'])
  })

  it('やりかけの物の途中なら読み直さず、終わって一覧などの画面に戻ったときに1回だけ読み直す', () => {
    const reloads: string[] = []
    setUpdatePoint('busy')
    newVersionActivated((at) => reloads.push(at))
    expect(reloads).toEqual([])
    setUpdatePoint('busy')
    expect(reloads).toEqual([])
    setUpdatePoint('safe')
    expect(reloads).toEqual(['safe'])
    setUpdatePoint('title')
    expect(reloads).toEqual(['safe'])
  })

  it('読み直した後：「新しい版に切り替えました」を知らせ、ほかの画面で切り替えたときだけ1回「つづきから」と同じく続ける', () => {
    let notified = 0
    const off = subscribePwa(() => notified++)
    expect(getPwaState().updated).toBe(null)
    expect(takeResume()).toBe(false)
    setUpdated('resume')
    expect(getPwaState().updated).toBe('resume')
    expect(notified).toBe(1)
    expect(takeResume()).toBe(true)
    expect(takeResume()).toBe(false)
    setUpdated('title')
    expect(takeResume()).toBe(false)
    setUpdated(null)
    expect(getPwaState().updated).toBe(null)
    off()
  })

  it('追加の確認は1回だけ出せる。受け入れたかを返す', async () => {
    let shown = 0
    const event = { prompt: async () => void shown++, userChoice: Promise.resolve({ outcome: 'accepted' as const }) } as unknown as InstallPromptEvent
    setInstallPrompt(event)
    expect(getPwaState().canPrompt).toBe(true)
    expect(await promptInstall()).toBe(true)
    expect(shown).toBe(1)
    expect(getPwaState().canPrompt).toBe(false)
    expect(await promptInstall()).toBe(false)
  })
})

describe('初めて開いたときに、ゲーム全体の保存を始めるとき', () => {
  it('タイトル画面を離れ、画面の絵が読み込み終わってから少し待って始める', () => {
    expect(readyToPrecache({ point: 'title', sinceStartMs: 5000, imagesQuietMs: 5000 })).toBe(false)
    expect(readyToPrecache({ point: 'safe', sinceStartMs: 5000, imagesQuietMs: 0 })).toBe(false)
    expect(readyToPrecache({ point: 'safe', sinceStartMs: 5000, imagesQuietMs: PRECACHE_QUIET_MS - 1 })).toBe(false)
    expect(readyToPrecache({ point: 'safe', sinceStartMs: 5000, imagesQuietMs: PRECACHE_QUIET_MS })).toBe(true)
    expect(readyToPrecache({ point: 'busy', sinceStartMs: 5000, imagesQuietMs: PRECACHE_QUIET_MS })).toBe(true)
  })

  it('タイトル画面のままでも、しばらくしたら始める。絵の読み込みが続いていても、もっと待ったら始める', () => {
    expect(readyToPrecache({ point: 'title', sinceStartMs: PRECACHE_TITLE_WAIT_MS, imagesQuietMs: PRECACHE_QUIET_MS })).toBe(true)
    expect(readyToPrecache({ point: 'title', sinceStartMs: PRECACHE_TITLE_WAIT_MS, imagesQuietMs: 0 })).toBe(false)
    expect(readyToPrecache({ point: 'safe', sinceStartMs: PRECACHE_MAX_WAIT_MS, imagesQuietMs: 0 })).toBe(true)
  })
})
