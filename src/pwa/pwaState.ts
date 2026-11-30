// PWA の状態（GAME_SPEC 10-6。Phase 4）：新しい版に切り替えるか・ホーム画面に追加できるか。
// 登録（Service Worker）は register.ts。ここはブラウザの外でもテストできるように、状態と判断だけを持つ。

export type InstallGuide =
  /** ホーム画面から開いている */
  | 'standalone'
  /** iPhone・iPad：共有ボタンから「ホーム画面に追加」（ボタンでは追加できない） */
  | 'ios'
  /** ブラウザが追加の確認を出せる（Android の Chrome など）。「ホーム画面に追加」のボタンを出す */
  | 'prompt'
  /** そのほか：ブラウザのメニューから */
  | 'other'

export interface DeviceInfo {
  standalone: boolean
  userAgent: string
  platform: string
  maxTouchPoints: number
  canPrompt: boolean
}

/** iPhone・iPad か（iPad は Mac と名乗ることがあるので、指で操作できるかでも見分ける） */
export function isIos(d: Pick<DeviceInfo, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(d.userAgent) || (d.platform === 'MacIntel' && d.maxTouchPoints > 1)
}

export function installGuide(d: DeviceInfo): InstallGuide {
  if (d.standalone) return 'standalone'
  if (isIos(d)) return 'ios'
  return d.canPrompt ? 'prompt' : 'other'
}

/** ブラウザの「ホーム画面に追加」の確認（beforeinstallprompt の event） */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * 新しい版に切り替えて読み直したときの印（読み直した後のページに sessionStorage で渡す）。
 * title：タイトル画面で切り替えた。resume：ほかの画面で切り替えたので、読み直した後は「つづきから」と同じく自宅から続ける
 */
export type UpdatedMark = 'title' | 'resume'

/** 今の画面で、新しい版に切り替えて読み直してよいか（register.ts の切り替えの判断に使う） */
export type UpdatePoint =
  /** タイトル画面：そのまま読み直す */
  | 'title'
  /** 一覧・自宅・部屋など：読み直して、自宅から続ける */
  | 'safe'
  /** 会話・おはなし・レッスン・テスト・復習などの途中：終わって safe・title の画面に戻るまで待つ */
  | 'busy'

interface PwaState {
  /** 新しい版に切り替えた直後（「新しい版に切り替えました」を出す） */
  updated: UpdatedMark | null
  /** ブラウザが追加の確認を出せる */
  canPrompt: boolean
}

let state: PwaState = { updated: null, canPrompt: false }
let point: UpdatePoint = 'busy'
let pendingReload: ((at: Exclude<UpdatePoint, 'busy'>) => void) | null = null
let resumeTaken = false
let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function set(next: Partial<PwaState>) {
  state = { ...state, ...next }
  for (const l of listeners) l()
}

export function getPwaState(): PwaState {
  return state
}

export function subscribePwa(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function runPendingReload() {
  if (pendingReload === null || point === 'busy') return
  const reload = pendingReload
  pendingReload = null
  reload(point)
}

/**
 * 新しい版がページを受け持った（register.ts から）。reload は、読み直す関数（どの画面で読み直したかを受け取る）。
 * 今の画面が title・safe ならすぐ読み直し、busy なら、その画面が終わるまで待つ（GAME_SPEC 10-6。2026-11-30 の iPhone での確認）
 */
export function newVersionActivated(reload: (at: Exclude<UpdatePoint, 'busy'>) => void): void {
  pendingReload = reload
  runPendingReload()
}

/** 今の画面（register.ts が、ゲーム全体の保存を始めてよいかの判断に使う） */
export function getUpdatePoint(): UpdatePoint {
  return point
}

/** 初めて開いたとき、ゲーム全体の保存を始めるまでに、画面の絵が読み込み終わってから待つ時間 */
export const PRECACHE_QUIET_MS = 3000
/** タイトル画面のままでも、開いてからこれだけたったら保存を始める */
export const PRECACHE_TITLE_WAIT_MS = 60000
/** 絵の読み込みが続いていても、開いてからこれだけたったら保存を始める（オフラインで遊べるように） */
export const PRECACHE_MAX_WAIT_MS = 120000

/**
 * 初めて開いたとき（Service Worker がまだない）に、ゲーム全体（約4.4MB）の保存を始めてよいか。
 * 最初の画面の絵と回線を取り合わないように、タイトル画面を離れ（「つづきから」の自宅など）、その画面の絵が読み込み終わってから
 * 少し待って始める。タイトル画面のままなら、しばらくしてから始める（2026-11-30。プライベートタブで最初の表示が遅かったため）
 */
export function readyToPrecache(s: { point: UpdatePoint; sinceStartMs: number; imagesQuietMs: number }): boolean {
  if (s.sinceStartMs >= PRECACHE_MAX_WAIT_MS) return true
  if (s.imagesQuietMs < PRECACHE_QUIET_MS) return false
  return s.point !== 'title' || s.sinceStartMs >= PRECACHE_TITLE_WAIT_MS
}

/** 今の画面を知らせる（App から、画面が変わるたびに） */
export function setUpdatePoint(next: UpdatePoint): void {
  point = next
  runPendingReload()
}

/** 新しい版に切り替えた直後か（register.ts が、読み直した後のページで1回だけ呼ぶ）。null で知らせを消す */
export function setUpdated(mark: UpdatedMark | null): void {
  resumeTaken = false
  set({ updated: mark })
}

/** ほかの画面で切り替えて読み直したなら、1回だけ true（タイトル画面が「つづきから」と同じく自宅から続ける） */
export function takeResume(): boolean {
  if (state.updated !== 'resume' || resumeTaken) return false
  resumeTaken = true
  return true
}

/** ブラウザの追加の確認を受け取った（register.ts から） */
export function setInstallPrompt(event: InstallPromptEvent | null): void {
  installEvent = event
  set({ canPrompt: event !== null })
}

/** 「ホーム画面に追加」：ブラウザの確認を出す。一度しか使えない */
export async function promptInstall(): Promise<boolean> {
  const event = installEvent
  if (event === null) return false
  setInstallPrompt(null)
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
}

/** テスト用：状態を最初に戻す */
export function resetPwaStateForTest(): void {
  state = { updated: null, canPrompt: false }
  point = 'busy'
  pendingReload = null
  resumeTaken = false
  installEvent = null
}

/** ホーム画面から開いているか（ブラウザの外では false） */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const media = window.matchMedia?.('(display-mode: standalone)').matches ?? false
  return media || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
