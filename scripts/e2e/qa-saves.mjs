// Antigravity の検証（docs/archive/QA_PHASE6.md。Phase 5 は docs/archive/QA_PHASE5.md）の (B) の各項目について、用意したセーブデータ（qa/phase6-saves/）を
// 設定の画面の「ファイルから読み込む」で読み込み、その項目の始まりの画面まで行けることを確かめる（Phase 5 区切り8・Phase 6 区切り6）。
// Phase 6 で足した項目（小テスト・ノート）と、Phase 6 の (B) でも使う Phase 5 の項目（「P5-B1」のように Phase 5 の番号で書く）。
// Antigravity が最初の一歩で詰まらないようにするための確かめ。項目の中身（正解になるか など）は Antigravity が確かめる。
// 項目ごとにタイムアウト（ITEM_TIMEOUT_MS）を付け、1つが詰まってもほかの項目は続ける。
// 使い方: node scripts/e2e/qa-saves.mjs <URL> [--dir qa/phase6-saves]   （写真は e2e-output/qa-saves/）

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { openBrowser, sleep } from './browser.mjs'
import { FURNITURE_EXTRA, SAVE_POINTS } from './save-points.mjs'

const dirArg = process.argv.indexOf('--dir')
const SAVES_DIR = resolve(dirArg > 0 ? process.argv[dirArg + 1] : 'qa/phase6-saves')
const ITEM_TIMEOUT_MS = 120_000

const b = await openBrowser('qa-saves')
const { evaluate, click, viewport, view, freshStart, check, send, mainText } = b

