// ブラウザでの確認スクリプトの共通部分。
// ヘッドレスの Edge（または Chrome）を DevTools プロトコルで動かし、画面を操作して確かめる。
// 追加のパッケージは使わない（Node 22 以降の組み込みの fetch と WebSocket だけを使う）。
// 使い方は scripts/e2e/README.md。

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const BROWSER_CANDIDATES = [
  process.env['E2E_BROWSER'],
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter((p) => p !== undefined && p !== '')

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** CDP の命令の返事を待つ時間の上限（BUG-013）。evaluate はページの中で待つ式があるので長め */
const SEND_TIMEOUT_MS = 30_000
const EVALUATE_TIMEOUT_MS = 90_000
const LOAD_TIMEOUT_MS = 60_000

/** 設定を「文字送りなし」にして、操作を速く・確実にする（文字送りの確認をするときは使わない） */
export const FAST_SETTINGS = {
  version: 9,
  furigana: 'recommended',
  translation: 'always',
  speechRate: 'normal',
  textSpeed: 'instant',
  soundEffects: true,
  effects: 'normal',
  voiceInput: true,
  voiceInputNoticeSeen: false,
  slowSpeech: null,
  bgm: true,
  bgmVolume: 60,
  sfxVolume: 80,
  quietAfterVoiceInput: false,
  lastExportAt: null,
  // 単語の小テスト（GAME_SPEC 4-2）は、e2e ではふだんオフ。オンで答える確かめは playthrough.mjs（各章の最初の単語の「覚えよう」）
  wordQuiz: false,
  // ノートの書き取り（GAME_SPEC 4-12）の日本語のヒント。初期値（出す）
  noteHint: true,
}

/** いまのセーブデータの版（src/storage/saveData.ts の CURRENT_SAVE_VERSION） */
export const SAVE_VERSION = 9

/**
 * いまの版のセーブデータ。第1章のはじめ（空港・タクシー・先生の授業。event_004・005）を終えて、自宅にいる。
 * progress・learning・stats・daily などは patch で上書きできる（足りない項目は空で埋める）。
 * stats.levelShown は既定で 0（まだ数えていない）。最初の操作で、レベルアップ・実績の知らせを出さずに精算する（Phase 4）
 */
export function saveAtHome(patch = {}) {
  const now = new Date().toISOString()
  const base = {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    progress: { currentLocationId: 'home', completedEvents: ['event_004', 'event_005'], activeEvent: null, storiesSeen: {}, booksRead: {}, notices: [] },
    learning: { words: {}, grammar: {}, conversations: {}, hangul: {}, listening: {}, review: {}, drills: {}, tests: {}, seen: {}, readings: {}, orders: {}, forms: {} },
    stats: { xp: 0, coins: 0, levelShown: 0 },
    achievements: {},
    home: { owned: {}, placement: {} },
    daily: { stamps: [], rewards: {} },
    note: { introSeen: false, sessions: 0, retry: [], xpDay: null },
  }
  return {
    ...base,
    ...patch,
    progress: { ...base.progress, ...patch.progress },
    learning: { ...base.learning, ...patch.learning },
    stats: { ...base.stats, ...patch.stats },
    daily: { ...base.daily, ...patch.daily },
    note: { ...base.note, ...patch.note },
  }
}

/**
 * ブラウザを、中で動いている処理（描画・GPU など）ごと止める。
 * Windows の Edge は、起動した処理がすぐに別の処理へ引き継いで終わるので、起動した処理を止めても残る。
 * 残ると作業フォルダ（profile）を使い続けて、次の e2e がフォルダを消せなくなる。
 * そこで、この e2e の作業フォルダを使っている処理だけを止める（ふだん使いのブラウザは止めない）
 */
function killBrowser(child, profileDir) {
  if (process.platform !== 'win32') {
    if (child !== null && child.exitCode === null && child.signalCode === null) child.kill()
    return
  }
  // 止めてから、終わりきるまで待つ（最大10秒）
  const script = [
    "function Find-E2E { Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' OR Name='chrome.exe'\" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($env:E2E_PROFILE_DIR) } }",
    'Find-E2E | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }',
    'for ($i = 0; $i -lt 40 -and @(Find-E2E).Count -gt 0; $i++) { Start-Sleep -Milliseconds 250 }',
  ].join('; ')
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: 'ignore', env: { ...process.env, E2E_PROFILE_DIR: profileDir } })
}

