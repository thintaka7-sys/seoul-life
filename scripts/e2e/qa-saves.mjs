// Antigravity の検証（docs/archive/QA_PHASE9.md。Phase 8 は docs/archive/QA_PHASE8.md、Phase 6 は docs/archive/QA_PHASE6.md、Phase 5 は docs/archive/QA_PHASE5.md）の (B) の各項目について、用意したセーブデータ（qa/phase9-saves/）を
// 設定の画面の「ファイルから読み込む」で読み込み、その項目の始まりの画面まで行けることを確かめる（Phase 5 区切り8・Phase 6 区切り6・Phase 8 の検証の準備・Phase 9 区切り5）。
// Phase 9 の項目（「P9-B2a」のように QA_PHASE9 の番号で書く）、Phase 8 の項目（「P8-B1」のように QA_PHASE8 の番号で書く）、Phase 6 で足した項目（小テスト・ノート）と、Phase 5 の項目（「P5-B1」のように Phase 5 の番号で書く）。
// Antigravity が最初の一歩で詰まらないようにするための確かめ。項目の中身（正解になるか など）は Antigravity が確かめる。
// 項目ごとにタイムアウト（ITEM_TIMEOUT_MS）を付け、1つが詰まってもほかの項目は続ける。
// 使い方: node scripts/e2e/qa-saves.mjs <URL> [--dir qa/phase9-saves]   （写真は e2e-output/qa-saves/）

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { openBrowser, sleep } from './browser.mjs'
import { FURNITURE_ALL, FURNITURE_EXTRA, SAVE_POINTS } from './save-points.mjs'

