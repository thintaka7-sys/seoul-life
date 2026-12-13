// Phase 6 区切り3（表示・操作の改善）を、画面を操作して確かめる。
// - 読み込み中の画面（index.html に直接書いた題と「読み込み中…」。2秒たっても読み込み中なら4行目）。ゲームが始まると消える
// - タイトルのマップ：小さい絵を先に出し、元の絵が読めたら重ねる
// - 設定を今の画面の上に重ねて出す：イベントの会話・おはなし・「覚えよう」の小テスト・聞き取り・会話の「もう一度」の途中で
//   設定を開いて戻ると、続きから出る。設定のない画面（ノート・リスニング・練習）には設定のボタンがない
// - ブラウザの「戻る」：タイトル画面・セーブデータが読めない画面では、触ったあとに押してもサイトを離れずその画面のまま
// - 別解で正解したときの見え方（練習の書く問題・会話の書く問題・注文・第10章の自由に書く会話）の写真
// 読み上げは偽の音声（ヘッドレスの Edge の声に頼らない）。
// 使い方: node scripts/e2e/ux.mjs <URL> [--only alt] [--tag before]
//   --only alt：別解の写真だけ（直す前の版で撮るとき）。--tag：写真の名前の頭（既定 after）

import { readFileSync, readdirSync } from 'node:fs'
import { FAST_SETTINGS, openBrowser, saveAtHome, sleep } from './browser.mjs'

const args = process.argv.slice(3)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const tag = args.includes('--tag') ? args[args.indexOf('--tag') + 1] : 'after'

const b = await openBrowser('ux')
const { send, evaluate, load, reload, click, clickChoice, chooseMode, mainText, viewport, shot, view, freshStart, check, layoutCheck, url } = b

const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const events = new Map(readDir('events').map((e) => [e.id, e]))
const convs = new Map(readDir('scenarios').map((c) => [c.id, c]))
const vocab = readDir('vocabulary')
const grammar = readDir('grammar')
const manifest = JSON.parse(readFileSync(new URL('assets/manifest.json', dataDir), 'utf8'))
const T = '2026-12-01T10:00:00.000Z'
const chapterEvents = (max) => [...events.values()].filter((e) => e.chapter <= max).map((e) => e.id)

// 偽の読み上げ（韓国語の声がある端末のふり）
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const voice = { lang: 'ko-KR', name: 'e2e', localService: true, default: false, voiceURI: 'e2e-ko' }
    window.__spokenLog = []
    const synth = {
      speaking: false, pending: false, paused: false,
      getVoices: () => [voice],
      speak(u) {
        window.__spoken = u.text
        window.__spokenLog.push(u.text)
        setTimeout(() => { u.onstart?.(); setTimeout(() => u.onend?.({ elapsedTime: 0 }), 200) }, 10)
      },
      cancel() { window.__cancelled = (window.__cancelled ?? 0) + 1 }, pause() {}, resume() {},
      addEventListener() {}, removeEventListener() {},
    }
    class Utterance { constructor(text) { this.text = text; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1 } }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    window.SpeechSynthesisUtterance = Utterance
  })()`,
})
await send('Network.enable')
await send('Network.setBypassServiceWorker', { bypass: true })

const has = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`)
async function waitFor(cond, ms = 3000) {
  for (let t = 0; t < ms; t += 100) {
    if (await evaluate(cond)) return true
    await sleep(100)
  }
  return false
}
const squash = (s) => s.replace(/\s+/g, ' ').trim()
const choiceTexts = () => evaluate(`[...document.querySelectorAll('.answer .choice__button')].map((b) => { const c = b.cloneNode(true); c.querySelectorAll('rt, .option-mark').forEach((r) => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() })`)
async function fillInput(selector, text) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  await sleep(50)
}
/** 台詞・おはなしを1つ進める（選択肢・答えの欄があれば進めない）。進めたら true */
const advanceOnce = () =>
  evaluate(`(() => {
    if (document.querySelector('.answer')) return false
    // 直す前の版（.scene-holder がない）でも動くように
    const root = document.querySelector('.scene-holder:not([hidden])') ?? document
    // 人物の紹介カード（「会話をはじめる」）は #overlay-root に出る
    const byText = (t) => [...root.querySelectorAll('main button'), ...document.querySelectorAll('#overlay-root button')].find((b) => b.textContent.replace(/▼/g, '').trim() === t && !b.disabled)
    const n = root.querySelector('.dialogue__next'); if (n) { n.click(); return true }
    for (const t of ['次へ', '会話をはじめる']) { const b = byText(t); if (b) { b.click(); return true } }
    return false })()`)
