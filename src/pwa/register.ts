// Service Worker の登録と、ホーム画面への追加の確認の受け取り（PWA。GAME_SPEC 10-6）。起動時に1回呼ぶ。
// 新しい版は、届いたら自動で切り替える（2026-11-30。iPhone で古い版の絵が残ったため。それまでは「更新する」を押すまで切り替えなかった）：
// - Service Worker は、新しい版を受け取ったらすぐに受け持つ（vite.config.ts の registerType: 'autoUpdate'）。古い版の保存は消す
// - ページは、新しい版が受け持ったら読み直す。会話・おはなし・レッスン・テストなどの途中なら、終わるまで待つ（pwaState.ts）
// 新しい版があるかは、起動時・画面に戻ったとき・1時間ごとに確かめる（ホーム画面のアプリは、開き直さずに使い続けることが多いため）。
// 初めて開いたとき（Service Worker がまだない。プライベートタブも）は、最初の画面が出終わってから登録する（ゲーム全体の保存と、
// 最初の画面の絵が回線を取り合わないように。pwaState.ts の readyToPrecache）。前に開いたことがあれば、新しい版に気づけるようすぐに登録する。

import { registerSW } from 'virtual:pwa-register'
import { getUpdatePoint, newVersionActivated, readyToPrecache, setInstallPrompt, setUpdated, type InstallPromptEvent, type UpdatedMark } from './pwaState'

const CHECK_INTERVAL_MS = 60 * 60 * 1000
/** 読み直した後のページに「新しい版に切り替えた」を渡す（sessionStorage） */
const UPDATED_KEY = 'seoul-life:updated'

/** 読み直す前に付けた印を受け取り、消す（1回だけ） */
function takeUpdatedMark(): UpdatedMark | null {
  try {
    const v = window.sessionStorage.getItem(UPDATED_KEY)
    window.sessionStorage.removeItem(UPDATED_KEY)
    return v === 'title' || v === 'resume' ? v : null
  } catch {
    return null
  }
}

export function initPwa(): void {
  if (typeof window === 'undefined') return
  setUpdated(takeUpdatedMark())
  window.addEventListener('beforeinstallprompt', (e) => {
    // ブラウザがすぐに出す案内は止め、設定画面のボタンで出す
    e.preventDefault()
    setInstallPrompt(e as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setInstallPrompt(null))
  if (!('serviceWorker' in navigator)) return
  if (navigator.serviceWorker.controller !== null) register()
  else void firstScreenDone().then(register)
}

/** 最初の画面が出終わるまで待つ（画面の絵がすべて読み込み終わり、しばらく新しい絵がないこと。見えるまで読み込まない絵は数えない） */
function firstScreenDone(): Promise<void> {
  const start = performance.now()
  let quietSince: number | null = null
  return new Promise((resolve) => {
    const tick = () => {
      const now = performance.now()
      const settled = document.readyState === 'complete' && Array.from(document.images).every((img) => img.complete || img.loading === 'lazy')
      if (!settled) quietSince = null
      else quietSince ??= now
      if (readyToPrecache({ point: getUpdatePoint(), sinceStartMs: now - start, imagesQuietMs: quietSince === null ? 0 : now - quietSince })) resolve()
      else window.setTimeout(tick, 250)
    }
    tick()
  })
}

function register(): void {
  registerSW({
    // 新しい版が受け持った（読み直さないと、古いゲーム本体のまま新しい絵を読むことがある）
    onNeedReload() {
      newVersionActivated((at) => {
        try {
          window.sessionStorage.setItem(UPDATED_KEY, at === 'title' ? 'title' : 'resume')
        } catch {
          // 印を渡せなくても、読み直しはする（タイトル画面から始まる）
        }
        window.location.reload()
      })
    },
    onRegisteredSW(_url, registration) {
      if (registration === undefined) return
      const check = () => void registration.update().catch(() => undefined)
      window.setInterval(check, CHECK_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })
}