const has = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`)
const hud = () => evaluate(`document.querySelector('.hud__objective')?.textContent.replace(/^目標/, '') ?? null`)
const title = () => evaluate(`document.querySelector('h1')?.textContent.trim() ?? ''`)
const person = () => evaluate(`document.querySelector('.stage .stage__portrait')?.dataset.character ?? null`)
/** 地区の切り替え：[{ name, pressed, target }]。切り替えがなければ [] */
const tabs = () => evaluate(`[...document.querySelectorAll('.district-tab')].map((t) => ({ name: t.childNodes[0]?.textContent.trim(), pressed: t.getAttribute('aria-pressed') === 'true', target: t.textContent.includes('目標') }))`)
/** マップに出ている、目標の印の付いた施設の名前 */
const mapTargets = () => evaluate(`[...document.querySelectorAll('.town-map button')].filter((b) => b.textContent.includes('目標')).map((b) => b.querySelector('.town-map__label')?.textContent.replace('目標', '').trim())`)

/** 待つ：条件（式）が true になるまで（最大 ms） */
async function waitFor(cond, ms = 8000) {
  for (let t = 0; t < ms; t += 150) {
    if (await evaluate(cond)) return true
    await sleep(150)
  }
  return false
}

/** 何もない状態から、設定の画面の「ファイルから読み込む」でセーブデータを読み込み、タイトルの「つづきから」を押す */
async function importSave(file) {
  const path = resolve(SAVES_DIR, `${file}.json`)
  if (!existsSync(path)) throw new Error(`セーブデータ ${path} がありません（playthrough.mjs --from 1 --save-points qa/phase6-saves で作る）`)
  await freshStart()
  await click('設定')
  await sleep(300)
  const { result } = await send('Runtime.evaluate', { expression: `document.querySelector('[data-testid="import-file"]')` })
  await send('DOM.setFileInputFiles', { files: [path], objectId: result.objectId })
  if (!(await waitFor(`!!document.querySelector('.import-save__confirm')`))) throw new Error(`${file}：読み込みの確認が出ません：${await mainText()}`)
  await click('このデータで始める')
  if (!(await waitFor(`(document.querySelector('main')?.textContent ?? '').includes('セーブデータを読み込みました')`))) throw new Error(`${file}：「読み込みました」が出ません`)
  await click('つづきから')
  await waitFor(`!!document.querySelector('.hud__objective') || !!document.querySelector('.event-header')`)
  await sleep(400)
}
/** マップを開いて、施設に行く（地区の切り替えが要れば切り替える） */
async function goTo(name, districtName) {
  if (!(await has('.town-map'))) await click('外に出る（マップへ）')
  await sleep(300)
  if (districtName !== undefined) {
    await evaluate(`(() => { const t = [...document.querySelectorAll('.district-tab')].find((t) => t.childNodes[0]?.textContent.trim() === ${JSON.stringify(districtName)}); if (t && t.getAttribute('aria-pressed') !== 'true') t.click() })()`)
    await sleep(200)
  }
  const ok = await evaluate(`(() => { const b = [...document.querySelectorAll('.town-map button')].find((b) => b.querySelector('.town-map__label')?.textContent.replace('目標', '').trim() === ${JSON.stringify(name)}); if (!b || b.disabled) return false; b.click(); return true })()`)
  if (!ok) throw new Error(`マップから「${name}」に行けません`)
  await waitFor(`document.querySelector('h1')?.textContent.trim() === ${JSON.stringify(name)}`)
  await sleep(300)
}
/**
 * 途中のイベントの続きに入る。ふつうは「つづきから」で、そのままイベントの続きの画面になる。
 * 施設の画面が出たときは、いちばん上の「…（つづきから）」を押す
 */
async function resumeEvent() {
  if (!(await has('.event-header'))) await click('（つづきから）', { exact: false })
  check('途中のセーブデータ：「つづきから」で、イベントの続き（イベントの見出し）に入る', await waitFor(`!!document.querySelector('.event-header')`))
  await sleep(600)
}
/** 施設の画面に、文字で始まるイベントのボタンがあるか */
const eventButton = (text) => evaluate(`[...document.querySelectorAll('.actions button')].some((b) => b.textContent.startsWith(${JSON.stringify(text)}) && !b.disabled)`)
const events = (await import('node:fs')).readdirSync(resolve('src/data/events')).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(resolve('src/data/events', f), 'utf8')))
const actionOf = (id) => events.find((e) => e.id === id).actionJa
/** すべて終えたときの HUD の目標の言葉（ゲームの allDoneText と同じ：いちばん後ろの章の allDoneJa。Phase 8 の Q5） */
const ALL_DONE_TEXT = JSON.parse(readFileSync(resolve('src/data/chapters/chapters.json'), 'utf8')).find((c) => c.chapter === Math.max(...events.map((e) => e.chapter)))?.allDoneJa

const extraFile = existsSync(resolve(SAVES_DIR, `${FURNITURE_EXTRA.file}.json`)) ? FURNITURE_EXTRA.file : null

// ---------- (B) の各項目：始めるセーブデータと、始まりの画面まで行く手順 ----------
const ITEMS = [
  // --- Phase 6 で足した項目（docs/archive/QA_PHASE6.md の番号） ---
  ['B1 小テスト（第1章の最初の「覚えよう」）', 'ch01-first-learn', async () => {
    await resumeEvent()
    const ok = await waitFor(`!!document.querySelector('.learn-card')`)
    const heading = await evaluate(`document.querySelector('.step-heading')?.textContent ?? ''`)
    check('B1：event_004 の「覚えよう」（単語カード）から始まる', ok && heading.includes('覚えよう'), heading)
    await view('B1-ch01-first-learn')
  }],
  ['B2 ノート（もう一度書く）', 'note-retry', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    await click('勉強する（復習・練習・ハングル）')
    await sleep(300)
    await click('ノートに書く')
    await sleep(400)
    const retry = await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.trim().startsWith('もう一度書く（')); return b ? { text: b.textContent.trim(), disabled: b.disabled } : null })()`)
    check('B2：ノートの範囲の画面に「もう一度書く（2語）」が出て、押せる（先生の説明は見たあと）', retry?.text === 'もう一度書く（2語）' && !retry.disabled, JSON.stringify(retry))
    await view('B2-note-retry')
  }],
  // --- Phase 5 の項目（Phase 5 の番号。Phase 6 の (B) では B9 で P5-B1・B4・B6・B9・B10 を使う） ---
  ['P5-B1 第5章 タメ口に丁寧語で答える', 'ch05-tameguchi', async () => {
    await resumeEvent()
    await waitFor(`!!document.querySelector('.conversation')`)
    const t = await mainText()
    check('P5-B1：会話 park_003（ハナ）が始まり、「言うこと」に「タメ口で「うん、いいよ！」と答えよう」が出る', (await has('.conversation')) && t.includes('タメ口で「うん、いいよ！」と答えよう'), t.slice(0, 200))
    await view('P5-B1-ch05-tameguchi')
  }],
  ['P5-B2 第6章 絵本', 'ch06-book', async () => {
    await resumeEvent()
    check('P5-B2：本屋のイベントの、絵本の段階（.book-step）から始まる', await waitFor(`!!document.querySelector('.book-step')`))
    await view('P5-B2-ch06-book')
  }],
  ['P5-B3a 第7章 地区（1つだけ）', 'ch07-start', async () => {
    await click('外に出る（マップへ）')
    await sleep(400)
    const t = await tabs()
    check('P5-B3a：第7章の始まり（市場が開く前）は、地区の切り替えを出さない', t.length === 0, JSON.stringify(t))
    check('P5-B3a：マップの目標は「駅」', JSON.stringify(await mapTargets()) === JSON.stringify(['駅']), JSON.stringify(await mapTargets()))
    await view('P5-B3a-ch07-map')
  }],
  ['P5-B3b 第8章 地区（2つ）', 'ch08-start', async () => {
    await click('外に出る（マップへ）')
    await sleep(400)
    const t = await tabs()
    check('P5-B3b：市場が開いたあとは、地区の切り替え（家の近く・繁華街）を出し、目標（カフェ）のある家の近くを先に出す', t.length === 2 && t.find((x) => x.pressed)?.name === '家の近く', JSON.stringify(t))
    check('P5-B3b：マップの目標は「カフェ」', JSON.stringify(await mapTargets()) === JSON.stringify(['カフェ']), JSON.stringify(await mapTargets()))
    await view('P5-B3b-ch08-map')
  }],
  ['P5-B3c 第10章 ほかの地区の「● 目標」', 'ch10-visits-2', async () => {
    await click('外に出る（マップへ）')
    await sleep(400)
    const t = await tabs()
    check('P5-B3c：訪問の途中（自宅・市場が残り）は、いる地区（家の近く）を出し、繁華街の切り替えに「● 目標」', t.find((x) => x.pressed)?.name === '家の近く' && t.find((x) => x.name === '繁華街')?.target === true, JSON.stringify(t))
    await view('P5-B3c-ch10-map-town')
  }],
  ['P5-B4 第7章 市場の注文', 'ch08-start', async () => {
    await goTo('市場', '繁華街')
    await click('注文する（メニューを見る）')
    check('P5-B4：市場の注文（メニューと、書く・話すで答える画面）が出る', await waitFor(`!!document.querySelector('.order-step') || !!document.querySelector('.order')`), (await mainText()).slice(0, 200))
    await view('P5-B4-market-order')
  }],
  ['P5-B5 第8章 時計の図', 'ch08-clock', async () => {
    await resumeEvent()
    for (let i = 0; i < 12 && !(await has('.figure--clock')); i++) {
      await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((b) => b.textContent.trim() === '次へ' && !b.disabled); b?.click() })()`)
      await sleep(400)
    }
    const n = await evaluate(`document.querySelectorAll('.figure--clock').length`)
    check('P5-B5：単語カードを「次へ」で進めると、文法カード（grammar_016）に時計の図が出る', n >= 1, `時計 ${n}個`)
    await evaluate(`document.querySelector('.figure--clock')?.scrollIntoView({ block: 'center' })`)
    await sleep(300)
    await view('P5-B5-ch08-clock')
  }],
  ['P5-B6 第9章 場面の背景・名札だけの人物', 'ch09-start', async () => {
    await goTo('駅')
    check(`B6：駅の画面に「${actionOf('event_033')}」がある（event_033）`, await eventButton(actionOf('event_033')))
    await view('P5-B6-ch09-station')
  }],
  ['P5-B7 第9章 薬剤師', 'ch09-pharmacy', async () => {
    await goTo('薬局', '繁華街')
    check(`B7：薬局の画面に「${actionOf('event_035')}」があり、薬剤師（pharmacist）が立つ`, (await eventButton(actionOf('event_035'))) && (await person()) === 'pharmacist', String(await person()))
    await view('P5-B7-ch09-pharmacy')
  }],
  ['P5-B8 第9章 顔の図（ドリル「体の部分」）', 'ch09-start', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    await click('勉強する（復習・練習・ハングル）')
    await sleep(300)
    await click('ドリル・テスト')
    await sleep(300)
    await click('体の部分', { exact: false, within: '.lesson-list' })
    await sleep(500)
    for (let i = 0; i < 3 && !(await has('.figure--image')); i++) {
      await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((b) => /^(はじめる|始める|次へ)/.test(b.textContent.trim()) && !b.disabled); b?.click() })()`)
      await sleep(400)
    }
    check('P5-B8：ドリル「体の部分」に、体の図（絵）が出る', await has('.figure--image'), (await mainText()).slice(0, 200))
    await view('P5-B8-body-drill')
  }],
  ['P5-B9a 第10章の始まり', 'ch10-start', async () => {
    check(`B9a：自宅の画面に「${actionOf('event_037')}」がある（event_037）`, await eventButton(actionOf('event_037')))
    await view('P5-B9a-ch10-start')
  }],
  ['P5-B9b 第10章 訪問の途中', 'ch10-visits-2', async () => {
    const h = await hud()
    check('P5-B9b：HUD が「好きな順に：自宅・市場（残り2）」', h === '好きな順に：自宅・市場（残り2）', String(h))
    await view('P5-B9b-ch10-visits-2')
  }],
  ['P5-B10 ポジャンマチャの手前', 'ch10-before-pocha', async () => {
    if ((await title()) !== '市場') await goTo('市場', '繁華街')
    check(`B10：市場の画面に「${actionOf('event_042')}」がある（event_042）`, await eventButton(actionOf('event_042')))
    await view('P5-B10-ch10-before-pocha')
  }],
  ['P5-B11 全部を終えたときの HUD', 'all-clear', async () => {
    // all-clear は、そのセーブデータを作ったときのイベントをすべて終えた所。あとから章が入ったら（Phase 6 の qa/phase6-saves は第10章まで。Phase 8 で第11章が入った）、
    // HUD は全部を終えたときの言葉ではなく、まだのイベントのうちファイルで最初のものの目標になる
    const done = JSON.parse(readFileSync(resolve(SAVES_DIR, 'all-clear.json'), 'utf8')).save.progress.completedEvents
    const next = events.find((e) => !done.includes(e.id))
    if (next === undefined) check('P5-B11：HUD が全部を終えたときの言葉', (await hud()) === ALL_DONE_TEXT, String(await hud()))
    else check(`P5-B11：HUD が、このセーブデータのあとに入った章の最初のイベント（${next.id}）の目標`, String(await hud()).startsWith(next.objectiveJa), String(await hud()))
    await view('P5-B11-all-clear')
  }],
  ['P5-B12 家具（花びん・コートハンガー）', extraFile ?? 'all-clear', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    await click('部屋を飾る（家具）')
    await sleep(800)
    await view('P5-B12-room')
    const t = await mainText()
    check('P5-B12：部屋を飾る画面で、花びん（第10章でもらう。窓のそば）が置いてある', t.includes('3. 窓のそば花びん'), t.slice(0, 300))
    await click('カタログ', { within: 'main' })
    await sleep(500)
    const coat = await evaluate(`(() => { const li = document.querySelector('.catalog-item[data-id="furniture_034"]'); const buy = li && [...li.querySelectorAll('button')].find((b) => b.textContent.trim() === '買う'); return { shown: !!li, buyable: !!buy && !buy.disabled, state: li?.querySelector('.catalog-item__state')?.textContent ?? '' } })()`)
    check('P5-B12：カタログにコートハンガーが出て、そのレベル・コインで買える（「買う」が押せる）', coat.shown && coat.buyable, JSON.stringify(coat))
    await evaluate(`document.querySelector('.catalog-item[data-id="furniture_034"]')?.scrollIntoView({ block: 'center' })`)
    await sleep(300)
    await view('P5-B12-catalog-coat-rack')
  }],
  ['P5-B13 幅320 で言葉が途中で折れない', 'ch10-visits-2', async () => {
    await viewport(320, 700, true)
    await sleep(400)
    const rest = await evaluate(`(() => { const n = document.querySelector('.hud__objective .nowrap'); return n ? { text: n.textContent, boxes: n.getClientRects().length } : null })()`)
    check('P5-B13（幅320）：HUD の「（残り2）」が1つのまとまりで出る（行の途中で折れない）', rest?.text === '（残り2）' && rest.boxes === 1, JSON.stringify(rest))
    await view('P5-B13-320-hud')
    await goTo('自宅')
    const study = await evaluate(`(() => { const b = [...document.querySelectorAll('.actions button')].find((x) => x.textContent === '勉強する（復習・練習・ハングル）'); const n = b?.querySelector('.nowrap'); return n ? { boxes: n.getClientRects().length, height: Math.round(b.getBoundingClientRect().height) } : null })()`)
    check('P5-B13（幅320）：自宅の「勉強する（復習・練習・ハングル）」の「（復習・練習・ハングル）」が1つのまとまりで出る（「ハング／ル）」と折れない）', study?.boxes === 1, JSON.stringify(study))
    await evaluate(`[...document.querySelectorAll('.actions button')].find((x) => x.textContent.startsWith('勉強する'))?.scrollIntoView({ block: 'center' })`)
    await sleep(300)
    await view('P5-B13-320-study-button')
    await viewport(375, 760, true)
  }],
]

await viewport(375, 760, true)
for (const p of [...SAVE_POINTS.map((x) => x.file), ...(extraFile === null ? [] : [extraFile])]) {
  check(`セーブデータ ${p}.json がある`, existsSync(resolve(SAVES_DIR, `${p}.json`)))
}
for (const [label, file, run] of ITEMS) {
  const t0 = Date.now()
  try {
    await Promise.race([
      (async () => {
        await importSave(file)
        await run()
      })(),
      new Promise((_, reject) => setTimeout(() => reject(new Error(`${ITEM_TIMEOUT_MS / 1000}秒で終わりません`)), ITEM_TIMEOUT_MS)),
    ])
    console.log(`${label}（${file}）：${Math.round((Date.now() - t0) / 1000)}秒`)
  } catch (e) {
    check(`${label}（${file}）：始まりの画面まで行ける`, false, e instanceof Error ? e.message : String(e))
    await view(`stuck-${label.split(' ')[0]}`).catch(() => {})
  }
}
await b.finish()