/** 会話の答えの欄が出るまで進める */
async function untilAnswer(label) {
  for (let i = 0; i < 80; i++) {
    if (await has('.answer')) return
    await advanceOnce()
    await sleep(150)
  }
  await shot('stuck')
  throw new Error(`答えの欄が出ません：${label}\n${(await evaluate(`document.body.innerText`)).slice(0, 400)}`)
}
/** いまの往復に、選んで正しく答える（見えている選択肢の組から往復を見分ける） */
async function answerChoice(conv) {
  await chooseMode('選んで答える')
  const shown = (await choiceTexts()).map(squash).sort()
  const turn = conv.turns.find((t) => t.choices !== undefined && JSON.stringify(t.choices.map((c) => squash(c.korean)).sort()) === JSON.stringify(shown))
  if (turn === undefined) throw new Error(`${conv.id}：往復が分かりません ${JSON.stringify(shown)}`)
  await clickChoice((turn.choices.find((c) => c.correct) ?? turn.choices[0]).korean)
  await sleep(200)
}
/** 画面の様子（設定から戻ったあとに同じかを比べる） */
const snapshot = () =>
  evaluate(`(() => {
    const root = document.querySelector('.scene-holder:not([hidden])') ?? document
    const t = (sel) => root.querySelector(sel)?.textContent.replace(/\\s+/g, ' ').trim() ?? null
    const counter = (root.querySelector('main')?.innerText.match(/(\\d+)\\s*\\/\\s*(\\d+)/) ?? [null])[0]
    return { dialogue: t('.dialogue__text, .dialogue'), story: t('.story .dialogue__text, .story'), heading: t('.step-heading'), counter, judged: (root.querySelector('main')?.innerText ?? '').includes('正解'), answer: !!root.querySelector('.answer'), feedback: !!root.querySelector('.practice-feedback') }
  })()`)
/** 設定を開いて、隠れた下の画面・読み上げの止め方を確かめ、戻る */
async function openAndCloseSettings(P) {
  const before = await snapshot()
  const cancelled = await evaluate('window.__cancelled ?? 0')
  await evaluate(`[...document.querySelectorAll('.event-header button')].find((b) => b.textContent.trim() === '設定').click()`)
  await sleep(300)
  const open = await evaluate(`(() => { const h = document.querySelector('.scene-holder'); return { title: document.querySelector('main h1')?.textContent ?? '', hidden: h?.hidden === true, inert: h?.inert === true, cancelled: window.__cancelled ?? 0 } })()`)
  check(`${P}：設定を開くと、設定の画面が出て、下の画面は消さずに隠す（押せない）。読み上げを止める`, open.title === '設定' && open.hidden && open.inert && open.cancelled > cancelled, JSON.stringify(open))
  // 設定を1つ変えてから戻る（文字の大きさなどは変えず、フリガナの出し方）
  await click('戻る')
  await sleep(400)
  const after = await snapshot()
  return { before, after }
}