const dirArg = process.argv.indexOf('--dir')
const SAVES_DIR = resolve(dirArg > 0 ? process.argv[dirArg + 1] : 'qa/phase9-saves')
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
  if (!existsSync(path)) throw new Error(`セーブデータ ${path} がありません（playthrough.mjs --from 1 --save-points qa/phase9-saves で作る）`)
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
/** 施設の名前から、地区の名前（地区の切り替えがあるときに使う） */
const districtOf = (name) => {
  const loc = JSON.parse(readFileSync(resolve('src/data/locations/locations.json'), 'utf8')).find((l) => l.nameJa === name)
  return JSON.parse(readFileSync(resolve('src/data/districts/districts.json'), 'utf8')).find((d) => d.id === loc?.district)?.nameJa
}
/** マップを開いて、施設に行く（地区の切り替えが要れば切り替える） */
async function goTo(name, districtName = districtOf(name)) {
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
/** 施設の画面の「もう一度遊ぶ」に、そのイベントの目標のボタンがあるか */
const replayButton = (id) => evaluate(`[...document.querySelectorAll('.replays button')].some((b) => b.textContent.trim() === ${JSON.stringify(events.find((e) => e.id === id).objectiveJa)} && !b.disabled)`)
/** 自宅の「勉強する」→「ドリル・テスト」の一覧のボタンの文字 */
async function drillList() {
  if ((await title()) !== '自宅') await goTo('自宅')
  await click('勉強する（復習・練習・ハングル）')
  await sleep(300)
  await click('ドリル・テスト')
  await sleep(400)
  return evaluate(`[...document.querySelectorAll('.lesson-list button')].map((b) => b.textContent.trim())`)
}
/** 第2部で足した基礎ドリル（イベントで出し分けない。区切り1 の Q3） */
const PART2_DRILLS = ['色と服', '反対の意味の言葉', '体の具合', '天気と予定', 'できる・しなければ・から〜まで']

const ITEMS = [
  // --- Phase 8 の項目（QA_PHASE8.md の番号） ---
  ['P8-B1 新しい図（遊び直しで文法カード）', 'all-clear', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    check('P8-B1：自宅の「もう一度遊ぶ」に、grammar_030 の出る event_067 と grammar_024 の出る event_049 がある', (await replayButton('event_067')) && (await replayButton('event_049')))
    await view('P8-B1-all-clear-replays')
  }],
  ['P8-B2 第1部の文法カードの図（遊び直し）', 'all-clear', async () => {
    const want = { 自宅: ['event_007', 'event_021', 'event_037'], 駅: ['event_025'], 市場: ['event_027'], カフェ: ['event_029'] }
    for (const [name, ids] of Object.entries(want)) {
      if ((await title()) !== name) await goTo(name)
      for (const id of ids) check(`P8-B2：${name}の「もう一度遊ぶ」に ${id}（${events.find((e) => e.id === id).objectiveJa}）がある`, await replayButton(id))
    }
    await view('P8-B2-all-clear-cafe')
  }],
  ['P8-B3 基礎ドリルの一覧（第11章の前）', 'ch11-start', async () => {
    const list = await drillList()
    const missing = PART2_DRILLS.filter((t) => !list.some((x) => x.includes(t)))
    check('P8-B3：第11章の前から、第2部の基礎ドリル（色と服〜できる・しなければ・から〜まで）が一覧に出る', missing.length === 0, `出ていない：${missing.join('・')}`)
    check('P8-B3：ドリル「方向・位置」が一覧にある', list.some((x) => x.includes('方向・位置')))
    await view('P8-B3-drill-list')
  }],
  ['P8-B4a 第11章 服屋に入る前', 'ch11-clothes-shop', async () => {
    if ((await title()) !== '駅') await goTo('駅')
    check(`P8-B4a：駅の画面に「${actionOf('event_046')}」がある（event_046）`, await eventButton(actionOf('event_046')))
    check('P8-B4a：駅の画面に、服を買う（注文する）ボタンがない（eventOnly）', !(await evaluate(`[...document.querySelectorAll('.actions button')].some((b) => b.textContent.includes('注文する') || b.textContent.includes('買う'))`)))
    await view('P8-B4a-ch11-station')
  }],
  ['P8-B4b 第11章 服の買い物', 'ch11-clothes-order', async () => {
    await resumeEvent()
    check('P8-B4b：event_047 の、服の買い物（.order-step）から始まる', await waitFor(`!!document.querySelector('.order-step')`), (await mainText()).slice(0, 200))
    // 注文の画面の立ち絵は .stage__portrait ではないので、人物の印（data-character）で探す
    check('P8-B4b：服屋の店員（clothes_clerk）の立ち絵が出る', await evaluate(`!!document.querySelector('[data-character="clothes_clerk"]')`))
    await view('P8-B4b-ch11-order')
  }],
  ['P8-B5a 第12章 大きなカフェ（開いた所）', 'ch12-big-cafe', async () => {
    await goTo('大きなカフェ', '繁華街')
    check(`P8-B5a：大きなカフェの画面に「${actionOf('event_051')}」があり、店員（big_cafe_staff）が立つ`, (await eventButton(actionOf('event_051'))) && (await person()) === 'big_cafe_staff', String(await person()))
    await view('P8-B5a-big-cafe')
  }],
  ['P8-B5b 第12章 大きなカフェで注文し直す', 'ch13-start', async () => {
    await goTo('大きなカフェ', '繁華街')
    await click('注文する（メニューを見る）')
    check('P8-B5b：大きなカフェの施設の画面から、注文（メニューと答える画面）が開く', await waitFor(`!!document.querySelector('.order-step') || !!document.querySelector('.order')`), (await mainText()).slice(0, 200))
    await view('P8-B5b-big-cafe-order')
  }],
  ['P8-B6a 第13章 病院へ行く前', 'ch13-hospital-lobby', async () => {
    if ((await title()) !== '駅') await goTo('駅')
    check(`P8-B6a：駅の画面に「${actionOf('event_056')}」がある（event_056）`, await eventButton(actionOf('event_056')))
    await view('P8-B6a-ch13-station')
  }],
  ['P8-B6b 第13章 病院（診察の前）', 'ch13-hospital', async () => {
    await goTo('病院', '繁華街')
    check(`P8-B6b：病院の画面に「${actionOf('event_057')}」があり、医師（doctor）が立つ`, (await eventButton(actionOf('event_057'))) && (await person()) === 'doctor', String(await person()))
    await view('P8-B6b-hospital')
  }],
  ['P8-B6c 第13章のあと 病院に注文はない', 'ch14-start', async () => {
    await goTo('病院', '繁華街')
    check('P8-B6c：病院の画面に「注文する」がない', !(await evaluate(`[...document.querySelectorAll('.actions button')].some((b) => b.textContent.includes('注文する'))`)))
    await view('P8-B6c-hospital-no-order')
  }],
  ['P8-B7 第14章 雪の公園の前', 'ch14-snow-park', async () => {
    await goTo('公園')
    check(`P8-B7：公園の画面に「${actionOf('event_062')}」がある（event_062）`, await eventButton(actionOf('event_062')))
    await view('P8-B7-ch14-park')
  }],
  ['P8-B8a 第15章の始まり', 'ch15-start', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    check(`P8-B8a：自宅の画面に「${actionOf('event_067')}」がある（event_067）`, await eventButton(actionOf('event_067')))
    await view('P8-B8a-ch15-start')
  }],
  ['P8-B8b 第15章 ソウル駅の前', 'ch15-seoul-station', async () => {
    if ((await title()) !== '駅') await goTo('駅')
    check(`P8-B8b：駅の画面に「${actionOf('event_069')}」がある（event_069）`, await eventButton(actionOf('event_069')))
    await view('P8-B8b-ch15-station')
  }],
  ['P8-B8c 第15章 KTX の前', 'ch15-ktx', async () => {
    if ((await title()) !== '駅') await goTo('駅')
    check(`P8-B8c：駅の画面に「${actionOf('event_072')}」がある（event_072）`, await eventButton(actionOf('event_072')))
    await view('P8-B8c-ch15-ktx')
  }],
  // P8-B9（第11〜15章の家具11点）は、Phase 9 の furniture-all（第16〜20章の家具10点）に替えた（P9-B7）
  // --- Phase 9 の項目（docs/archive/QA_PHASE9.md の番号） ---
  ['P9-B2a 第16章の始まり（釜山）', 'ch16-start', async () => {
    await goTo('おばあさんの家', '釜山')
    check(`P9-B2a：釜山のおばあさんの家の画面に「${actionOf('event_073')}」があり、おばあさん（grandmother）が立つ`, (await eventButton(actionOf('event_073'))) && (await person()) === 'grandmother', String(await person()))
    await view('P9-B2a-ch16-grandma-house')
  }],
  ['P9-B2b 第16章 魚市場・海辺（好きな順）', 'ch16-busan-visits', async () => {
    await goTo('魚市場', '釜山')
    check(`P9-B2b：魚市場の画面に「${actionOf('event_076')}」がある（event_076）`, await eventButton(actionOf('event_076')))
    await view('P9-B2b-ch16-fish-market')
    await goTo('海辺', '釜山')
    check(`P9-B2b：海辺の画面に「${actionOf('event_077')}」がある（event_077）`, await eventButton(actionOf('event_077')))
    await view('P9-B2b-ch16-beach')
  }],
  ['P9-B3a 第17章 映画館（開いた所）', 'ch17-cinema', async () => {
    await goTo('映画館', '繁華街')
    check(`P9-B3a：映画館の画面に「${actionOf('event_080')}」があり、映画館の人（cinema_staff）が立つ`, (await eventButton(actionOf('event_080'))) && (await person()) === 'cinema_staff', String(await person()))
    await view('P9-B3a-cinema')
  }],
  ['P9-B3b 第17章 映画館の売店の注文', 'ch17-cinema-order', async () => {
    await resumeEvent()
    check('P9-B3b：event_080 の、売店の注文（.order-step）から始まる', await waitFor(`!!document.querySelector('.order-step')`), (await mainText()).slice(0, 200))
    await view('P9-B3b-cinema-order')
  }],
  ['P9-B4a 第18章 コンビニの引っ越し祝いの買い物', 'ch18-store-order', async () => {
    await resumeEvent()
    check('P9-B4a：event_086 の、コンビニの買い物（.order-step）から始まる', await waitFor(`!!document.querySelector('.order-step')`), (await mainText()).slice(0, 200))
    await view('P9-B4a-store-order')
  }],
  ['P9-B4b 第18章 引っ越し祝いの前', 'ch18-party', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    check(`P9-B4b：自宅の画面に「${actionOf('event_088')}」がある（event_088）`, await eventButton(actionOf('event_088')))
    await view('P9-B4b-ch18-party')
  }],
  ['P9-B5a 第19章 2冊目の絵本', 'ch19-book', async () => {
    await resumeEvent()
    check('P9-B5a：event_091 の、絵本（.book-step）から始まる', await waitFor(`!!document.querySelector('.book-step')`))
    await view('P9-B5a-ch19-book')
  }],
  ['P9-B5b 第19章 カフェに先生が立つ', 'ch19-cafe-teacher', async () => {
    await goTo('カフェ')
    check(`P9-B5b：カフェの画面に「${actionOf('event_092')}」があり、先生（teacher）が立つ`, (await eventButton(actionOf('event_092'))) && (await person()) === 'teacher', String(await person()))
    await view('P9-B5b-ch19-cafe-teacher')
  }],
  ['P9-B6a 第20章の始まり', 'ch20-start', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    check(`P9-B6a：自宅の画面に「${actionOf('event_094')}」がある（event_094）`, await eventButton(actionOf('event_094')))
    await view('P9-B6a-ch20-start')
  }],
  ['P9-B6b 第20章 花見の誘いの途中', 'ch20-visits-1', async () => {
    const h = String(await hud())
    check('P9-B6b：HUD が「好きな順に：…（残り2）」（家の前のスジン・市場が残り）', h.startsWith('好きな順に：') && h.endsWith('（残り2）'), h)
    await view('P9-B6b-ch20-visits-1')
  }],
  ['P9-B6c 第20章 市場の花見の買い物', 'ch20-market-order', async () => {
    await resumeEvent()
    check('P9-B6c：event_097 の、市場の注文（.order-step）から始まり、おかみ（market_vendor）が出る', (await waitFor(`!!document.querySelector('.order-step')`)) && (await evaluate(`!!document.querySelector('[data-character="market_vendor"]')`)), (await mainText()).slice(0, 200))
    await view('P9-B6c-ch20-market-order')
  }],
  ['P9-B6d 第20章 桜の公園の前', 'ch20-cherry-park', async () => {
    await goTo('公園')
    check(`P9-B6d：公園の画面に「${actionOf('event_098')}」がある（event_098。施設の画面にはだれも立たない）`, (await eventButton(actionOf('event_098'))) && (await person()) === null, String(await person()))
    await view('P9-B6d-ch20-park')
  }],
  ['P9-B6e 第20章 最後のイベントの前', 'ch20-last', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    check(`P9-B6e：自宅の画面に「${actionOf('event_099')}」がある（event_099）`, await eventButton(actionOf('event_099')))
    await view('P9-B6e-ch20-last')
  }],
  ['P9-B6f 全部を終えたあとの実績', 'all-clear', async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    await click('実績')
    await sleep(500)
    const done = await evaluate(`!!document.querySelector('.achievement--done[data-id="achievement_026"]')`)
    check('P9-B6f：実績の一覧のいちばん下に「第2部クリア」があり、達成している', done && (await evaluate(`[...document.querySelectorAll('.achievement-list > li')].at(-1)?.dataset.id === 'achievement_026'`)))
    await evaluate(`document.querySelector('[data-id="achievement_026"]')?.scrollIntoView({ block: 'center' })`)
    await sleep(300)
    await view('P9-B6f-achievements')
  }],
  ['P9-B7 家具（第16〜20章の10点）', FURNITURE_ALL.file, async () => {
    if ((await title()) !== '自宅') await goTo('自宅')
    await click('部屋を飾る（家具）')
    await sleep(800)
    await click('持ち物', { within: 'main' })
    await sleep(500)
    const t = await mainText()
    const names = JSON.parse(readFileSync(resolve('src/data/furniture/furniture.json'), 'utf8')).filter((f) => FURNITURE_ALL.all.includes(f.id)).map((f) => f.nameJa)
    const missing = names.filter((n) => !t.includes(n))
    check(`P9-B7：持ち物に、第16〜20章の家具${names.length}点がすべて出る`, missing.length === 0, `出ていない：${missing.join('・')}`)
    await view('P9-B7-items')
  }],
  ['P9-B8 基礎ドリルの一覧（出てきた章の順）', 'all-clear', async () => {
    await drillList()
    // 基礎ドリルの一覧（最初の .lesson-list。2つ目は章末テスト）
    const list = await evaluate(`[...(document.querySelector('.lesson-list')?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim())`)
    check('P9-B8：基礎ドリルの一覧の最後は「〜とき」「第2部のまとめ」（ID の順＝出てきた章の順）', list.length >= 2 && list.at(-2).includes('「〜とき」') && list.at(-1).includes('第2部のまとめ'), list.slice(-3).join(' / '))
    check('P9-B8：基礎ドリルの一覧の最初は「数字（漢数詞）」', String(list[0]).includes('数字（漢数詞）'), String(list[0]))
    await view('P9-B8-drill-list')
  }],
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
for (const p of [...SAVE_POINTS.map((x) => x.file), FURNITURE_ALL.file, ...(extraFile === null ? [] : [extraFile])]) {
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