/**
 * ブラウザを開き、確認に使う関数をまとめて返す。
 * @param {string} name 出力フォルダの名前（e2e-output/<name>/ にスクリーンショットを書き出す）
 */
export async function openBrowser(name) {
  const url = process.argv[2]
  if (url === undefined) {
    console.error('使い方: node scripts/e2e/<スクリプト>.mjs <URL>（例: http://localhost:4173/seoul-life/）')
    process.exit(2)
  }
  const outDir = resolve('e2e-output', name)
  mkdirSync(outDir, { recursive: true })
  const profileDir = join(outDir, 'profile')
  // 前の e2e のブラウザが（途中で止まるなどして）残っていたら止める。終わったばかりで、まだファイルを使っていることもあるので、少し待って消し直す
  killBrowser(null, profileDir)
  for (let i = 0; ; i++) {
    try {
      rmSync(profileDir, { recursive: true, force: true })
      break
    } catch (e) {
      if (i >= 10) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
    }
  }

  const exe = BROWSER_CANDIDATES.find((p) => existsSync(p))
  if (exe === undefined) throw new Error('Edge か Chrome が見つかりません。環境変数 E2E_BROWSER に実行ファイルの場所を入れてください')
  const port = 9333 + Math.floor(Math.random() * 500)
  const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--disable-gpu', '--lang=ja',
    // スマホと同じく、利用者の操作の前には音を出させない（効果音の確認のため。BUG-002）
    '--autoplay-policy=user-gesture-required', 'about:blank'], { stdio: 'ignore' })
  // 途中でエラーになっても、ブラウザを残さない
  process.on('exit', () => killBrowser(browser, profileDir))

  let target
  for (let i = 0; i < 100 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
    } catch {
      // まだ起動中
    }
    if (!target) await sleep(200)
  }
  if (!target) throw new Error(`ブラウザに接続できません port=${port}`)

  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve)
    ws.addEventListener('error', () => reject(new Error(`ブラウザとの接続（CDP）を開けません port=${port}`)))
  })
  let nextId = 0
  /** 返事を待っている命令。id → { resolve, reject, method, timer } */
  const pending = new Map()
  const listeners = []
  /** 接続が切れた理由（切れたあとの命令は、すぐにこの理由でエラーにする） */
  let closedReason = null
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id !== undefined) {
      const p = pending.get(msg.id)
      if (p === undefined) return
      pending.delete(msg.id)
      clearTimeout(p.timer)
      if (msg.error) p.reject(new Error(`${p.method}: ${JSON.stringify(msg.error)}`))
      else p.resolve(msg.result)
    } else for (const l of listeners) l(msg)
  })
  // 接続が切れたら、待っている命令をまとめてエラーにする（BUG-013。待ったままだと Node が「unsettled top-level await」で終了コード13になり、理由も場所も出ない）
  const failAll = (reason) => {
    if (closedReason !== null) return
    closedReason = reason
    for (const [id, p] of pending) {
      pending.delete(id)
      clearTimeout(p.timer)
      p.reject(p.withCallSite(`ブラウザとの接続（CDP）が切れました（${reason}）。待っていた命令: ${p.method}`))
    }
  }
  ws.addEventListener('close', (ev) => failAll(`close code=${ev.code}${ev.reason ? ' ' + ev.reason : ''}`))
  // error のすぐあとに close が来るので、閉じたときのコードを理由に出せるよう少し待つ
  ws.addEventListener('error', () => setTimeout(() => failAll('error'), 200))
  /**
   * CDP の命令を送り、返事を待つ。timeoutMs を過ぎても返事がなければエラーにする（BUG-013）。
   * エラーには、命令を呼んだスクリプトの場所（スタック）を付ける
   */
  const send = (method, params = {}, timeoutMs = SEND_TIMEOUT_MS) => {
    const callSite = new Error()
    const withCallSite = (message) => {
      const e = new Error(message)
      e.stack = `Error: ${message}\n${callSite.stack.split('\n').slice(2).join('\n')}`
      return e
    }
    if (closedReason !== null) return Promise.reject(withCallSite(`ブラウザとの接続（CDP）が切れています（${closedReason}）。送れなかった命令: ${method}`))
    return new Promise((resolve, reject) => {
      const id = ++nextId
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(withCallSite(`ブラウザ（CDP）から ${timeoutMs / 1000}秒たっても返事がありません。命令: ${method}`))
      }, timeoutMs)
      pending.set(id, { resolve, reject, method, timer, withCallSite })
      ws.send(JSON.stringify({ id, method, params }))
    })
  }

  // コンソールのエラー・警告、通信の失敗、ダイアログを記録する
  const problems = []
  listeners.push((m) => {
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push(`console.${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`)
    if (m.method === 'Runtime.exceptionThrown') problems.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`)
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`log: ${m.params.entry.text} ${m.params.entry.url ?? ''}`)
    // e2e が自分で止めた通信（Network.setBlockedURLs。blockedReason が inspector）は数えない
    if (m.method === 'Network.loadingFailed' && !m.params.canceled && m.params.blockedReason !== 'inspector') problems.push(`network failed: ${m.params.errorText}`)
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) problems.push(`HTTP ${m.params.response.status}: ${m.params.response.url}`)
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {})
  })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Network.enable')

  // ヘッドレスのブラウザが、ときどき勝手にページを「見えない」（visibilityState が hidden）にする（Phase 6 区切り6。
  // 公開URL・手元の両方。原因はブラウザか Windows の側で、まだ分からない）。見えない間は、ゲームが決まりどおり BGM・音の出口を止め、
  // 画面も描かれないので、音の確かめが NG になり、写真の命令が返らずに止まる。そこで1秒ごとに本当の見え方を調べ、見えなければページを前に出す。
  // chapters は visibilityState を書きかえて「見えない」を確かめるので、書きかえる前の本当の値（Document.prototype の getter）で調べる
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__realVisibility = (() => { const g = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState').get; return () => g.call(document) })()`,
  })
  let hiddenFixes = 0
  const visibilityTimer = setInterval(async () => {
    if (closedReason !== null) return clearInterval(visibilityTimer)
    const r = await send('Runtime.evaluate', { expression: `typeof window.__realVisibility === 'function' ? window.__realVisibility() : document.visibilityState`, returnByValue: true }, 5_000).catch(() => null)
    if (r?.result?.value !== 'hidden') return
    hiddenFixes++
    console.log(`（ページが勝手に見えない状態になったので、前に出した。${hiddenFixes}回目）`)
    await send('Page.bringToFront').catch(() => {})
  }, 1_000)
  visibilityTimer.unref()

  const evaluate = async (expression) => {
    // ページの中で待つ式（phase4 の Service Worker の60秒など）があるので、ほかの命令より長く待つ
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, EVALUATE_TIMEOUT_MS)
    if (r.exceptionDetails) throw new Error(`evaluate: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`)
    return r.result.value
  }
  async function load(u = url) {
    const loaded = new Promise((r) => listeners.push((m) => m.method === 'Page.loadEventFired' && r()))
    await send('Page.navigate', { url: u })
    const callSite = new Error(`ページの読み込みが ${LOAD_TIMEOUT_MS / 1000}秒で終わりません: ${u}`)
    let timer
    await Promise.race([
      loaded,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(callSite), LOAD_TIMEOUT_MS)
      }),
    ]).finally(() => clearTimeout(timer))
    await sleep(500)
  }
  const reload = () => load(url)

  /** ボタンを文字で探して押す（▼ は無視する） */
  async function click(text, { within = 'body', exact = true } = {}) {
    const ok = await evaluate(`(() => {
      const els = [...document.querySelectorAll(${JSON.stringify(within)} + ' button')]
      // 設定を上に重ねている間、隠した下の画面（inert）のボタンは押さない（Phase 6 区切り3）
      const b = els.find(b => { const t = b.textContent.replace(/▼/g, '').trim(); return (${exact} ? t === ${JSON.stringify(text)} : t.includes(${JSON.stringify(text)})) && !b.disabled && !b.closest('[inert]') })
      if (!b) return false; b.click(); return true })()`)
    if (!ok) throw new Error(`ボタンが押せません: ${text}`)
    await sleep(120)
  }
  /** 会話の選択肢を韓国語で探して押す（フリガナは除いて比べる） */
  async function clickChoice(korean) {
    const ok = await evaluate(
      `(() => { const plain = (el) => { const c = el.cloneNode(true); c.querySelectorAll('rt').forEach(r => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() }; const b = [...document.querySelectorAll('.choice__button')].find(b => plain(b) === ${JSON.stringify(korean)} && !b.closest('[inert]')); if (!b || b.disabled) return false; b.click(); return true })()`,
    )
    if (!ok) throw new Error(`選択肢が押せません: ${korean}`)
    await sleep(120)
  }
  /** ゲーム内キーボードで字母を順に押す（複合母音 ㅝ などは ㅜ＋ㅓ のように分けて書く） */
  async function typeKeys(jamos) {
    for (const j of jamos) {
      if (j === ' ') await click('空白', { within: '.keyboard' })
      else {
        const ok = await evaluate(`(() => { const b = document.querySelector('.keyboard button[aria-label=${JSON.stringify(j)}]'); if (!b) return false; b.click(); return true })()`)
        if (!ok) throw new Error(`キーがありません: ${j}`)
      }
    }
    await sleep(100)
  }
  /**
   * 会話の答え方のタブを押す（label は「選んで答える」「書いて答える」「話して答える」）。
   * 答え方が3つのときはタブの文字が短くなる（選ぶ・書く・話す）ので、aria-label で探す。タブがなければ false
   */
  async function chooseMode(label) {
    const ok = await evaluate(
      `(() => { const b = document.querySelector('.mode-tab[aria-label=${JSON.stringify(label)}]'); if (!b) return false; if (b.getAttribute('aria-pressed') !== 'true') b.click(); return true })()`,
    )
    await sleep(100)
    return ok
  }
  const heading = () => evaluate(`document.querySelector('h1')?.innerText ?? ''`)
  /** main の文字（フリガナを除く） */
  const mainText = () => evaluate(`(() => { const m = document.querySelector('main'); if (!m) return ''; const c = m.cloneNode(true); c.querySelectorAll('rt').forEach(r => r.remove()); return c.textContent })()`)
  const saved = () => evaluate(`JSON.parse(localStorage.getItem('seoul-life:save') ?? 'null')`)
  const stepHeading = () => evaluate(`document.querySelector('.step-heading')?.innerText ?? ''`)
  const viewport = (width, height, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
  /** ページ全体のスクリーンショット */
  async function shot(fileName) {
    const data = await capture({ format: 'png', captureBeyondViewport: true })
    writeFileSync(join(outDir, `${fileName}.png`), Buffer.from(data, 'base64'))
  }
  /** 見えている範囲だけのスクリーンショット */
  async function view(fileName) {
    const data = await capture({ format: 'png' })
    writeFileSync(join(outDir, `${fileName}.png`), Buffer.from(data, 'base64'))
  }
  /**
   * 写真を撮る。返事がなければ、ページを前に出して1回だけ撮り直す（Phase 6 区切り6）。
   * ヘッドレスのブラウザが、ときどき画面を描かなくなり（ページの JS は動き、visibilityState が hidden）、
   * 写真の命令が返らずに止まることがあった（公開URL・手元の両方。どの画面かは決まっていない）。ゲームの作りの問題ではない。
   * 撮り直したときは、そのときのページの様子を出しておく（原因を調べるため）。
   */
  async function capture(params) {
    try {
      return (await send('Page.captureScreenshot', params, 15_000)).data
    } catch (e) {
      if (!String(e).includes('たっても返事がありません')) throw e
      const state = await evaluate(`({ visibility: document.visibilityState, focus: document.hasFocus() })`).catch((err) => String(err).slice(0, 80))
      console.log(`（写真の命令が15秒で返らないので、ページを前に出して撮り直す。ページの様子：${JSON.stringify(state)}）`)
      await send('Page.bringToFront')
      await sleep(500)
      return (await send('Page.captureScreenshot', params)).data
    }
  }
  /** localStorage を消して、設定（とセーブデータ）を入れてから読み込み直す */
  async function freshStart({ settings = FAST_SETTINGS, save = null } = {}) {
    await load(url)
    const items = [['seoul-life:settings', settings], ...(save === null ? [] : [['seoul-life:save', save]])]
    await evaluate(`localStorage.clear(); ${items.map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))})`).join('; ')}`)
    await reload()
  }

  /**
   * イベントの段階（おはなし・案内文・単語カード・「ハングルは読めますか？」）を、cond を満たすまで進める。
   * おはなしの選択は最初の返事を選ぶ。会話の答えは選ばない（会話は別に進める）
   */
  async function advanceEvent(cond, label) {
    for (let i = 0; i < 200; i++) {
      if (await evaluate(cond)) return
      const did = await evaluate(`(() => {
        const byText = (t) => [...document.querySelectorAll('main button')].find((b) => b.textContent.replace(/▼/g, '').trim() === t && !b.disabled)
        const c = document.querySelector('.story__choice-button'); if (c) { c.click(); return 'choice' }
        const n = document.querySelector('.dialogue__next'); if (n) { n.click(); return 'next' }
        for (const t of ['覚えた！', '次へ', '会話をはじめる', 'このまま物語を進める']) { const b = byText(t); if (b) { b.click(); return t } }
        return '' })()`)
      await sleep(did ? 120 : 250)
    }
    throw new Error(`進めません: ${label}`)
  }

  /** つづきから。物語の最初の（自動で始まる）イベントが始まったら、やめて施設の画面にする */
  async function continueToHome() {
    await click('つづきから')
    if (await evaluate(`!!document.querySelector('.event-header')`)) await click('やめる')
  }

  /** 画面の出入りの動き（有限のアニメーション）が終わるまで待つ（最大2秒） */
  const settle = () =>
    evaluate(`Promise.race([
      Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))),
      new Promise((r) => setTimeout(r, 2000)),
    ])`)

  const results = []
  const check = (label, ok, detail = '') => results.push([label, !!ok, ok ? '' : detail])
  /** 横スクロールがないこと、ボタンが44px以上あることを確かめる。
   *  画面の出入りの動き（有限のアニメーション）の途中で測ると 44px が 43.99px になるので、終わるのを待ってから測る（最大2秒。Phase 6 区切り3） */
  async function layoutCheck(label) {
    await settle()
    const r = await evaluate(`(() => {
      const small = [...document.querySelectorAll('button, input[type=radio], input[type=text]')].filter(b => !b.closest('.keyboard') && !b.classList.contains('ko-text--tap') && !b.closest('[inert]')).map(b => {
        const el = b.type === 'radio' ? b.closest('label') : b
        const r = el.getBoundingClientRect(); return { t: (b.textContent || b.value || b.type).trim().slice(0,12), w: Math.round(r.width), h: Math.round(r.height) } }).filter(x => x.w < 44 || x.h < 44)
      const keys = [...document.querySelectorAll('.keyboard button')].map(b => b.getBoundingClientRect()).filter(r => r.height < 44)
      return { overflowX: document.documentElement.scrollWidth > window.innerWidth, sw: document.documentElement.scrollWidth, small, lowKeys: keys.length }
    })()`)
    check(`${label}: 横スクロールなし・ボタン44px以上（キーボードは高さ44px以上）`, !r.overflowX && r.small.length === 0 && r.lowKeys === 0, JSON.stringify(r))
  }
  /** 単語・文法カードを n 枚めくって「覚えた！」まで押す */
  async function nextCards(n) {
    for (let i = 0; i < n - 1; i++) await click('次へ')
    await click('覚えた！')
  }

  /** 結果を表示してブラウザを閉じる。NG かコンソールの問題があれば終了コード 1 */
  async function finish() {
    for (const [label, ok, detail] of results) console.log(`${ok ? 'OK' : 'NG'}  ${label}${detail ? '  ' + detail : ''}`)
    const passed = results.filter((r) => r[1]).length
    console.log(`\n${passed}/${results.length} OK`)
    console.log(problems.length ? 'コンソール・通信の問題:\n' + problems.join('\n') : 'コンソールのエラー・警告、通信の失敗: なし')
    console.log(`スクリーンショット: ${outDir}`)
    // まずブラウザ自身に閉じてもらい（中の処理もまとめて終わる）、残った処理は止める
    await Promise.race([send('Browser.close').catch(() => {}), sleep(3000)])
    ws.close()
    killBrowser(browser, profileDir)
    process.exit(passed === results.length && problems.length === 0 ? 0 : 1)
  }

  /** CDP のイベント（Network.requestWillBeSent など）を受け取る関数を足す */
  const onEvent = (fn) => listeners.push(fn)

  return {
    url,
    outDir,
    send,
    onEvent,
    evaluate,
    load,
    reload,
    click,
    clickChoice,
    chooseMode,
    typeKeys,
    heading,
    mainText,
    saved,
    stepHeading,
    viewport,
    shot,
    view,
    freshStart,
    check,
    layoutCheck,
    settle,
    nextCards,
    advanceEvent,
    continueToHome,
    finish,
  }
}