// ---------- 1. 読み込み中の画面 ----------
async function bootScreen() {
  const html = await (await fetch(url, { cache: 'no-store' })).text()
  const want = ['서울에서 살기', 'ソウルで暮らそう！', '読み込み中…', 'はじめて開くときは、少し時間がかかります']
  check('読み込み中の画面：index.html に題・副題・「読み込み中…」・4行目が直接書いてある', want.every((w) => html.includes(w)) && html.includes('class="boot"'), want.filter((w) => !html.includes(w)).join(','))
  check('読み込み中の画面：index.html に script は、ゲーム本体の読み込みのほかにない（4行目は JS を使わない）', (html.match(/<script/g) ?? []).length === 1, (html.match(/<script[^>]*>/g) ?? []).join(' '))
  // ゲーム本体を止めて、読み込み中の画面のままにする
  await send('Network.setBlockedURLs', { urls: ['*/assets/index-*.js'] })
  for (const [W, H, mobile] of [
    [375, 812, true],
    [1280, 800, false],
  ]) {
    await viewport(W, H, mobile)
    await load(url)
    await sleep(300)
    const early = await evaluate(`(() => { const cs = getComputedStyle(document.querySelector('.boot__slow')); return { boot: !!document.querySelector('.boot'), main: !!document.querySelector('main'), slow: cs.opacity, delay: cs.animationDelay, name: cs.animationName } })()`)
    await view(`${tag}-loading-${W}-0s`)
    await sleep(2400)
    const late = await evaluate(`getComputedStyle(document.querySelector('.boot__slow')).opacity`)
    await view(`${tag}-loading-${W}-2s`)
    check(`幅${W} 読み込み中の画面：すぐ出る（ゲームの画面はまだない）。4行目ははじめ見えず、2秒たつと見える`, early.boot && !early.main && early.slow === '0' && early.delay === '2s' && early.name === 'boot-show' && late === '1', JSON.stringify({ early, late }))
    const fits = await evaluate(`document.documentElement.scrollWidth <= innerWidth`)
    check(`幅${W} 読み込み中の画面：横スクロールなし`, fits)
  }
  await send('Network.setBlockedURLs', { urls: [] })
  await freshStart()
  check('読み込み中の画面：ゲームが始まると消え、タイトル画面になる', (await has('.screen--title')) && !(await has('.boot')))
}

// ---------- 2. タイトルのマップ（小さい絵 → 元の絵） ----------
async function titleMap() {
  const town = manifest.maps.town
  check('タイトルのマップ：小さい絵（約50KB）が一覧にある', town.small !== undefined && town.small.width < town.width)
  for (const [W, H, mobile] of [
    [375, 812, true],
    [1280, 800, false],
  ]) {
    await viewport(W, H, mobile)
    // 元の絵を止めると、小さい絵だけが出る
    await send('Network.setBlockedURLs', { urls: ['*/map/town.webp*'] })
    await freshStart()
    await waitFor(`[...document.querySelectorAll('.backdrop__sharp--small')].some((i) => i.complete && i.naturalWidth > 0)`)
    const s1 = await evaluate(`(() => ({ small: document.querySelector('.backdrop__sharp--small')?.getAttribute('src') ?? '', blur: document.querySelector('.backdrop__blur')?.getAttribute('src') ?? '', ready: !!document.querySelector('.backdrop__sharp--ready'), fullOpacity: getComputedStyle(document.querySelector('.backdrop__sharp--full')).opacity }))()`)
    check(`幅${W} タイトル：元の絵が読めるまで、小さい絵を出す（ぼかした部分も小さい絵）`, s1.small.includes('town_small') && s1.blur.includes('town_small') && !s1.ready && s1.fullOpacity === '0', JSON.stringify(s1))
    await view(`${tag}-title-${W}-small`)
    await send('Network.setBlockedURLs', { urls: [] })
    await reload()
    const ready = await waitFor(`!!document.querySelector('.backdrop__sharp--ready')`, 8000)
    await sleep(500)
    const s2 = await evaluate(`(() => ({ first: document.querySelector('.backdrop__sharp')?.getAttribute('src') ?? '', opacity: getComputedStyle(document.querySelector('.backdrop__sharp--full')).opacity }))()`)
    check(`幅${W} タイトル：元の絵が読めたら上に重ねる（最初の .backdrop__sharp は元の絵）`, ready && s2.first.includes('map/town.webp') && s2.opacity === '1', JSON.stringify(s2))
    const order = await evaluate(`(() => { const e = performance.getEntriesByType('resource'); const sm = e.find((x) => x.name.includes('town_small')); const full = e.find((x) => x.name.includes('map/town.webp')); return { smallEnd: Math.round(sm?.responseEnd ?? -1), fullStart: Math.round(full?.startTime ?? -1) } })()`)
    check(`幅${W} タイトル：元の絵は、小さい絵を読み終えてから読み始める（遅い回線で取り合わないように）`, order.smallEnd >= 0 && order.fullStart >= order.smallEnd, JSON.stringify(order))
    await view(`${tag}-title-${W}-full`)
    await layoutCheck(`幅${W} タイトル`)
  }
}

// ---------- 3. 設定を開いて戻ると、続きから ----------
async function settingsReturn() {
  await viewport(375, 812, true)
  const P = '幅375'
  const ch1 = chapterEvents(1)

  // (1) おはなし（event_004 の最初の段階）
  await freshStart({ save: saveAtHome({ progress: { completedEvents: [], activeEvent: { id: 'event_004', step: 0 } } }) })
  await click('つづきから')
  await waitFor(`!!document.querySelector('.story')`)
  for (let i = 0; i < 3; i++) {
    await evaluate(`document.querySelector('.dialogue__next')?.click()`)
    await sleep(250)
  }
  {
    const { before, after } = await openAndCloseSettings(`${P} おはなし`)
    check(`${P} おはなし：設定から戻ると、同じ台詞から続く（最初に戻らない）`, before.story !== null && before.story === after.story, JSON.stringify({ before: before.story, after: after.story }))
    await view(`${tag}-settings-return-story`)
  }

  // (2) イベントの会話（event_001 の会話 home_005。1往復目に答えたあと）
  const e001 = events.get('event_001')
  const convStep = e001.steps.findIndex((s) => s.type === 'conversation')
  const conv = convs.get(e001.steps[convStep].id)
  await freshStart({ save: saveAtHome({ progress: { completedEvents: ['event_004', 'event_005'], activeEvent: { id: 'event_001', step: convStep } } }) })
  await click('つづきから')
  await untilAnswer('event_001 の会話')
  const firstTurn = (await snapshot()).dialogue
  await answerChoice(conv)
  for (let i = 0; i < 3 && !(await has('.answer')); i++) {
    await advanceOnce()
    await sleep(200)
  }
  {
    const { before, after } = await openAndCloseSettings(`${P} イベントの会話`)
    check(`${P} イベントの会話：設定から戻ると、答えた往復のあと（2往復目）から続く`, JSON.stringify(before) === JSON.stringify(after) && before.answer && before.dialogue !== firstTurn, JSON.stringify({ firstTurn, before, after }))
    await view(`${tag}-settings-return-conversation`)
  }

  // (3) 「覚えよう」の小テスト（event_001 の最初の learn。2問目で）
  const learnStep = e001.steps.findIndex((s) => s.type === 'learn')
  await freshStart({ settings: { ...FAST_SETTINGS, wordQuiz: true }, save: saveAtHome({ progress: { completedEvents: ['event_004', 'event_005'], activeEvent: { id: 'event_001', step: learnStep } } }) })
  await click('つづきから')
  for (let i = 0; i < 30 && !(await has('.practice')); i++) {
    const did = await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((b) => ['次へ', '覚えた！'].includes(b.textContent.trim()) && !b.disabled); if (!b) return false; b.click(); return true })()`)
    await sleep(did ? 150 : 300)
  }
  await evaluate(`document.querySelector('.practice .quiz-option')?.click()`)
  await waitFor(`!!document.querySelector('.practice-feedback')`)
  await evaluate(`[...document.querySelectorAll('.practice-feedback button')].at(-1)?.click()`)
  await waitFor(`!document.querySelector('.practice-feedback')`)
  {
    const { before, after } = await openAndCloseSettings(`${P} 小テスト`)
    check(`${P} 小テスト：設定から戻ると、同じ問題（2問目）から続く`, (before.heading ?? '').includes('2 /') && JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }))
    await view(`${tag}-settings-return-quiz`)
  }

  // (4) 聞き取り（event_010 の listening。2問目で）
  const e010 = events.get('event_010')
  const listenStep = e010.steps.findIndex((s) => s.type === 'listening')
  const words = Object.fromEntries(vocab.filter((v) => v.chapter === undefined || v.chapter <= 3).map((v) => [v.id, { learnedAt: T, chapter: 1 }]))
  await freshStart({ save: saveAtHome({ progress: { currentLocationId: 'cafe', completedEvents: chapterEvents(3).filter((id) => id !== 'event_010'), activeEvent: { id: 'event_010', step: listenStep } }, learning: { words } }) })
  await click('つづきから')
  await waitFor(`!!document.querySelector('.practice, .listening')`)
  await evaluate(`[...document.querySelectorAll('main button')].find((b) => b.textContent.trim() === 'はじめる')?.click()`)
  await sleep(300)
  // 1問目に答えて、答えの表示（✓ 正解・✗ あなたの答え）が出たところで設定を開く
  await evaluate(`document.querySelector('.quiz-option')?.click()`)
  await waitFor(`(document.querySelector('.scene-holder main')?.innerText ?? '').includes('正解')`)
  {
    const { before, after } = await openAndCloseSettings(`${P} 聞き取り`)
    check(`${P} 聞き取り：設定から戻ると、答えた問題（答えの表示つき）のまま続く`, before.judged && before.counter !== null && JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }))
    await view(`${tag}-settings-return-listening`)
  }

  // (5) 会話の「もう一度」（第1章を終えたところ。1往復目に答えたあと）
  await freshStart({ save: saveAtHome({ progress: { completedEvents: ch1 } }) })
  await b.continueToHome()
  await click('勉強する（復習・練習・ハングル）')
  await click('会話をもう一度')
  const replayId = await evaluate(`(() => { const b = document.querySelector('.lesson-item'); b?.click(); return b?.textContent ?? '' })()`)
  await sleep(300)
  const replayConv = [...convs.values()].find((c) => (c.titleJa !== undefined && replayId.includes(c.titleJa)) || replayId.includes(c.id)) ?? conv
  await untilAnswer('会話をもう一度')
  const replayFirst = (await snapshot()).dialogue
  await answerChoice(replayConv).catch(async () => answerChoice(conv))
  for (let i = 0; i < 3 && !(await has('.answer')); i++) {
    await advanceOnce()
    await sleep(200)
  }
  await evaluate(`window.scrollTo(0, 120)`)
  await sleep(200)
  const y0 = await evaluate('Math.round(scrollY)')
  {
    const { before, after } = await openAndCloseSettings(`${P} 会話をもう一度`)
    const y1 = await evaluate('Math.round(scrollY)')
    check(`${P} 会話をもう一度：設定から戻ると、答えた往復のあとから続く（最初に戻らない）`, JSON.stringify(before) === JSON.stringify(after) && before.answer && before.dialogue !== replayFirst, JSON.stringify({ replayFirst, before, after }))
    check(`${P} 会話をもう一度：設定から戻ると、開く前のスクロール位置に戻す`, Math.abs(y1 - y0) <= 2, JSON.stringify({ y0, y1 }))
    await view(`${tag}-settings-return-replay`)
  }
  // 幅1280 でも1枚
  await viewport(1280, 800, false)
  await sleep(300)
  await shot(`${tag}-settings-return-replay-1280`)
  await viewport(375, 812, true)

  // (6) 設定のボタンがない画面（ノート・リスニング・練習）
  await freshStart({ save: saveAtHome({ progress: { completedEvents: ch1 }, learning: { words }, note: { introSeen: true } }) })
  await b.continueToHome()
  await click('勉強する（復習・練習・ハングル）')
  const noSettings = {}
  for (const name of ['ノートに書く', 'リスニング', '練習']) {
    await click(name, { exact: false })
    await sleep(300)
    noSettings[name] = await evaluate(`[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '設定')`)
    await evaluate(`[...document.querySelectorAll('main button')].find((b) => b.textContent.trim() === '戻る')?.click()`)
    await sleep(300)
  }
  check(`${P} ノート・リスニング・練習には設定のボタンがない（やりかけが消えることはない）`, Object.values(noSettings).every((v) => v === false), JSON.stringify(noSettings))
}

// ---------- 4. ブラウザの「戻る」 ----------
/** 本物のマウス操作でページを触る（ブラウザは、触ったあとに積んだ印だけを「戻る」で使う） */
async function touch() {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: 5, y: 5, button: 'left', clickCount: 1 })
  await sleep(200)
}
async function browserBack() {
  await viewport(375, 812, true)
  // タイトル画面
  await freshStart()
  const len0 = await evaluate('history.length')
  const state0 = await evaluate('history.state?.seoulLife ?? null')
  check('「戻る」：開いてすぐ（まだ触っていない）は、履歴に印を積まない（ブラウザが飛ばすため）', state0 === null, JSON.stringify({ len0, state0 }))
  await touch()
  const state1 = await evaluate('history.state?.seoulLife ?? null')
  check('「戻る」：タイトル画面でも、触ったあとは履歴に印を積む', state1 === true, JSON.stringify({ state1, len: await evaluate('history.length') }))
  const href = await evaluate('location.href')
  await evaluate('history.back()')
  await sleep(600)
  const t1 = await evaluate(`({ href: location.href, title: !!document.querySelector('.screen--title'), mark: history.state?.seoulLife ?? null })`)
  check('「戻る」：タイトル画面で押しても、サイトを離れずタイトル画面のまま（印を積み直す）', t1.href === href && t1.title && t1.mark === true, JSON.stringify(t1))
  await evaluate('history.back()')
  await sleep(600)
  const t2 = await evaluate(`({ href: location.href, title: !!document.querySelector('.screen--title') })`)
  check('「戻る」：続けてもう一度押しても、タイトル画面のまま', t2.href === href && t2.title, JSON.stringify(t2))

  // ほかの画面は今のとおり（施設 → マップ → タイトル）
  await freshStart({ save: saveAtHome() })
  await touch()
  await b.continueToHome()
  await evaluate('history.back()')
  await sleep(600)
  const m = await evaluate(`({ map: !!document.querySelector('.town-map'), title: !!document.querySelector('.screen--title') })`)
  check('「戻る」：施設の画面では今のとおりマップへ戻る', m.map && !m.title, JSON.stringify(m))

  // セーブデータが読めない画面
  await load(url)
  await evaluate(`localStorage.clear(); localStorage.setItem('seoul-life:settings', ${JSON.stringify(JSON.stringify(FAST_SETTINGS))}); localStorage.setItem('seoul-life:save', '{broken')`)
  await reload()
  await sleep(300)
  const errorShown = await has('.screen')
  const errText = await mainText()
  await touch()
  await evaluate('history.back()')
  await sleep(600)
  const e1 = await evaluate(`({ href: location.href, text: document.querySelector('main')?.textContent.slice(0, 40) ?? '' })`)
  check('「戻る」：セーブデータが読めない画面で押しても、サイトを離れずその画面のまま', errorShown && e1.href === href && errText.slice(0, 40) === e1.text, JSON.stringify({ e1, errText: errText.slice(0, 40) }))
}

// ---------- 5. 別解で正解したときの見え方（写真） ----------
async function alternatives() {
  const ja = (s) => s.replace(/\s+/g, '')
  // 練習の書く問題：別表記のある単語と文法だけを覚えたところ
  const altWords = vocab.filter((v) => (v.alternatives ?? []).length > 0 && ['vocab_014', 'vocab_051', 'vocab_052'].includes(v.id))
  const altGrammar = grammar.filter((g) => g.examples.some((e) => (e.alternatives ?? []).length > 0)).slice(0, 2)
  // 空白の違いだけの別表記（녹차라테 など）は別解として扱わないので、空白を除いても違うものを使う
  const realAlt = (model, alts) => (alts ?? []).find((a) => a.replace(/[\s.,?!]/g, '') !== model.replace(/[\s.,?!]/g, ''))
  const altOf = new Map(
    [...altWords.map((v) => [ja(v.japanese), realAlt(v.korean, v.alternatives)]), ...altGrammar.flatMap((g) => g.examples.map((e) => [ja(e.japanese), realAlt(e.korean, e.alternatives)]))].filter(([, a]) => a !== undefined),
  )
  const save = saveAtHome({
    progress: { completedEvents: chapterEvents(3) },
    learning: { words: Object.fromEntries(altWords.map((v) => [v.id, { learnedAt: T, chapter: 3 }])), grammar: Object.fromEntries(altGrammar.map((g) => [g.id, { learnedAt: T, chapter: 1 }])) },
  })
  for (const [W, H, mobile] of [
    [375, 812, true],
    [1280, 800, false],
  ]) {
    await viewport(W, H, mobile)
    const P = `幅${W}`
    // (1) 練習の書く問題
    await freshStart({ save })
    await b.continueToHome()
    await click('勉強する（復習・練習・ハングル）')
    let shotTaken = 0
    for (let round = 0; round < 25 && shotTaken < 1; round++) {
      if (!(await has('.practice'))) {
        await click('練習')
        await sleep(200)
        // 練習の種類を選ぶ画面：ぜんぶ
        await evaluate(`[...document.querySelectorAll('main button')].find((b) => /^(ぜんぶ|すべて|単語)/.test(b.textContent.trim()))?.click()`)
        await sleep(300)
      }
      for (let i = 0; i < 12 && (await has('.practice')); i++) {
        const q = await evaluate(`(() => { const p = document.querySelector('.practice'); return { write: !!p.querySelector('input[aria-label="答え（韓国語）"]'), ja: p.querySelector('.practice-ja__text')?.textContent.replace(/\\s+/g, '') ?? '', options: p.querySelectorAll('.quiz-option').length, tiles: p.querySelectorAll('.arrange__pool .letter-tile').length, feedback: !!p.querySelector('.practice-feedback') } })()`)
        if (q.feedback) {
          await evaluate(`[...document.querySelectorAll('.practice-feedback button')].at(-1)?.click()`)
          await sleep(200)
          continue
        }
        if (q.write && altOf.has(q.ja)) {
          await fillInput('input[aria-label="答え（韓国語）"]', altOf.get(q.ja))
          await click('答える')
          await waitFor(`!!document.querySelector('.practice-feedback')`)
          const fb = await evaluate(`document.querySelector('.practice-feedback')?.innerText ?? ''`)
          check(`${P} 別解（練習の書く問題）：「正解！」を出す`, fb.includes('正解！'), fb.slice(0, 80))
          if (tag === 'after') check(`${P} 別解（練習の書く問題）：模範解答は「ほかの言い方」として出す`, fb.includes('ほかの言い方') && !fb.includes('模範解答'), fb.slice(0, 120))
          await evaluate(`document.querySelector('.practice-feedback').scrollIntoView({ block: 'center' })`)
          await sleep(200)
          await view(`${tag}-alt-practice-write-${W}`)
          shotTaken++
          break
        }
        // ほかの問題は、てきとうに答えて進める
        if (q.write) {
          await fillInput('input[aria-label="答え（韓国語）"]', '모르겠어요')
          await click('答える')
        } else if (q.options > 0) await evaluate(`document.querySelector('.practice .quiz-option').click()`)
        else if (q.tiles > 0) {
          for (let k = 0; k < q.tiles; k++) await evaluate(`document.querySelector('.arrange__pool .letter-tile:not(:disabled)')?.click()`)
          await evaluate(`[...document.querySelectorAll('.practice button')].find((b) => b.textContent.trim() === '答える')?.click()`)
        } else await evaluate(`[...document.querySelectorAll('.practice button')].find((b) => /答え|はじめる/.test(b.textContent))?.click()`)
        await sleep(250)
      }
      // 終わりの画面
      await evaluate(`[...document.querySelectorAll('main button')].find((b) => /ほかの練習|もう一度/.test(b.textContent))?.click()`)
      await sleep(300)
    }
    check(`${P} 別解（練習の書く問題）：別表記のある問題が出て、写真を撮れた`, shotTaken === 1)

    // (2) 会話の書く問題（第1章 event_001 の home_006：「고맙습니다」の別解「감사합니다」）と (4) 第10章の自由に書く会話（cafe_014：「정말 재미있어요.」）
    for (const [eventId, label, name] of [
      ['event_001', '会話の書く問題（第1章）', 'conversation'],
      ['event_038', '第10章の自由に書く会話', 'free-answer'],
    ]) {
      const ev = events.get(eventId)
      const step = ev.steps.findIndex((s) => s.type === 'conversation' && convs.get(s.id).turns[0].freeAnswer?.answers.length > 1)
      const c = convs.get(ev.steps[step].id)
      const alt = c.turns[0].freeAnswer.answers[1]
      const before = chapterEvents(ev.chapter).filter((id) => id !== eventId && !(events.get(id).chapter === ev.chapter && id > eventId))
      await freshStart({ save: saveAtHome({ progress: { currentLocationId: ev.location, completedEvents: before, activeEvent: { id: eventId, step } } }) })
      await click('つづきから')
      await untilAnswer(label)
      if (!(await chooseMode('書いて答える'))) throw new Error(`${label}：書いて答えるのタブがありません`)
      await fillInput('.answer-input__field', alt)
      await click('答える')
      await sleep(500)
      const text = await evaluate(`(document.querySelector('.scene-holder:not([hidden]) main') ?? document.querySelector('main'))?.innerText ?? ''`)
      check(`${P} 別解（${label}「${alt}」）：「正解！」を出す`, text.includes('正解！'), text.slice(0, 160))
      if (tag === 'after') check(`${P} 別解（${label}）：模範解答は「ほかの言い方：…」として出す`, text.includes(`ほかの言い方：${c.turns[0].choices?.find((x) => x.correct)?.korean ?? c.turns[0].freeAnswer.answers[0]}`) && !text.includes('模範解答'), text.slice(0, 200))
      await view(`${tag}-alt-${name}-${W}`)
    }

    // (3) 注文（第3章 event_010 の order_001：メニューの品物を、模範と違う言い方で）
    const e010 = events.get('event_010')
    const orderStep = e010.steps.findIndex((s) => s.type === 'order')
    await freshStart({ save: saveAtHome({ progress: { currentLocationId: 'cafe', completedEvents: chapterEvents(3).filter((id) => id !== 'event_010' && id !== 'event_011'), activeEvent: { id: 'event_010', step: orderStep } } }) })
    await click('つづきから')
    await waitFor(`!!document.querySelector('.order-step')`)
    await evaluate(`[...document.querySelectorAll('main button')].find((b) => b.textContent.includes('注文する'))?.click()`)
    await sleep(300)
    await chooseMode('書いて答える')
    await evaluate(`[...document.querySelectorAll('.mode-tab')].find((b) => b.textContent.trim() === '書く')?.click()`)
    await fillInput('.answer-input__field', '아메리카노 두 잔이요')
    await click('答える')
    await sleep(600)
    const orderText = await evaluate(`(document.querySelector('.scene-holder:not([hidden]) main') ?? document.querySelector('main'))?.innerText ?? ''`)
    check(`${P} 別解（注文「아메리카노 두 잔이요」）：「注文できました！」を出し、模範解答は出さない`, orderText.includes('注文できました！') && !orderText.includes('模範解答'), orderText.slice(0, 200))
    await shot(`${tag}-alt-order-${W}`)
  }
}

if (only === null || only === 'boot') await bootScreen()
if (only === null || only === 'title') await titleMap()
if (only === null || only === 'settings') await settingsReturn()
if (only === null || only === 'back') await browserBack()
if (only === null || only === 'alt') await alternatives()
await b.finish()
