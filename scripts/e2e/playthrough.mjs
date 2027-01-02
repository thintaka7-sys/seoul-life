// 第4章以降の物語を、教材のデータ（src/data/events など）に沿って最初から最後まで遊ぶ（Phase 5 区切り0）。
// chapters.mjs（第1〜3章）は画面の細かい動きを章ごとに書いて確かめる。こちらは教材を足すだけで動くよう、
// イベントの段階（steps）を順に進めて、次のことを確かめる：
// - 前提（requires）を満たしたイベントを、マップから施設に行って始められる（start: "auto" は自動で始まる）
// - おはなし・案内文・単語カード・コラムを進められる。会話は正解の選択肢で答え、ふり返りが出ない
// - 読み物の問題に教材の答えで全問正解できる。注文は、メニューの最初の品物を書いて注文できる
// - 聞き取りは、読み上げが使えれば全問正解、使えなければ飛ばす案内が出る
// - 章の終わりの画面に「第N章 クリア」と章の題が出る。unlocks の施設が開いた知らせが出る
// - イベントを終えると施設の画面に戻り、終えたイベントとして記録される
// - 好きな順のイベント（前提を満たしたイベントが複数。第10章）：マップの目標の印が始められる施設すべてに付き、HUD が「好きな順に：…（残りn）」。
//   --order reverse で、ファイルと逆の順に遊ぶ。まだ前提を満たしていないイベントのボタンは出ない。全部を終えたら HUD に、いちばん後ろの章の終わりの言葉（chapters.json の allDoneJa）
// - 段階の種類ごとに、横スクロールなし・ボタン44px以上。仮データの印（reviewed: false）が出ない
// - 単語の小テスト（GAME_SPEC 4-2。Phase 6）：各章の最初の単語の「覚えよう」だけ設定でオンにし、問題の数・形・選択肢・最後のもう一度・
//   終わりの画面・復習の記録を確かめる（偽の読み上げで「聞いて選ぶ」も出す）。幅の最後に、日付を1日進めて今日の復習に出ることも確かめる
// 使い方: node scripts/e2e/playthrough.mjs <URL> [--from 4] [--to 10] [--width 320|375|1280|both] [--shots] [--order forward|reverse]
//   --from 1 にすると、はじめから（第1章）遊ぶ。2以上なら、その前の章のイベントを終えたセーブデータから始める。
//   教材が --from の章にまだなければ、その旨を出して終わる（終了コード 0）。
//   --save-points <フォルダ>：Antigravity の検証用に、決めた場所（save-points.mjs）に来るたびに、そこまでのセーブデータを
//   書き出しファイルの形で書く（--from 1・--order forward で。2つの幅なら、最初の幅の分だけ）。docs/archive/QA_PHASE5.md

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import { openBrowser, saveAtHome, sleep } from './browser.mjs'
import { FURNITURE_ALL, FURNITURE_EXTRA, SAVE_POINTS, writeExport } from './save-points.mjs'

const args = process.argv.slice(3)
const option = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback
}
const FROM = Number(option('--from', '4'))
// --shots：--from 以降の章の、イベントごと・段階の種類ごとの最初の画面を撮る（章の見た目の確認用。e2e-output/playthrough/step-幅-イベント-段階.png）
const SHOTS = args.includes('--shots')
// --ios：iPhone の音の扱いをまねる（偽の navigator.audioSession を入れ、最初の「はじめから／つづきから」を本物のマウス操作で押して音の出口を作る）。
//   URL に ?debug=audio を付けると、終わったときに音の記録を e2e-output/playthrough/audio-log-幅.txt に書き出す
const IOS = args.includes('--ios')
const TO = Number(option('--to', '99'))
// --order reverse：前提を満たしたイベントが複数あるとき（好きな順のイベント）、ファイルで後のものから遊ぶ（ふだんは forward：ファイルで先のものから）
const ORDER = option('--order', 'forward')
const SAVE_POINTS_DIR = option('--save-points', null)
const WIDTHS = { 320: [[320, 640, true]], 375: [[375, 760, true]], 1280: [[1280, 800, false]], both: [[375, 760, true], [1280, 800, false]] }[option('--width', 'both')]
if (!Number.isInteger(FROM) || FROM < 1 || !Number.isInteger(TO) || TO < FROM || WIDTHS === undefined || !['forward', 'reverse'].includes(ORDER) || (SAVE_POINTS_DIR !== null && (FROM !== 1 || ORDER !== 'forward'))) {
  console.error('使い方: node scripts/e2e/playthrough.mjs <URL> [--from 4] [--to 10] [--width 320|375|1280|both] [--shots] [--order forward|reverse] [--save-points <フォルダ>（--from 1 だけ）]')
  process.exit(2)
}

// ---------- 教材（データの並び順は、ファイル名順 → ファイルの中の順。ゲームと同じ） ----------
const readJson = (p) => JSON.parse(readFileSync(new URL(`../../src/data/${p}`, import.meta.url), 'utf8'))
// レベル（GAME_SPEC 7-2。src/game/progression/level.ts と同じ計算）：表（balance.json の levels.thresholds）の最後より先は、stepAfter ずつ増える。
// 表は Lv.15 まで。Lv.16 の家具（第26章のハンビョルのペンライト。Phase 10 区切り6）で初めて表の外に出た（それまでの表の数だけ数える書き方では Lv.15 と出ていた）
const LEVELS = readJson('game/balance.json').levels
const thresholdOf = (level) => (level <= 1 ? 0 : (LEVELS.thresholds[level - 1] ?? LEVELS.thresholds.at(-1) + (level - LEVELS.thresholds.length) * LEVELS.stepAfter))
const levelOfXp = (xp) => {
  let level = 1
  while (thresholdOf(level + 1) <= xp) level++
  return level
}
const readDir = (d) =>
  readdirSync(new URL(`../../src/data/${d}/`, import.meta.url))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => readJson(`${d}/${f}`))
const byId = (list) => new Map(list.map((x) => [x.id, x]))
const events = readDir('events')
const eventsById = byId(events)
const convs = byId(readDir('scenarios'))
const readings = byId(readDir('readings'))
const orders = byId(readDir('orders'))
const menus = byId(readDir('menus'))
const vocab = byId(readDir('vocabulary'))
const locations = byId(readDir('locations'))
const listeningSentences = readDir('listening')
const furniture = readDir('furniture')
const stories = byId(readDir('stories'))
const grammars = byId(readDir('grammar'))
const columns = byId(readDir('columns'))
const books = byId(readDir('books'))
const districts = readDir('districts')
const characters = byId(readDir('characters'))
const achievements = readDir('achievements')
/** 名前と立ち絵のある人物か（名札だけの人物・声だけのものでない） */
const hasPortrait = (id) => characters.get(id)?.name !== undefined && characters.get(id)?.voiceOnly !== true
/**
 * 施設の画面に立つ人（ゲームの src/game/characters/figure.ts と同じ決め方）：次のイベントの最初の会話を施設の中で話すなら、その相手。
 * 名札だけの人物・施設の外で話す・会話がない・次のイベントがほかの施設なら、そこで働いている人（staff）。どちらもいなければ null
 */
function personAt(locationId, next) {
  if (next !== undefined && next.location === locationId) {
    let background = locationId
    for (const s of next.steps) {
      if (s.type === 'background') background = s.id
      if (s.type !== 'conversation') continue
      const partner = background === locationId ? convs.get(s.id)?.character : undefined
      if (partner !== undefined && hasPortrait(partner)) return partner
      break
    }
  }
  const staff = locations.get(locationId)?.staff
  return staff !== undefined && hasPortrait(staff) ? staff : null
}
const stagePerson = `document.querySelector('.stage .stage__portrait')?.dataset.character ?? null`
const initialLocations = readJson('game/balance.json').initialLocations
/** 終えたイベントから、開いている施設 */
const unlockedBy = (completed) => new Set([...initialLocations, ...events.filter((e) => completed.has(e.id)).flatMap((e) => e.unlocks ?? [])])
/** いま始められるイベント（ゲームの availableEvents と同じ：途中のイベントがあればそれだけ。なければ前提を満たした未完了のものすべて。ファイルの順） */
function availableIn(progress) {
  const active = progress.activeEvent === null ? undefined : eventsById.get(progress.activeEvent.id)
  if (active !== undefined) return [active]
  const done = new Set(progress.completedEvents)
  return events.filter((e) => !done.has(e.id) && e.requires.every((r) => done.has(r)))
}
/** すべて終えたときの HUD の目標の言葉（ゲームの src/game/events/objective.ts の allDoneText と同じ：いちばん後ろの章の allDoneJa。Phase 8 の Q5） */
const ALL_DONE_TEXT = readJson('chapters/chapters.json').find((c) => c.chapter === Math.max(...events.map((e) => e.chapter)))?.allDoneJa
/**
 * 施設の「もう一度遊ぶ」（区切り2 のあと）：章ごとの開け閉めできる見出し（「第17章」と章の題名。おはなしのアルバムと同じ書き方。新しい章が上）。
 * はじめは、いちばん新しい章だけが開いている。見出しを押すと開き、ほかの画面から戻ると、また新しい章だけが開いた形に戻る（保存しない）
 */
async function checkReplays(locationId, W, done) {
  const P = `${W} もう一度遊ぶ（${locations.get(locationId)?.nameJa ?? locationId}）`
  await goTo(locationId, P, undefined)
  await sleep(200)
  const mine = events.filter((e) => e.location === locationId && done.has(e.id))
  const chapters = [...new Set(mine.map((e) => e.chapter))].sort((a, b) => b - a)
  const want = chapters.map((c) => ({ heading: `第${c}章　${chapterTitles.get(c)}`, buttons: mine.filter((e) => e.chapter === c).map((e) => e.objectiveJa) }))
  const read = `[...document.querySelectorAll('.replays .replays__chapter')].map((d) => ({ heading: d.querySelector('summary').textContent.trim(), open: d.open, buttons: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()), shown: [...d.querySelectorAll('button')].filter((b) => b.checkVisibility()).length, summaryHeight: d.querySelector('summary').getBoundingClientRect().height }))`
  const got = await evaluate(read)
  check(`${P}：章ごとの見出しが新しい章から（${want.map((g) => g.heading.split('　')[0]).join('・')}）。見出しの中のボタンは、その章で終えたイベント`, JSON.stringify(got.map((g) => ({ heading: g.heading, buttons: g.buttons }))) === JSON.stringify(want), JSON.stringify(got.map((g) => g.heading)))
  check(`${P}：はじめは、いちばん新しい章だけが開いている（ほかは閉じていて、ボタンは見えない）`, got.every((g, i) => g.open === (i === 0) && g.shown === (i === 0 ? g.buttons.length : 0)), JSON.stringify(got.map((g) => [g.open, g.shown])))
  check(`${P}：見出しの高さは 44px 以上`, got.every((g) => g.summaryHeight >= 44), got.map((g) => g.summaryHeight).join(','))
  await shot(`${W}-replays-${locationId}`)
  if (got.length >= 2) {
    // 2つめの章の見出しを押すと開く
    await evaluate(`document.querySelectorAll('.replays .replays__summary')[1].click()`)
    await sleep(200)
    const opened = await evaluate(read)
    check(`${P}：閉じた見出し（${opened[1].heading}）を押すと開き、ボタンが見える`, opened[1].open && opened[1].shown === opened[1].buttons.length && opened[0].open)
    // マップへ出て戻ると、また新しい章だけが開いた形（開け閉めは保存しない）
    await click('外に出る（マップへ）')
    await sleep(200)
    await goTo(locationId, P, undefined)
    await sleep(200)
    const again = await evaluate(read)
    check(`${P}：マップへ出て戻ると、また新しい章だけが開いている（開け閉めは保存しない）`, again.every((g, i) => g.open === (i === 0)), JSON.stringify(again.map((g) => g.open)))
  }
}
const hudText = () => evaluate(`document.querySelector('.hud__objective')?.textContent.replace(/^目標/, '') ?? null`)
const anyOrderText = (available) => `好きな順に：${[...new Set(available.map((e) => locations.get(e.location)?.nameJa ?? e.location))].join('・')}（残り${available.length}）`
/** 好きな順のイベントを確かめた幅（マップの写真は幅ごとに1回） */
const anyOrderShot = new Set()
const bookXp = readJson('game/balance.json').xp.book
const cgManifest = readJson('assets/manifest.json').cg ?? {}
const bgManifest = readJson('assets/manifest.json').backgrounds ?? {}
const sfxManifest = readJson('assets/audio.json').sfx ?? {}
/** 場面の背景のキー（そのイベントの施設の背景・引っ越したばかりの部屋でないもの。ほかの施設の背景は入れる：市場で始めるお祝いのポジャンマチャ pocha など）。イベントの段階とおはなしの scene に出てくる順 */
const sceneBackgroundsOf = (ev) => {
  const keys = ev.steps.flatMap((s) =>
    s.type === 'background' ? [s.id] : s.type === 'story' ? (stories.get(s.id)?.beats ?? []).filter((b) => b.type === 'scene' && typeof b.background === 'string').map((b) => b.background) : [],
  )
  return keys.filter((k, i) => k !== ev.location && k !== 'home_moving' && bgManifest[k] !== undefined && keys[i - 1] !== k)
}
/**
 * 施設の外の背景から、施設の中（そのイベントの施設の背景）にもどる所（第18章の event_085 の玄関 → 部屋、第19章の story_068 の道 → 本屋など）。
 * [外の背景, 施設の背景] の組。sceneBackgroundsOf は施設の背景を入れないので、もどる所はこちらで確かめる（Phase 9 区切り4）
 */
const returnsInsideOf = (ev) => {
  const keys = ev.steps.flatMap((s) =>
    s.type === 'background' ? [s.id] : s.type === 'story' ? (stories.get(s.id)?.beats ?? []).filter((b) => b.type === 'scene' && typeof b.background === 'string').map((b) => b.background) : [],
  )
  return keys.flatMap((k, i) => (i > 0 && k === ev.location && keys[i - 1] !== ev.location && keys[i - 1] !== 'home_moving' && bgManifest[keys[i - 1]] !== undefined && bgManifest[k] !== undefined ? [[keys[i - 1], k]] : []))
}
/** おはなしの台詞の話者のうち、名札だけで出るもの（主人公・名前のない人物・声だけのもの）と、その名札の言葉 */
const storyPlatesOf = (ev) => {
  const plates = new Map()
  for (const s of ev.steps.filter((x) => x.type === 'story')) {
    for (const beat of stories.get(s.id)?.beats ?? []) {
      if (beat.type !== 'line') continue
      if (beat.speaker === 'player') plates.set('player', 'あなた')
      else if (characters.get(beat.speaker)?.name === undefined) plates.set(beat.speaker, characters.get(beat.speaker)?.roleJa ?? beat.speaker)
    }
  }
  return plates
}
/** おはなしで鳴らす、音のファイルのある場面の効果音（ゲームの中で作る音は、ファイルを読み込まないので除く） */
const storySfxFilesOf = (ev) => [
  ...new Set(ev.steps.filter((x) => x.type === 'story').flatMap((s) => (stories.get(s.id)?.beats ?? []).filter((b) => b.type === 'sfx' && sfxManifest[b.id] !== undefined).map((b) => b.id))),
]
/** そのイベントのおはなしで出す一枚絵のキー（画像があるものだけ。GAME_SPEC 3-2） */
const cgOfEvent = (ev) =>
  ev.steps.filter((s) => s.type === 'story').flatMap((s) => (stories.get(s.id)?.beats ?? []).filter((b) => b.type === 'scene' && typeof b.image === 'string' && cgManifest[b.image] !== undefined).map((b) => b.image))
/** 確認待ち（reviewed: false）のおはなしがあるイベント。仮データの印が出てよい（story_016 は第6章と一緒に ChatGPT の確認を受ける） */
const DRAFT_EVENTS = new Set(events.filter((e) => e.steps.some((s) => s.type === 'story' && stories.get(s.id)?.reviewed === false)).map((e) => e.id))
/** 場所の曲を確かめた場所（幅ごと） */
const bgmChecked = new Set()
/** 時計の図・コラムを確かめた段階（幅ごと） */
const clocksChecked = new Set()
/** 読み込んだ効果音のファイル（段階を進めるたびに performance の記録から集める。幅ごとに空にする） */
const sfxLoaded = new Set()
const columnChecked = new Set()
const chapterTitles = new Map(readDir('chapters').map((c) => [c.chapter, c.titleJa]))

const targets = events.filter((e) => e.chapter >= FROM && e.chapter <= TO)
if (targets.length === 0) {
  console.log(`第${FROM}章${TO === 99 ? '以降' : `〜第${TO}章`}のイベントは、まだ教材（src/data/events）にありません。確かめることはないので終わります。`)
  process.exit(0)
}
const chaptersInRange = [...new Set(targets.map((e) => e.chapter))].sort((a, b) => a - b)

const b = await openBrowser('playthrough')
const { evaluate, click, clickChoice, chooseMode, mainText, saved, viewport, shot, freshStart, check, layoutCheck, settle, send, reload } = b

/**
 * 頼んだ音声のファイル（CDP の Network.requestWillBeSent で見る）。曲を流したかは、読み込みが終わった記録（resource timing）か、
 * 頼んだことのどちらかで確かめる。通信の遅い環境では、5秒では読み込みが終わらないことがあった（QA_REPORT BUG-013）
 */
const requestedAudio = new Set()
/**
 * 頼んだ効果音のファイル（Network.requestWillBeSent。ページを開き直しても消さない。幅ごとに空にする）。
 * おはなしで鳴らした効果音のファイルは、読み込みが終わる前に小テストのためにページを開き直すと、resource timing に残らない。
 * 公開URLで初めてそのファイルを取りに行く幅375 の最初のイベントで、そうなることがあった（QA_REPORT BUG-020）。そこで、頼んだことでも確かめる
 */
const sfxRequested = new Set()
b.onEvent((m) => {
  if (m.method === 'Network.requestWillBeSent' && m.params.request.url.includes('/audio/sfx/')) sfxRequested.add(m.params.request.url.split('?')[0])
  // resource timing と同じく、ページを開き直したら数え直す
  if (m.method === 'Page.frameNavigated' && m.params.frame.parentId === undefined) requestedAudio.clear()
  if (m.method === 'Network.requestWillBeSent' && m.params.request.url.includes('/audio/')) requestedAudio.add(m.params.request.url)
})
/** 効果音のファイル（audio/sfx/〜.mp3）を、頼んだか読み込んだ記録があるか */
const sfxHeard = (src) => [...sfxRequested, ...sfxLoaded].some((n) => n.endsWith(src))
/**
 * ページが本当に見えているか（browser.mjs の __realVisibility）。見えなければ前に出して、見えるまで待つ。
 * 見えない間は、ゲームが決まりどおり音の出口を止めるので、効果音を鳴らす場面の前に確かめる（QA_REPORT BUG-020。
 * browser.mjs も1秒ごとに確かめて前に出すが、その1秒の間に効果音の場面を過ぎることがある）
 */
async function ensureVisible(P) {
  if ((await evaluate(`typeof window.__realVisibility === 'function' ? window.__realVisibility() : document.visibilityState`)) !== 'hidden') return
  console.log(`（${P}：効果音のあるおはなしで、ページが見えない状態だったので、前に出してから進める）`)
  await send('Page.bringToFront').catch(() => {})
  await waitFor(`(typeof window.__realVisibility === 'function' ? window.__realVisibility() : document.visibilityState) === 'visible'`, 5000)
}
async function bgmRequested(track, ms = 10000) {
  const file = `audio/bgm_${track}.mp3`
  for (let t = 0; t < ms; t += 100) {
    if ([...requestedAudio].some((u) => u.includes(file))) return true
    if (await evaluate(`performance.getEntriesByType('resource').some((e) => e.name.includes(${JSON.stringify(file)}))`)) return true
    // 同じページで前に読み込んだ曲は、ブラウザが手元に残した分を使い、通信も resource の記録もないことがある
    // （第1章から通すと、第6章で読み込んだ絵本の曲を第19章でもう一度流すときなど）。そのときは、その曲のファイルを指す audio 要素が鳴らされたかで見る
    if (await evaluate(`[...(window.__audios ?? [])].some((a) => !a.paused && (a.currentSrc || a.src).includes(${JSON.stringify(file)}))`)) return true
    await sleep(100)
  }
  return false
}

/**
 * all-clear のレベル・コインで、カタログでレベル・値段がいちばん高い家具（第20章からは桜の枝を挿した大きなつぼ furniture_055。Lv.11・380コイン）をカタログで買えるか。
 * 買えなければ、レベル（経験値）とコインだけを足したデータを別に書く（ゲームの中に裏口は作らない。ファイルを作るのはこの e2e）。
 * 足す量は、まだ持っていないカタログの家具をすべて買えるだけ（いちばん高いレベルの経験値・値段の合計のコイン）
 */
async function dumpFurnitureExtra(save) {
  const levelOf = levelOfXp
  const top = furniture.filter((f) => f.price !== null && f.level !== null).sort((a, b) => b.level - a.level || b.price - a.price)[0]
  const level = levelOf(save.stats.xp)
  const canBuy = level >= top.level && save.stats.coins >= top.price
  console.log(`all-clear：Lv.${level}（経験値 ${save.stats.xp}）・コイン ${save.stats.coins}。${top.nameJa}（Lv.${top.level}・${top.price}コイン）を${canBuy ? '買える' : '買えない'}`)
  if (canBuy) return
  const catalog = furniture.filter((f) => f.price !== null && f.level !== null && save.home.owned[f.id] === undefined)
  const extra = structuredClone(save)
  extra.stats.xp = Math.max(save.stats.xp, thresholdOf(Math.max(...catalog.map((f) => f.level))))
  extra.stats.coins = Math.max(save.stats.coins, catalog.reduce((sum, f) => sum + f.price, 0))
  const path = writeExport(SAVE_POINTS_DIR, FURNITURE_EXTRA.file, extra)
  console.log(`セーブデータを書き出した：${path}（${FURNITURE_EXTRA.ja}。Lv.${level} → Lv.${levelOf(extra.stats.xp)}（経験値 ${save.stats.xp} → ${extra.stats.xp}）・コイン ${save.stats.coins} → ${extra.stats.coins}）`)
}

// ---------- Antigravity の検証用のセーブデータ（--save-points。save-points.mjs・docs/archive/QA_PHASE5.md・docs/archive/QA_PHASE6.md） ----------
const savePointsDone = new Set()
let savePointsWidth = null
if (SAVE_POINTS_DIR !== null) mkdirSync(SAVE_POINTS_DIR, { recursive: true })
/** その場所のセーブデータを書き出す（最初の幅の分だけ・1回だけ） */
async function dumpSavePoint(point, W, save) {
  if (SAVE_POINTS_DIR === null || point === undefined || savePointsDone.has(point.file)) return
  if (savePointsWidth !== null && savePointsWidth !== W) return
  savePointsWidth = W
  savePointsDone.add(point.file)
  const path = writeExport(SAVE_POINTS_DIR, point.file, save ?? (await saved()))
  console.log(`セーブデータを書き出した：${path}（${point.ja}）`)
}
/**
 * note-retry（Phase 6 区切り6）：全部を終えた所から、ノートを1回（覚えた単語ぜんぶ・5問）本当に書き、1問目に △、2問目に × を付けて
 * 書き出す（「もう一度書く」リストに2語）。ファイルの中身は手で足さない。書き終えたら学習の画面を閉じて施設の画面に戻る
 */
async function dumpNoteRetry(W) {
  const point = SAVE_POINTS.find((p) => p.noteRetry === true)
  if (SAVE_POINTS_DIR === null || point === undefined || savePointsDone.has(point.file) || savePointsWidth !== W) return
  if (!(await evaluate(`[...document.querySelectorAll('main button')].some((b) => b.textContent.includes('勉強する'))`))) await goTo('home', `${W} ノート（note-retry）`, undefined)
  await click('勉強する', { exact: false })
  await sleep(300)
  await click('ノートに書く')
  await sleep(300)
  if (await evaluate(`[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'はじめる')`)) {
    await click('はじめる')
    await sleep(200)
  }
  await click('覚えた単語ぜんぶ', { exact: false })
  await sleep(300)
  for (let i = 0; i < 5; i++) {
    await click('答えを見る')
    await sleep(200)
    await click(i === 0 ? '△ 少し違った' : i === 1 ? '× 書けなかった' : '○ 書けた')
    await sleep(300)
  }
  const after = await saved()
  check(`${W} note-retry：ノートを1回書き、「もう一度書く」リストに2語（書いた回数1）`, after.note.retry.length === 2 && after.note.sessions === 1, JSON.stringify(after.note))
  savePointsDone.add(point.file)
  const path = writeExport(SAVE_POINTS_DIR, point.file, after)
  console.log(`セーブデータを書き出した：${path}（${point.ja}）`)
  await click('学習の画面にもどる')
  await sleep(300)
  await click('戻る', { within: '.screen__footer' })
  await sleep(300)
}
/**
 * furniture-all（Phase 8・9 の検証）：all-clear のデータ（final）を読み込み直し、FURNITURE_ALL のカタログの家具（Phase 9 は第16〜20章の5点）を、部屋を飾る画面のカタログで
 * 本当に買って書き出す（買うと、その場所に置かれる。前に置いてあった家具は持ち物に残る）。レベル・コインが足りなければ、
 * ファイルを作る側でレベル（経験値）とコインだけを足してから買う（ゲームの中に裏口は作らない）。書き出したら自宅の画面に戻る
 */
async function dumpFurnitureAll(W, final) {
  if (SAVE_POINTS_DIR === null || savePointsDone.has(FURNITURE_ALL.file) || savePointsWidth !== W) return
  const levelOf = levelOfXp
  const targets = FURNITURE_ALL.buy.map((id) => furniture.find((f) => f.id === id))
  const start = structuredClone(final)
  const needXp = thresholdOf(Math.max(...targets.map((f) => f.level)))
  const needCoins = targets.reduce((sum, f) => sum + f.price, 0)
  const added = { xp: Math.max(0, needXp - start.stats.xp), coins: Math.max(0, needCoins - start.stats.coins) }
  start.stats.xp += added.xp
  start.stats.coins += added.coins
  await evaluate(`localStorage.setItem('seoul-life:save', ${JSON.stringify(JSON.stringify(start))})`)
  await reload()
  await click('つづきから')
  await waitFor(atLocationScreen)
  await goTo('home', `${W} furniture-all`, undefined)
  await click('部屋を飾る（家具）')
  await sleep(500)
  await click('カタログ', { within: 'main' })
  await sleep(400)
  for (const f of targets) {
    const ok = await evaluate(`(() => { const li = document.querySelector('.catalog-item[data-id="${f.id}"]'); const b = li && [...li.querySelectorAll('button')].find((x) => x.textContent.trim() === '買う' && !x.disabled); if (!b) return false; b.click(); return true })()`)
    check(`${W} furniture-all：カタログで「${f.nameJa}」（${f.id}）を買える`, ok)
    await sleep(400)
    // 買うと「飾る」の画面に移ることがあるので、カタログに戻る
    if (!(await has('.catalog-item'))) {
      await click('カタログ', { within: 'main' })
      await sleep(400)
    }
  }
  const after = await saved()
  const missing = FURNITURE_ALL.all.filter((id) => after.home.owned[id] === undefined)
  check(`${W} furniture-all：家具${FURNITURE_ALL.all.length}点（${FURNITURE_ALL.all[0]}〜${FURNITURE_ALL.all.at(-1)}）をすべて持っている`, missing.length === 0, missing.join(','))
  savePointsDone.add(FURNITURE_ALL.file)
  const path = writeExport(SAVE_POINTS_DIR, FURNITURE_ALL.file, after)
  console.log(`セーブデータを書き出した：${path}（${FURNITURE_ALL.ja}。足した分：経験値 +${added.xp}（Lv.${levelOf(final.stats.xp)} → Lv.${levelOf(start.stats.xp)}）・コイン +${added.coins}。買ったあとのコイン ${after.stats.coins}）`)
  await click('戻る', { within: '.screen__footer' })
  await sleep(300)
}
const savePointBefore = (id) => SAVE_POINTS.find((p) => p.before === id)
const savePointAt = (id, step) => SAVE_POINTS.find((p) => p.at?.event === id && p.at.step === step)
// 読み込んだ音のファイルは performance の resource の記録で確かめる。記録はふつう 250 件までで、第1章から通すと途中であふれて、
// あとから読み込んだ音（BGM・効果音）が記録に残らなくなるので、多めにしておく
await send('Page.addScriptToEvaluateOnNewDocument', { source: 'performance.setResourceTimingBufferSize(100000)' })
// BGM が二重に鳴っていないか（BUG-015）：BGM の audio 要素を記録し、0.5秒ごとに、流れている曲が2つ以上のままで4秒たったら記録する。
// 曲の切り替え（1.2秒）・曲の終わりのつなぎ（2.5秒）で重ねている間は数えない。イベントを終えるたびに確かめる（施設の出入り・場面の切り替え・ポジャンマチャも含む）
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    window.__audios = new Set()
    window.__doubleBgm = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { window.__audios.add(this); return play.call(this) }
    let since = 0
    setInterval(() => {
      const p = [...window.__audios].filter((a) => !a.paused)
      if (p.length < 2) { since = 0; return }
      if (since === 0) since = Date.now()
      else if (Date.now() - since >= 4000) {
        window.__doubleBgm.push(p.map((a) => a.src.split('/').pop().split('?')[0]).join(' + ') + '（' + (document.querySelector('h1, .step-heading')?.textContent.trim().slice(0, 20) ?? '') + '）')
        since = Date.now()
      }
    }, 500)
  })()`,
})
if (IOS) {
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const session = { _type: 'auto', get type() { return this._type }, set type(v) { this._type = v } }
      Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true })
      // 効果音（波形を作って鳴らす）と、発振器で鳴らした数を数える
      window.__bufferStarts = 0
      window.__oscStarts = 0
      const bufStart = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...a) { window.__bufferStarts++; return bufStart.apply(this, a) }
      const oscStart = OscillatorNode.prototype.start
      OscillatorNode.prototype.start = function (...a) { window.__oscStarts++; return oscStart.apply(this, a) }
    })()`,
  })
}
// 単語の小テスト（GAME_SPEC 4-2）の「聞いて選ぶ」を出すための偽の読み上げ（phase26.mjs と同じ作り）。
// localStorage の e2e:fakeSpeech が '1' のときだけ入れる（小テストを確かめる間だけ。ほかの段階は今までどおり、韓国語の音声がない端末で遊ぶ）
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    if (localStorage.getItem('e2e:fakeSpeech') !== '1') return
    const voice = { lang: 'ko-KR', name: 'e2e', localService: true, default: false, voiceURI: 'e2e-ko' }
    window.__spokenLog = []
    const synth = {
      speaking: false, pending: false, paused: false,
      getVoices: () => [voice],
      speak(u) {
        window.__spokenLog.push(u.text)
        const syllables = [...u.text].filter((c) => /[가-힣]/.test(c)).length || 1
        setTimeout(() => { u.onstart?.(); setTimeout(() => u.onend?.({ elapsedTime: 0 }), 100 * syllables) }, 10)
      },
      cancel() {}, pause() {}, resume() {},
      addEventListener() {}, removeEventListener() {},
    }
    class Utterance { constructor(text) { this.text = text; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1 } }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    window.SpeechSynthesisUtterance = Utterance
  })()`,
})
// ページの「今」を dayOffset 日進める（phase25.mjs と同じ。localStorage の e2e:dayOffset。小テストで間違えた単語が翌日の復習に出るかの確かめ）
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => { const days = Number(localStorage.getItem('e2e:dayOffset') || 0); if (!days) return; const off = days * 86400000; const R = Date;
    class D extends R { constructor(...a) { if (a.length === 0) super(R.now() + off); else super(...a) } static now() { return R.now() + off } }
    window.Date = D })()`,
})
/** 本物のマウス操作で押す（ブラウザが「利用者の操作」と認め、音の出口を作れるように）。--ios のときだけ使う */
async function realClick(text) {
  const pt = await evaluate(`(() => { const el = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  if (pt === null) throw new Error(`押せません: ${text}`)
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
}
const start = (text) => (IOS ? realClick(text) : click(text))

// ---------- 画面の様子 ----------
const running = `!!document.querySelector('.event-header')`
const atLocationScreen = `!document.querySelector('.event-header') && !!document.querySelector('.actions')`
const has = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)
const toast = () => evaluate(`document.querySelector('.toast')?.textContent ?? ''`)
const squash = (t) => t.replace(/\s+/g, '')
const fillInput = (selector, value) =>
  evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })) })()`)
/** 選択肢の文字（フリガナを除く） */
const choiceTexts = () =>
  evaluate(`[...document.querySelectorAll('.choice__button')].map((b) => { const c = b.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() })`)

/** 条件を満たすまで待つ（満たさなければ false） */
async function waitFor(cond, ms = 3000) {
  for (let t = 0; t < ms; t += 100) {
    if (await evaluate(cond)) return true
    await sleep(100)
  }
  return false
}


/** 進めなくなったら、画面写真と画面の文字を残して止める */
async function stuck(message) {
  await shot('stuck')
  const text = await evaluate(`document.body.innerText.slice(0, 600)`)
  throw new Error(`${message}
--- 画面の文字 ---
${text}`)
}

/** 進めるボタン（おはなしの選択・台詞の次へ・カードの「覚えた！」・案内文の「次へ」など）を1つ押す。押せたら true */
async function advanceOnce() {
  const did = await evaluate(`(() => {
    // 章の終わりの画面の「次へ」は押さない（playChapterEnd が確かめてから押す）。前の「次へ」のあとの描き直しが遅いと、
    // セーブデータの段階がまだおはなしのうちに章の終わりの画面が出て、ここで押して飛ばしてしまうため（Phase 6 区切り6。公開URL・手元の --from 9 の幅375）
    if (document.querySelector('.chapter-end')) return ''
    const byText = (t) => [...document.querySelectorAll('main button, .overlay button')].find((b) => b.textContent.replace(/▼/g, '').trim() === t && !b.disabled)
    const c = document.querySelector('.story__choice-button'); if (c) { c.click(); return 'choice' }
    const n = document.querySelector('.dialogue__next'); if (n) { n.click(); return 'next' }
    for (const t of ['覚えた！', '次へ', '会話をはじめる', 'このまま物語を進める']) { const b = byText(t); if (b) { b.click(); return t } }
    return '' })()`)
  await sleep(did ? 120 : 250)
  return did !== ''
}

/**
 * イベントを終えたときの報酬の知らせ（BUG-012）：画面の幅に収まり、意味のかたまり（.nowrap）が画面からはみ出さないこと。
 * --shots なら知らせを撮る（e2e-output/playthrough/toast-幅-イベント.png）
 */
async function checkToastLayout(ev, P, W) {
  if (!(await waitFor(`!!document.querySelector('.toast')`, 1500))) return
  const r = await evaluate(`(() => {
    const t = document.querySelector('.toast'); if (!t) return null
    const box = t.getBoundingClientRect()
    const out = [...t.querySelectorAll('.nowrap')].filter((e) => [...e.getClientRects()].some((c) => c.left < -0.5 || c.right > innerWidth + 0.5 || c.left < box.left - 0.5 || c.right > box.right + 0.5)).map((e) => e.textContent)
    return { items: t.children.length, lines: [...t.children].map((c) => c.getBoundingClientRect()).sort((a, b) => a.top - b.top).reduce((n, r, i, all) => (i > 0 && r.top >= all[i - 1].bottom - 2 ? n + 1 : n), 1), left: Math.round(box.left), right: Math.round(box.right), vw: innerWidth, out, text: t.textContent }
  })()`)
  if (r === null) return
  check(`${P}：報酬の知らせ（${r.items}項目・${r.lines}行）が画面の幅に収まり、語の途中で折れない`, r.left >= 0 && r.right <= r.vw && r.out.length === 0, JSON.stringify(r))
  if (SHOTS) await shot(`toast-${W}-${ev.id}`)
}

/**
 * 場所の曲（GAME_SPEC 10-4）：その場所の曲を読み込む。曲を決めていない場所は、街のマップの曲のまま。
 * ブラウザは「操作の前は音を出さない」設定なので、本物のマウス操作（題の文字の上。何も起きない所）を1回してから確かめる
 */
async function checkLocationBgm(locationId, W, P) {
  const key = `${W}:${locationId}`
  if (bgmChecked.has(key) || !(await evaluate(atLocationScreen))) return
  bgmChecked.add(key)
  const track = locations.get(locationId)?.bgm ?? 'map'
  const pt = await evaluate(`(() => { const r = document.querySelector('h1').getBoundingClientRect(); return { x: r.left + 2, y: r.top + r.height / 2 } })()`)
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
  check(`${P}：「${locations.get(locationId)?.nameJa ?? locationId}」の曲（bgm_${track}）を流す`, await bgmRequested(track))
}

/** マップの上の地区の切り替え（名前・押されているか・目標の印） */
const districtTabs = () =>
  evaluate(`[...document.querySelectorAll('.district-tab')].map((t) => ({ name: t.childNodes[0]?.textContent.trim(), pressed: t.getAttribute('aria-pressed') === 'true', marked: !!t.querySelector('.district-tab__badge') }))`)
const checkedExit = new Set()

/**
 * 地区（GAME_SPEC 6-1）：切り替えは、施設が開いた地区が2つ以上のときだけ出る。
 * マップを開いたときは、目標の施設（始められるイベントの施設。好きな順のときは複数）から決めた地区を出す：
 * 最後にいた施設の地区に目標があればそこ、なければファイルで先の目標の地区。ほかに目標のある地区の切り替えには「● 目標」が付く。
 * 目標が2つ以上なら、マップの目標の印が出ている地区の目標すべてに付き、HUD が「好きな順に：…（残りn）」になることも確かめる。
 * 繁華街に初めて来たときは、出口（地下鉄の駅）で家の近くに切り替わり、目標のある地区の切り替えに「● 目標」が付くこと、手で戻せることも確かめる
 */
async function checkDistricts(locationId, P, W) {
  const s = await saved()
  const completed = new Set(s.progress.completedEvents)
  const unlocked = unlockedBy(completed)
  const open = districts.filter((d) => [...locations.values()].some((l) => l.district === d.id && unlocked.has(l.id)))
  const tabs = await districtTabs()
  const available = availableIn(s.progress)
  const targetLocs = [...new Set(available.map((e) => e.location))]
  const targetDs = new Set(targetLocs.map((id) => locations.get(id)?.district))
  if (available.length >= 2) await checkAnyOrder(available, targetLocs, P, W)
  if (open.length < 2) {
    check(`${P}：地区がひとつのうちは、マップの切り替えを出さない`, tabs.length === 0, JSON.stringify(tabs))
    return
  }
  const isOpen = (id) => open.some((d) => d.id === id)
  const current = locations.get(s.progress.currentLocationId)?.district
  const shownId = isOpen(current) && targetDs.has(current) ? current : ([...targetDs].find(isOpen) ?? (isOpen(current) ? current : open[0]?.id))
  const shown = districts.find((d) => d.id === shownId)
  const markedOk = (ts, pressedId) => ts.every((t) => t.marked === (t.name !== districts.find((d) => d.id === pressedId)?.nameJa && [...targetDs].some((id) => districts.find((d) => d.id === id)?.nameJa === t.name)))
  check(
    `${P}：マップの切り替え（${open.map((d) => d.nameJa).join('／')}）を出し、目標（${targetLocs.map((id) => locations.get(id)?.nameJa).join('・')}）から決めた${shown?.nameJa}のマップを先に出す。ほかに目標のある地区には「● 目標」`,
    JSON.stringify(tabs.map((t) => t.name)) === JSON.stringify(open.map((d) => d.nameJa)) && tabs.find((t) => t.pressed)?.name === shown?.nameJa && markedOk(tabs, shownId),
    JSON.stringify(tabs),
  )
  const exit = shown?.exits[0]
  if (exit === undefined || checkedExit.has(W)) return
  checkedExit.add(W)
  const to = districts.find((d) => d.id === exit.to)
  await click(exit.nameJa, { exact: false, within: '.town-map' })
  await sleep(150)
  const after = await districtTabs()
  check(
    `${P}：${shown?.nameJa}の「${exit.nameJa}」を押すと${to?.nameJa}のマップになり、目標のある地区の切り替えに「● 目標」が付く`,
    after.find((t) => t.pressed)?.name === to?.nameJa && markedOk(after, to?.id) && after.some((t) => t.marked),
    JSON.stringify(after),
  )
  await layoutCheck(`${P} マップ（${to?.nameJa}・切り替えつき）`)
  await click(shown?.nameJa ?? '', { exact: false, within: '.district-tabs' })
  await sleep(150)
  check(`${P}：切り替えを押すと${shown?.nameJa}のマップに戻る`, (await districtTabs()).find((t) => t.pressed)?.name === shown?.nameJa)
  await layoutCheck(`${P} マップ（${shown?.nameJa}）`)
  if (SHOTS) await shot(`map-${W}-${shown?.id}`)
}

/** 好きな順のイベント（GAME_SPEC v2.20）：マップの目標の印と、HUD の「好きな順に：…（残りn）」 */
async function checkAnyOrder(available, targetLocs, P, W) {
  const shownDistrict = await evaluate(`[...document.querySelectorAll('.district-tab')].find((t) => t.getAttribute('aria-pressed') === 'true')?.childNodes[0]?.textContent.trim() ?? null`)
  const here = targetLocs.filter((id) => shownDistrict === null || districts.find((d) => d.id === locations.get(id)?.district)?.nameJa === shownDistrict)
  const marked = await evaluate(`[...document.querySelectorAll('.town-map__spot--target .town-map__label, .tile--target .tile__name')].map((l) => l.textContent.replace('目標', '').trim())`)
  const names = here.map((id) => locations.get(id)?.nameJa)
  check(
    `${P}：好きな順のイベントが ${available.length}つ。マップ（${shownDistrict ?? '1枚'}）の目標の印が、始められる施設すべて（${names.join('・')}）に付く`,
    JSON.stringify([...marked].sort()) === JSON.stringify([...names].sort()),
    marked.join('・'),
  )
  const expected = anyOrderText(available)
  check(`${P}：HUD の目標が「${expected}」`, (await hudText()) === expected, (await hudText()) ?? 'なし')
  if (!anyOrderShot.has(`${W}:${available.length}`)) {
    anyOrderShot.add(`${W}:${available.length}`)
    // ごほうびの知らせ（経験値・コイン）が HUD に重なるので、消えてから撮る
    await waitFor(`!document.querySelector('.toast')`, 8000)
    await shot(`anyorder-${W}-${available.length}`)
  }
}

/** マップから施設へ行く（いまその施設の画面にいれば何もしない）。W を渡すと、マップを開いたときの地区も確かめる（checkDistricts） */
async function goTo(locationId, P, W) {
  const name = locations.get(locationId)?.nameJa ?? locationId
  if ((await evaluate(atLocationScreen)) && (await evaluate(`document.querySelector('h1')?.textContent.trim() === ${JSON.stringify(name)}`))) return
  if (!(await has('.town-map'))) await click('外に出る（マップへ）')
  if (W !== undefined) await checkDistricts(locationId, P, W)
  // 行き先の地区がマップに出ていなければ、地区の切り替えで出す（遊び終えたあとに施設を回るとき。目標がないので、最後にいた地区が出る）
  const districtName = districts.find((d) => d.id === locations.get(locationId)?.district)?.nameJa
  if (districtName !== undefined) {
    await evaluate(`(() => { const t = [...document.querySelectorAll('.district-tab')].find((t) => t.childNodes[0]?.textContent.trim() === ${JSON.stringify(districtName)}); if (t && t.getAttribute('aria-pressed') !== 'true') t.click() })()`)
    await sleep(150)
  }
  const ok = await evaluate(`(() => {
    const b = [...document.querySelectorAll('.town-map button')].find((b) => b.querySelector('.town-map__label')?.textContent.replace('目標', '').trim() === ${JSON.stringify(name)})
    if (!b || b.disabled) return false; b.click(); return true })()`)
  check(`${P}：マップから「${name}」に行ける`, ok)
  if (!ok) throw new Error(`マップから行けません: ${name}`)
  await sleep(200)
}

// ---------- 段階ごとの遊び方 ----------

/** 会話を最後まで（正解の選択肢で）。会話の段階が終わるまで続ける */
async function playConversation(id, P, stepIndex, eventId) {
  const conv = convs.get(id)
  let answered = 0
  let review = false
  let idle = 0
  // 名札だけの人物（通行人など）：紹介カードを出さず、顔文字のない灰色の人影で立つ
  if (conv !== undefined && !hasPortrait(conv.character)) {
    await sleep(300)
    const look = await evaluate(`(() => { const p = document.querySelector('.stage .stage__portrait'); return { card: document.querySelector('.profile-card') !== null, figure: p?.dataset.figure ?? null, face: p?.querySelector('.portrait__face') !== null && p !== null } })()`)
    check(`${P}：名札だけの人物（${conv.character}）は、紹介カードなし・顔文字のない人影`, !look.card && look.figure === 'silhouette' && !look.face, JSON.stringify(look))
    await shot(`figure-${id}`)
  }
  for (let guard = 0; guard < 400; guard++) {
    const a = (await saved()).progress.activeEvent
    if (a?.id !== eventId || a.step !== stepIndex) break
    if (await has('.conversation-review')) {
      review = true
      await click('次へ', { within: '.conversation-review' })
      continue
    }
    if (await has('.answer')) {
      // 答え方は「選ぶ」にそろえる（タブがない往復はそのまま）。見えている選択肢の組から、どの往復かを見分ける
      await chooseMode('選んで答える')
      const shown = (await choiceTexts()).map(squash).sort()
      const turn = conv.turns.find((t) => t.choices !== undefined && JSON.stringify(t.choices.map((c) => squash(c.korean)).sort()) === JSON.stringify(shown))
      if (turn !== undefined) {
        await clickChoice((turn.choices.find((c) => c.correct) ?? turn.choices[0]).korean)
      } else {
        // 選択肢のない往復（書く・話すだけ）：言うことからどの往復かを見分け、正解を書く
        const task = await evaluate(`document.querySelector('.answer .task__text')?.textContent ?? ''`)
        const t = conv.turns.find((x) => x.task === task)
        const answer = t?.freeAnswer?.answers[0] ?? t?.choices?.find((c) => c.correct)?.korean
        if (answer === undefined || (!(await chooseMode('書いて答える')) && !(await has('.answer-input__field')))) throw new Error(`${id}：答え方が分かりません（${task}）`)
        await fillInput('.answer-input__field', answer)
        await click('答える')
      }
      answered++
      idle = 0
      await sleep(200)
      continue
    }
    if (await advanceOnce()) idle = 0
    else if (++idle > 40) await stuck(`${id}：会話を進められません`)
  }
  const questionTurns = conv.turns.filter((t) => t.choices !== undefined || t.freeAnswer !== undefined).length
  check(`${P}：会話 ${id}（${questionTurns}往復）に、間違えずに最後まで答えられる（ふり返りが出ない）`, answered === questionTurns && !review, `答えた ${answered}・ふり返り ${review}`)
}

/**
 * 時計の図（figures の clock。区切り5）：文法カードの時計が教材の時刻のとおりか。文字盤の数字 1〜12、
 * 短い針（分の分だけ進む）・長い針の向き、下の韓国語。続いた時計は横に並ぶ
 */
async function checkClocks(step, P) {
  // カードの figures と、吹き出しの形（bubbles）の吹き出しごとの figures
  const expected = (step.grammar ?? []).flatMap((id) => [...(grammars.get(id)?.figures ?? []), ...(grammars.get(id)?.bubbles ?? []).flatMap((b) => b.figures ?? [])].filter((f) => f.type === 'clock'))
  const shown = await evaluate(`(() => [...document.querySelectorAll('.figure--clock')].map((f) => {
    const angle = (sel) => { const l = f.querySelector(sel); const x = l.x2.baseVal.value - l.x1.baseVal.value; const y = l.y2.baseVal.value - l.y1.baseVal.value; return Math.round(((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360) }
    const r = f.getBoundingClientRect()
    return { hour: Number(f.dataset.hour), minute: Number(f.dataset.minute), numbers: [...f.querySelectorAll('.clock__number')].map((t) => t.textContent).join(','), hourAngle: angle('.clock__hand--hour'), minuteAngle: angle('.clock__hand--minute'), korean: f.querySelector('[lang="ko"]')?.textContent ?? '', label: f.querySelector('svg')?.getAttribute('aria-label') ?? '', top: Math.round(r.top), width: Math.round(r.width) }
  }))()`)
  const want = expected.map((c) => ({ hour: c.hour, minute: c.minute, korean: c.korean }))
  check(`${P}：時計の図が ${expected.length} つ、教材の時刻と韓国語のとおり`, JSON.stringify(shown.map((c) => ({ hour: c.hour, minute: c.minute, korean: c.korean }))) === JSON.stringify(want), JSON.stringify(shown))
  for (const c of shown) {
    check(`${P}：時計（${c.hour}時${c.minute}分）：文字盤に 1〜12 の数字・針の向き（短い針 ${((c.hour % 12) + c.minute / 60) * 30}度・長い針 ${c.minute * 6}度）・説明`, c.numbers === '1,2,3,4,5,6,7,8,9,10,11,12' && c.hourAngle === Math.round(((c.hour % 12) + c.minute / 60) * 30) % 360 && c.minuteAngle === (c.minute * 6) % 360 && c.label.startsWith(`${c.hour}時`), JSON.stringify(c))
  }
  if (shown.length >= 2) check(`${P}：続いた時計の図は横に並ぶ`, shown.every((c) => c.top === shown[0].top) && shown[0].width >= 110, JSON.stringify(shown.map((c) => [c.top, c.width])))
  await shot(`clock-${P.split(' ')[0]}`)
}

/** 読み物の問題に、教材の答えで上から順に答える */
async function playReading(id, P) {
  const reading = readings.get(id)
  let correct = 0
  check(`${P}：読み物 ${id}：答える前は日本語訳を出さない`, !(await has('.reading__ja, .menu-row__ja, .showcase-item__ja')))
  if (reading.style === 'message') {
    // メッセージ（区切り5 の Q1 の A）：本文の1文ずつが、左寄せの白い吹き出し。
    // 主人公が送ったメッセージ（sent。Phase 9 区切り3 の Q3 の A）は、右寄せの色付きの吹き出しで、しっぽは右上、見出しは「送ったメッセージ」
    const bubbles = await evaluate(`(() => [...document.querySelectorAll('.reading--message .reading__line')].map((li) => { const cs = getComputedStyle(li); const tail = getComputedStyle(li, '::before'); const r = li.getBoundingClientRect(); const box = li.closest('.reading').getBoundingClientRect(); return { bg: cs.backgroundColor, left: Math.round(r.left - box.left), right: Math.round(box.right - r.right), radius: cs.borderTopRightRadius, tailRight: tail.right, tailLeft: tail.left } }))()`)
    const kind = await evaluate(`document.querySelector('.reading__kind')?.textContent ?? ''`)
    if (reading.sent === true) {
      check(
        `${P}：読み物 ${id}（送ったメッセージ）：本文の ${reading.lines.length} 文が、それぞれ右寄せの色付きの吹き出しで、しっぽは右上。見出しは「送ったメッセージ」`,
        bubbles.length === reading.lines.length && bubbles.every((b) => b.bg !== 'rgb(255, 255, 255)' && b.right < b.left && b.tailRight === '-8px') && kind === '送ったメッセージ',
        JSON.stringify({ kind, bubbles }),
      )
    } else {
      check(`${P}：読み物 ${id}（メッセージ）：本文の ${reading.lines.length} 文が、それぞれ左寄せの白い吹き出し。見出しは「メッセージ」`, bubbles.length === reading.lines.length && bubbles.every((b) => b.bg === 'rgb(255, 255, 255)' && b.left < b.right && b.radius !== '0px') && kind === 'メッセージ', JSON.stringify({ kind, bubbles }))
    }
    await shot(`message-${P.split(' ')[0]}-${id}`)
  }
  for (const [i, q] of reading.questions.entries()) {
    await sleep(150)
    if (q.type === 'find' && q.answer.trim().split(/\s+/).length >= 2) {
      // 答えが2語以上（第21章 reading_019 の「산 후에」。Phase 10 区切り1）：本文の語を順に押して選び、「答える」。
      // 選んだ札に印（aria-pressed）が付き、「選んだ言葉」に出ること・もう一度押すと選ぶのをやめることも確かめる
      const words = q.answer.trim().split(/\s+/)
      const hint = await mainText()
      check(`${P}：読み物 ${id}：答えが${words.length}語の探す問題は「答えは${words.length}語です」と出て、「答える」は語を選ぶまで押せない`, hint.includes(`答えは${words.length}語です`) && (await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '答える')?.disabled === true`)), hint.slice(0, 300))
      /** 本文の中で、答えの語が続いて並ぶ所の nth 番目の札を押す */
      const pickChip = (nth) =>
        evaluate(`(() => { const plain = (el) => { const c = el.cloneNode(true); c.querySelectorAll('rt').forEach(r => r.remove()); return c.textContent.replace(/[\\s.,?!]/g, '') }; const words = ${JSON.stringify(words)}; for (const line of document.querySelectorAll('.reading__find')) { const chips = [...line.querySelectorAll('.find-chip')]; const i = chips.findIndex((_, s) => words.every((w, k) => chips[s + k] !== undefined && plain(chips[s + k]) === w)); if (i >= 0) { chips[i + ${nth}].click(); return true } } return false })()`)
      // 2つ目の語を先に押して、もう一度押して外す（選び直しの確かめ）
      await pickChip(1)
      await sleep(80)
      const pressed1 = await evaluate(`document.querySelectorAll('.find-chip[aria-pressed="true"]').length`)
      await pickChip(1)
      await sleep(80)
      const pressed0 = await evaluate(`document.querySelectorAll('.find-chip[aria-pressed="true"]').length`)
      for (let k = 0; k < words.length; k++) {
        await pickChip(k)
        await sleep(80)
      }
      const picked = await evaluate(`document.querySelector('.find-selection__picked')?.textContent ?? ''`)
      check(`${P}：読み物 ${id}：押した語に印が付き、もう一度押すと外れる。選んだ言葉に「${q.answer}」`, pressed1 === 1 && pressed0 === 0 && (await evaluate(`document.querySelectorAll('.find-chip[aria-pressed="true"]').length`)) === words.length && picked.includes(q.answer), JSON.stringify({ pressed1, pressed0, picked }))
      await shot(`find-${P.split(' ')[0]}-${id}`)
      await click('答える')
    } else if (q.type === 'find') {
      await evaluate(`(() => { const plain = (el) => { const c = el.cloneNode(true); c.querySelectorAll('rt').forEach(r => r.remove()); return c.textContent.replace(/[\\s.,?!]/g, '') }; const b = [...document.querySelectorAll('.find-chip')].find(b => plain(b) === ${JSON.stringify(q.answer)}); if (b) b.click() })()`)
    } else if (q.type === 'choice') {
      const c = q.choices.find((x) => x.correct)
      await clickChoice(c.textJa ?? c.korean)
    } else if (q.type === 'number') {
      await fillInput('input[aria-label="答え（数字）"]', q.digits)
      await click('答える')
    } else {
      await fillInput('.answer-input__field', q.answers[0])
      await click('答える')
    }
    await sleep(150)
    if ((await mainText()).includes('正解！')) correct++
    await click(i === reading.questions.length - 1 ? '答え合わせを終える' : '次の問題へ')
  }
  check(`${P}：読み物 ${id}：${reading.questions.length}問すべて正解し、答え終わったら日本語訳を出す`, correct === reading.questions.length && (await has('.reading__ja, .menu-row__ja, .showcase-item__ja')), `${correct} / ${reading.questions.length}`)
  await click('読み終える')
}

/**
 * 絵本（book の段階。GAME_SPEC 4-7）：1ページずつ、絵・本文の数・訳を確かめてめくる。
 * 訳はページごとに「日本語訳を見る」で出し、めくると隠す。最後まで読むと記録し、初めてなら経験値
 */
async function playBook(id, P) {
  const book = books.get(id)
  const problems = []
  for (const [i, page] of book.pages.entries()) {
    const shown = await waitFor(`(() => { const b = document.querySelector('.book'); const img = b?.querySelector('.book__picture img'); return Number(b?.dataset.page) === ${i + 1} && !!img && img.complete && img.naturalWidth > 0 })()`)
    const st = await evaluate(`(() => { const b = document.querySelector('.book'); return { image: b?.querySelector('.book__picture')?.dataset.bookImage, lines: b?.querySelectorAll('.book__line').length, ja: b?.querySelectorAll('.book__ja').length, glosses: b?.querySelectorAll('.book__line .gloss').length } })()`)
    if (!shown || st.image !== page.image || st.lines !== page.lines.length || st.ja !== 0) problems.push(`${i + 1}ページ：${JSON.stringify({ shown, ...st })}`)
    const glosses = page.lines.reduce((n, l) => n + (l.glosses?.length ?? 0), 0)
    if (glosses > 0 && st.glosses === 0) problems.push(`${i + 1}ページ：押せる単語がない`)
    await click('日本語訳を見る')
    const ja = await evaluate(`[...document.querySelectorAll('.book .book__ja')].map((p) => p.textContent)`)
    if (JSON.stringify(ja) !== JSON.stringify(page.lines.map((l) => l.japanese))) problems.push(`${i + 1}ページの訳：${JSON.stringify(ja)}`)
    if (i < book.pages.length - 1) await click('次のページ →')
  }
  check(`${P}：絵本 ${id}：${book.pages.length}ページを1ページずつ読める（絵・本文・押せる単語。訳はページごとに「日本語訳を見る」で出し、めくると隠す）`, problems.length === 0, problems.join(' / '))
  // 施設の曲（checkLocationBgm）と同じく、本物のマウス操作（題の文字の上。何も起きない所）を1回してから確かめる。
  // ブラウザは「操作の前は音を出さない」ので、小テストの確かめでページを読み込み直したあと、本物の操作がないまま絵本に来ると、曲が始まらない
  // （第1章から通すと、第19章の event_090 の小テストのあとの event_091 で起きた。遊ぶ人は画面を押すので、ゲームでは起きない。Phase 9 区切り4）
  const pt = await evaluate(`(() => { const h = document.querySelector('h1'); if (!h) return null; const r = h.getBoundingClientRect(); return { x: r.left + 2, y: r.top + r.height / 2 } })()`)
  if (pt !== null) {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
  }
  const bookBgm = await bgmRequested('book')
  // 流れていないときは、その場の audio 要素（BGM のデッキ）の様子を書く（原因を調べるため）
  const decks = bookBgm ? '' : await evaluate(`JSON.stringify([...(window.__audios ?? [])].map((a) => ({ src: (a.currentSrc || a.src).replace(/.*\\//, ''), paused: a.paused, t: Math.round(a.currentTime * 10) / 10, ready: a.readyState, net: a.networkState, err: a.error?.code ?? null })))`)
  check(`${P}：絵本 ${id}：読んでいる間は絵本の曲（bgm_book）を流す`, bookBgm, decks)
  const before = await saved()
  await click('読み終える')
  await sleep(200)
  const after = await saved()
  const first = before.progress.booksRead[id] === undefined
  check(
    `${P}：絵本 ${id}：読み終えたら記録する（初めてなら経験値 +${bookXp}）`,
    after.progress.booksRead[id] !== undefined && after.stats.xp - before.stats.xp === (first ? bookXp : 0),
    `${before.stats.xp} → ${after.stats.xp}`,
  )
}

/** 施設の絵本コーナー：読んだ絵本が表紙つきで並び、押すと読み返せる。閉じると施設の画面に戻る */
async function checkBookCorner(ev, P) {
  const read = [...books.values()].filter((bk) => bk.location === ev.location && ev.steps.some((st) => st.type === 'book' && st.id === bk.id))
  if (read.length === 0 || (await evaluate(running))) return
  const corner = await evaluate(`[...document.querySelectorAll('.book-corner__item')].map((b) => ({ text: b.textContent, cover: !!b.querySelector('img') }))`)
  check(`${P}：施設の画面の「絵本コーナー」に、読んだ絵本（${read.map((bk) => bk.titleJa).join('・')}）が表紙つきで並ぶ`, read.every((bk) => corner.some((c) => c.text.includes(bk.titleJa) && c.cover)), JSON.stringify(corner))
  // 読んだ順（教材の順）に並ぶ。絵本が2冊になったので（第19章の book_002）、並びも確かめる
  const readIds = Object.keys((await saved()).progress.booksRead)
  const expectedOrder = [...books.values()].filter((bk) => bk.location === ev.location && readIds.includes(bk.id)).map((bk) => bk.titleJa)
  check(`${P}：絵本コーナーは教材の順（${expectedOrder.join('・')}）に並ぶ`, corner.length === expectedOrder.length && expectedOrder.every((t, i) => corner[i]?.text.includes(t)), JSON.stringify(corner.map((c) => c.text)))
  // このイベントで読んだ絵本を押す（いちばん上の絵本ではなく）
  const target = read.at(-1)
  await evaluate(`[...document.querySelectorAll('.book-corner__item')].find((b) => b.textContent.includes(${JSON.stringify(target.titleJa)}))?.click()`)
  const opened = await waitFor(
    `!!document.querySelector('.book-step') && (document.querySelector('.screen__eyebrow')?.textContent ?? '').includes('絵本コーナー') && document.querySelector('.book__picture')?.dataset.bookImage === ${JSON.stringify(target.pages[0].image)}`,
  )
  const xp = (await saved()).stats.xp
  await click('閉じる')
  check(`${P}：絵本コーナーから「${target.titleJa}」を読み返せて、閉じると施設の画面に戻る（記録・経験値は変えない）`, opened && (await waitFor(atLocationScreen)) && (await saved()).stats.xp === xp)
}

/** 物語とつながる家具（afterEvent。GAME_SPEC 6-3）：そのイベントを終えたら、カタログに並ぶ。まだのイベントの家具は並ばない */
async function checkStoryFurniture(ev, P) {
  const items = furniture.filter((f) => f.afterEvent === ev.id)
  if (items.length === 0 || (await evaluate(running))) return
  await goTo('home', P)
  await click('部屋を飾る（家具）')
  await click('カタログ')
  await sleep(200)
  const ids = await evaluate(`[...document.querySelectorAll('.catalog-item')].map((li) => li.dataset.id)`)
  const done = (await saved()).progress.completedEvents
  const later = furniture.filter((f) => f.afterEvent !== undefined && !done.includes(f.afterEvent)).map((f) => f.id)
  check(
    `${P}：物語とつながる家具（${items.map((f) => f.nameJa).join('・')}）が、イベントを終えるとカタログに並ぶ（まだのイベントの家具 ${later.join('・') || 'なし'} は並ばない）`,
    items.every((f) => ids.includes(f.id)) && later.every((id) => !ids.includes(id)),
    JSON.stringify(ids),
  )
  // 買えるか（レベル・コイン）。はじめから通しで遊んだとき（--from 1）は、第19章からの家具を、その章のころのレベル・コインで買えることを確かめる
  // （第19章の韓国の地図は、初めての Lv.11 の家具。Phase 9 区切り4）。第18章までの家具と、途中の章から始めたとき（作ったセーブデータ）は記録だけ
  const { stats } = await saved()
  const level = levelOfXp(stats.xp)
  for (const f of items.filter((x) => x.price !== null && x.level !== null)) {
    const kind = await evaluate(`(document.querySelector('.catalog-item[data-id="${f.id}"]')?.className.match(/catalog-item--(\\w+)/) ?? [])[1] ?? null`)
    const note = `Lv.${level}（経験値 ${stats.xp}）・コイン ${stats.coins}。${f.nameJa} は Lv.${f.level}・${f.price}コイン。カタログでは ${kind}`
    if (FROM <= 1 && ev.chapter >= 19) check(`${P}：${f.nameJa}（Lv.${f.level}・${f.price}コイン）を、イベントを終えたらすぐ買える`, kind === 'available' && level >= f.level && stats.coins >= f.price, note)
    else console.log(`    ${P}：${note}`)
  }
  await click('戻る')
}

/**
 * 注文：メニューの最初の品物を、1つ分の数え方と「〜주세요」で書いて注文する。
 * 前に付ける言葉（modifiers）のある注文（第11章の服屋の色）は、最初の言葉を付け、数は単位のない言い方（하나）にする（「검은색 롱패딩 하나 주세요」）
 * 「(으)로 할게요」のある注文（第12章の大きなカフェ）は、その単位の数に、パッチムで選んだ 로／으로 を付ける（「아이스 아메리카노 한 잔으로 할게요」）
 */
async function playOrder(id, P) {
  const order = orders.get(id)
  const item = menus.get(order.menu).items[0]
  const modifier = order.modifiers?.[0]
  const particleEndings = order.endings.filter((e) => e.attached && /^으?로 /.test(e.korean))
  const count =
    (modifier !== undefined && particleEndings.length === 0 ? order.counts.find((c) => c.counter === undefined && c.number === 1) : undefined) ??
    order.counts.find((c) => c.counter === item.counter && c.number === 1) ??
    order.counts[0]
  const name = `${modifier === undefined ? '' : `${modifier.korean} `}${vocab.get(item.vocab).korean} ${count.korean}`
  let answer
  if (particleEndings.length > 0) {
    // 最後の文字にパッチム（ㄹ 以外）があれば 으로、なければ 로
    const code = count.korean.charCodeAt(count.korean.length - 1) - 0xac00
    const final = code >= 0 && code < 11172 ? code % 28 : 0
    const want = final !== 0 && final !== 8 ? '으로 ' : '로 '
    answer = `${name}${(particleEndings.find((e) => e.korean.startsWith(want)) ?? particleEndings[0]).korean}`
  } else {
    answer = `${name} ${(order.endings.find((e) => !e.attached) ?? order.endings[0]).korean}`
  }
  await waitFor(`!!document.querySelector('.order-step .answer-input__field')`)
  await fillInput('.answer-input__field', answer)
  await click('答える')
  await sleep(200)
  // 店で買う場面（kind: "shop"）は「買えました！」、ほかは「注文できました！」（CONTENT_FORMAT 27-2）
  const done = order.kind === 'shop' ? '買えました' : '注文できました'
  check(`${P}：注文 ${id}：「${answer}」で${order.kind === 'shop' ? '買える' : '注文できる'}（「${done}」と出る）`, (await mainText()).includes(done), (await mainText()).slice(0, 200))
  await click('次へ')
}

/** イベントの聞き取り：読み上げが使えれば、選択肢の組からどの文かを見分けて答える。使えなければ飛ばす案内 */
async function playListening(eventId, P) {
  const sentences = listeningSentences.filter((x) => x.afterEvent === eventId)
  if (!(await has('.quiz .choice__button'))) {
    check(`${P}：聞き取り：読み上げが使えない端末では、飛ばす案内を出す`, (await mainText()).includes('聞き取りの問題は飛ばします'))
    await click('次へ')
    return
  }
  let correct = 0
  for (let i = 0; i < sentences.length; i++) {
    const flat = (await choiceTexts()).map(squash)
    const s = sentences.find((x) => [x.korean, ...x.distractors.map((d) => d.korean)].every((k) => flat.some((c) => c.includes(squash(k)))))
    if (s === undefined) throw new Error(`聞き取りの問題が分かりません: ${JSON.stringify(flat)}`)
    await clickChoice(s.korean)
    if ((await mainText()).includes('正解！')) correct++
    await click(i === sentences.length - 1 ? '結果を見る' : '次へ')
  }
  check(`${P}：聞き取り ${sentences.length}問にすべて正解`, correct === sentences.length, `${correct} / ${sentences.length}`)
  await click('次へ')
}

// ---------- 単語の小テスト（GAME_SPEC 4-2。Phase 6 区切り1） ----------
// e2e の初めの設定では小テストはオフ（browser.mjs の FAST_SETTINGS）。各章の最初の単語の「覚えよう」だけ、設定の画面でオンにして答える。
// 1問目はわざと間違え、ほかは正解する。最後の「もう一度」で正解し、結果のあと、間違えた単語が翌日の復習に入ったことを確かめる
/** 小テストを確かめた「幅:章」 */
const quizTried = new Set()
/** 小テストで間違えた単語（幅ごと。幅の最後に、翌日の今日の復習に出ることを確かめる） */
const quizMissed = new Map()
const QUIZ_LEAD = 'いま覚えた単語を、確かめてみましょう。'
const QUIZ_RETRY_LEAD = '間違えた単語を、もう一度確かめましょう。'
const QUIZ_HEADING = '覚えたか確かめよう'
const localDay = (offset) => {
  const d = new Date(Date.now() + offset * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** その要素の文字が何行で出ているか（幅320 で折れないかの確かめ） */
const textLines = (selector) =>
  evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return 0; const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size })()`)
/** いまの小テストの画面（問題・見出し・一言） */
const readQuiz = () =>
  evaluate(`(() => {
    const plain = (el) => { if (!el) return null; const c = el.cloneNode(true); c.querySelectorAll('rt, .quiz-option__mark').forEach((r) => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() }
    const q = document.querySelector('.practice')
    return {
      heading: plain(document.querySelector('main .step-heading')),
      leads: [...document.querySelectorAll('.word-quiz__lead')].map(plain),
      question: q ? plain(q.querySelector('.step-heading')) : null,
      target: q ? plain(q.querySelector('.quiz-target')) : null,
      audio: q ? [...q.querySelectorAll('button')].some((b) => b.textContent.includes('聞く')) : false,
      options: q ? [...q.querySelectorAll('.quiz-option')].map(plain) : [],
      result: !!document.querySelector('.result'),
    }
  })()`)
const clickOption = (text) =>
  evaluate(`(() => { const plain = (el) => { const c = el.cloneNode(true); c.querySelectorAll('rt, .quiz-option__mark').forEach((r) => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() }; const b = [...document.querySelectorAll('.practice .quiz-option')].find((o) => plain(o) === ${JSON.stringify(text)}); if (!b || b.disabled) return false; b.click(); return true })()`)

/** 設定の画面（イベントの上の「設定」から）で、単語の小テストを on にする。first なら、切り替える前とあとを撮る */
async function setWordQuiz(on, Q, W, first) {
  await click('設定')
  await waitFor(`!!document.querySelector('input[name="wordQuiz"]')`)
  const inputs = `[...document.querySelectorAll('input[name="wordQuiz"]')]`
  await evaluate(`${inputs}[0]?.closest('fieldset')?.scrollIntoView({ block: 'center' })`)
  if (first) {
    check(`${Q}：設定の画面に「単語の小テスト」（する／しない）がある。e2e の初めの設定では「しない」`, (await evaluate(`${inputs}.map((i) => i.closest('label').textContent.trim() + ':' + i.checked).join(',')`)) === 'する:false,しない:true')
    if (SHOTS) await shot(`quiz-${W}-settings-off`)
  }
  await evaluate(`${inputs}[${on ? 0 : 1}].click()`)
  await sleep(150)
  check(`${Q}：設定で小テストを「${on ? 'する' : 'しない'}」にすると、設定（v9）に保存する`, await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('seoul-life:settings')); return s.version === 9 && s.wordQuiz === ${on} })()`))
  if (first && SHOTS) await shot(`quiz-${W}-settings-on`)
  await click('戻る')
  await sleep(200)
}

/** 小テストを確かめる（その章の最初の単語の「覚えよう」で、カードの1枚目が出ているときに呼ぶ） */
async function playWordQuiz(ev, step, stepIndex, P, W) {
  const firstInWidth = ![...quizTried].some((k) => k.startsWith(`${W}:`))
  quizTried.add(`${W}:${ev.chapter}`)
  const Q = `${P} 小テスト`
  const shots = SHOTS && firstInWidth
  // この段階より前のおはなしで鳴らした効果音のファイルを、頼むまで少し待ってから開き直す（BUG-020）
  const sfxBefore = [
    ...new Set(ev.steps.slice(0, stepIndex).filter((x) => x.type === 'story').flatMap((s) => (stories.get(s.id)?.beats ?? []).filter((b) => b.type === 'sfx' && sfxManifest[b.id] !== undefined).map((b) => sfxManifest[b.id].src.split('?')[0]))),
  ]
  for (let t = 0; t < 5000 && !sfxBefore.every(sfxHeard); t += 100) await sleep(100)
  // 偽の読み上げを入れて開き直し（「聞いて選ぶ」を出すため）、イベントの続きから
  await evaluate(`localStorage.setItem('e2e:fakeSpeech', '1')`)
  await reload()
  await start('つづきから')
  await waitFor(`!!document.querySelector('.learn-card')`, 5000)
  await setWordQuiz(true, Q, W, firstInWidth)
  // カードをめくって「覚えた！」
  for (let i = 0; i < 40 && !(await evaluate(`[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === '覚えた！')`)); i++) await click('次へ')
  await click('覚えた！')
  await waitFor(`!!document.querySelector('.practice')`)

  const words = [...new Set(step.vocabulary)].map((id) => vocab.get(id)).filter((v) => v !== undefined)
  const byKo = new Map(words.map((v) => [v.korean, v]))
  const expected = Math.min(5, words.length)
  const forms = []
  const positions = []
  let missed = null
  let optionsOk = true
  let leadOk = true
  let retried = []
  let retryLeadOk = false
  let headingLines = 1
  for (let guard = 0; guard < 20; guard++) {
    const q = await readQuiz()
    if (q.result || q.question === null) break
    const retry = q.heading?.includes('もう一度') ?? false
    positions.push(q.heading)
    headingLines = Math.max(headingLines, await textLines('main .step-heading'))
    let v
    if (q.audio) {
      await evaluate(`window.__spokenLog.length = 0`)
      await click('▶ 聞く')
      await waitFor(`window.__spokenLog.length > 0`)
      v = byKo.get(await evaluate(`window.__spokenLog.at(-1)`))
    } else v = byKo.get(q.target)
    if (v === undefined) await stuck(`${Q}：問題の単語が「覚えよう」の単語にありません（${q.target ?? '聞く問題'}）`)
    const answer = q.audio ? v.korean : v.japanese
    if (!retry) forms.push(q.audio ? 'listen' : 'koJa')
    optionsOk &&= q.options.length === 3 && new Set(q.options).size === 3 && q.options.filter((o) => o === answer).length === 1
    const first = positions.length === 1
    if (first) leadOk = q.leads.length === 1 && q.leads[0] === QUIZ_LEAD
    else if (retry && retried.length === 0) retryLeadOk = q.leads.length === 1 && q.leads[0] === QUIZ_RETRY_LEAD
    else if (q.leads.length > 0) leadOk = false
    if (retry) retried.push(v.id)
    if (shots && first) await shot(`quiz-${W}-1-koja`)
    if (shots && q.audio && !retry && forms.filter((f) => f === 'listen').length === 1) await shot(`quiz-${W}-listen`)
    if (shots && retry && retried.length === 1) await shot(`quiz-${W}-retry`)
    // 1問目はわざと間違える
    const choice = first ? q.options.find((o) => o !== answer) : answer
    if (first) missed = v
    if (!(await clickOption(choice))) await stuck(`${Q}：選択肢が押せません（${choice}）`)
    await sleep(150)
    const text = await mainText()
    check(`${Q}：${retry ? 'もう一度の問題' : `${positions.length}問目`}は、${first ? 'わざと間違えて「おしい！」' : '正解して「正解！」'}`, first ? text.includes('おしい！') : text.includes('正解！'), text.slice(0, 120))
    if (shots && first) await shot(`quiz-${W}-wrong`)
    await layoutCheck(`${Q}（${retry ? 'もう一度' : `${positions.length}問目`}）`)
    const next = (await evaluate(`[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === '結果を見る')`)) ? '結果を見る' : '次へ'
    await click(next)
    await sleep(150)
  }
  const audioForms = Array.from({ length: expected }, (_, i) => (i % 2 === 1 ? 'listen' : 'koJa'))
  check(`${Q}：問題は ${expected}問（「覚えよう」の単語 ${words.length}語から、5語まで）。見出しは「${QUIZ_HEADING}（1 / ${expected}）」から`, forms.length === expected && positions[0] === `${QUIZ_HEADING}（1 / ${expected}）`, positions.join(' | '))
  check(`${Q}：意味を選ぶ・聞いて選ぶを交互に出す（1問目は意味を選ぶ）`, forms.join(',') === audioForms.join(','), forms.join(','))
  check(`${Q}：選択肢は3つで重ならず、正解が1つ入る`, optionsOk)
  check(`${Q}：1問目の上に「${QUIZ_LEAD}」（ほかの問題にはない）`, leadOk)
  check(`${Q}：最後に、間違えた単語だけをもう一度（1問）。上に「${QUIZ_RETRY_LEAD}」`, retried.length === 1 && retried[0] === missed?.id && retryLeadOk && positions.at(-1) === `${QUIZ_HEADING}（もう一度 1 / 1）`, `${retried.join(',')} ${positions.at(-1)}`)
  check(`${Q}：見出しが幅${W}で折れない（1行）`, headingLines === 1, `${headingLines}行`)
  const result = await mainText()
  check(`${Q}：終わりに「${expected}問中 ${expected - 1}問正解」と、間違えた単語は明日の復習に出ることを出す`, result.includes(`${expected}問中 ${expected - 1}問正解`) && result.includes('明日の復習にもう一度出ます'), result.slice(0, 200))
  if (SHOTS && (firstInWidth || W === 320)) await shot(`quiz-${W}-result`)
  if (W === 320) check(`${Q}：終わりの画面が幅320に収まる`, (await textLines('.result .correct')) === 1)
  await layoutCheck(`${Q}（終わり）`)
  await click('先へ進む')
  await sleep(200)
  const s = await saved()
  const rec = missed === null ? undefined : s.learning.review[`word:${missed.id}`]
  check(`${Q}：間違えた単語（${missed?.korean}）は覚えた記録が付き、復習の記録が「間違い・翌日（${localDay(1)}）」になる`, missed !== null && s.learning.words[missed.id] !== undefined && rec?.stage === 0 && rec.wrong >= 1 && rec.due === localDay(1), JSON.stringify(rec))
  check(`${Q}：「先へ進む」で「覚えよう」の次の段階へ`, s.progress.activeEvent === null || s.progress.activeEvent.id !== ev.id || s.progress.activeEvent.step > stepIndex, JSON.stringify(s.progress.activeEvent))
  if (missed !== null) quizMissed.set(W, [...(quizMissed.get(W) ?? []), missed])
  // 小テストをオフに戻し、偽の読み上げを外して開き直す（ほかの段階は今までどおり）
  await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('seoul-life:settings')); s.wordQuiz = false; localStorage.setItem('seoul-life:settings', JSON.stringify(s)); localStorage.removeItem('e2e:fakeSpeech') })()`)
  await reload()
  await start('つづきから')
  await sleep(300)
}

/** 幅の最後に：日付を1日進めると、小テストで間違えた単語が今日の復習の最初に出る（間違えた回数の多い順のため） */
async function checkQuizReview(W) {
  const missed = quizMissed.get(W) ?? []
  if (missed.length === 0) return
  // 偽の読み上げも入れる（「聞いて選ぶ」の問題が出たら、読み上げた言葉で確かめるため。この PC の Edge には韓国語の声があり、聞く問題が出ることがある）
  await evaluate(`localStorage.setItem('e2e:dayOffset', '1'); localStorage.setItem('e2e:fakeSpeech', '1')`)
  await reload()
  await start('つづきから')
  await sleep(300)
  if (!(await evaluate(`[...document.querySelectorAll('main button')].some((b) => b.textContent.includes('勉強する'))`))) await goTo(initialLocations[0] ?? 'home', `${W} 小テストの復習`, undefined)
  await click('勉強する', { exact: false })
  await click('今日の復習', { exact: false })
  await click('はじめる')
  await waitFor(`!!document.querySelector('.practice')`, 8000)
  const q = await evaluate(`(async () => { const plain = (el) => { if (!el) return null; const c = el.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() }; const p = document.querySelector('.practice'); const listen = p?.querySelector('.listen-buttons button'); if (listen) { listen.click(); await new Promise((r) => setTimeout(r, 150)) } return { target: plain(p?.querySelector('.quiz-target')), ja: plain(p?.querySelector('.practice-ja__text')), blankJa: plain(p?.querySelector('.practice-ja .muted')), spoken: listen ? (window.__spokenLog?.at(-1) ?? null) : null } })()`)
  const hit = missed.find((v) => v.korean === q.target || v.korean === q.spoken || [v.japanese, v.exampleJapanese].includes(q.ja) || [v.japanese, v.exampleJapanese].includes(q.blankJa))
  check(`${W}：翌日の今日の復習の最初の問題は、小テストで間違えた単語（${missed.map((v) => v.korean).join('・')}）のどれか`, hit !== undefined, JSON.stringify(q))
  if (hit === undefined) {
    await shot(`quiz-review-${W}`)
    console.log((await mainText()).slice(0, 400))
  }
  await evaluate(`localStorage.removeItem('e2e:dayOffset'); localStorage.removeItem('e2e:fakeSpeech')`)
}

const clearedChapters = new Set()
/** 章の終わりの画面 */
async function playChapterEnd(ev, P, W) {
  const text = await mainText()
  const title = chapterTitles.get(ev.chapter) ?? ''
  check(`${P}：章の終わりの画面に「第${ev.chapter}章 クリア」と章の題（${title}）、章末テストの案内`, text.includes(`第${ev.chapter}章 クリア`) && text.includes(title) && text.includes(`第${ev.chapter}章のテスト`), text.slice(0, 200))
  clearedChapters.add(ev.chapter)
  await shot(`${W}-chapter${String(ev.chapter).padStart(2, '0')}-end`)
  await click('次へ')
}

/** イベントを1つ、始まった状態から終わりまで遊ぶ */
async function playEvent(ev, W) {
  const P = `${W} ${ev.id}（第${ev.chapter}章・${locations.get(ev.location)?.nameJa ?? ev.location}）`
  const laidOut = new Set()
  // おはなしの一枚絵：出した絵のキーと、一枚絵と一緒に立ち絵・通話の枠を出したか
  const cgSeen = new Set()
  let cgWithPortrait = false
  // 場面の背景（出た順）・おはなしの名札・声だけの話者のときに人影を出したか
  const bgSeen = []
  const platesSeen = new Set()
  let voiceWithFigure = false
  // 先生の出方：おはなしで、立ち絵で出たか・ビデオ通話の枠で出たか（第19章で、先生が初めて場面に立つ。Phase 9 区切り4）
  let teacherStood = false
  let teacherCalled = false
  // おはなしで場面に立った人（第20章で、ハナのおばあさんが釜山の外のソウルの公園に立つ。Phase 9 区切り5）
  const storyStood = new Set()
  // おはなしで、通話・テレビの枠を出したか・枠と一緒に立ち絵を出したか（枠を出している間は立ち絵を出さない。テレビは Phase 10 区切り3、ふつうの通話の枠は区切り6 の Q1 の A）
  let callFrameSeen = false
  let callWithPortrait = false
  let sfxTapped = false
  const voiceOnlyRoles = [...characters.values()].filter((c) => c.voiceOnly === true).map((c) => c.roleJa)
  let draft = false
  let idle = 0
  // イベントを始める前の部屋の置き場所（もらう家具は、その場所が空いていたときだけ部屋に置かれる。src/game/home/home.ts の acquireFurniture）
  const placementBefore = { ...(await saved()).home.placement }
  for (let guard = 0; guard < 3000; guard++) {
    const s = await saved()
    const a = s.progress.activeEvent
    if (s.progress.completedEvents.includes(ev.id) && a?.id !== ev.id) {
      // 最後の段階の後は、施設の画面に戻る（次のイベントが自動で始まることもある）
      await waitFor(`${atLocationScreen} || ${running}`)
      break
    }
    if (a?.id !== ev.id) {
      if (await advanceOnce()) idle = 0
      else if (++idle > 40) await stuck(`${P}：イベントの段階が分かりません（${JSON.stringify(a)}）`)
      continue
    }
    const step = ev.steps[a.step]
    await dumpSavePoint(savePointAt(ev.id, a.step), W)
    if (await has('.draft-badge')) draft = true
    // 段階の種類ごとに1回、画面の作りを確かめる（その段階の画面が出てから）
    const ready = {
      conversation: '.conversation',
      reading: '.reading-step',
      order: '.order-step',
      chapterEnd: '.chapter-end',
      learn: '.learn-card',
      story: '.story',
      book: '.book-step',
    }[step.type]
    if (!laidOut.has(step.type) && step.type !== 'background' && (ready === undefined || (await has(ready)))) {
      laidOut.add(step.type)
      await settle()
      await layoutCheck(`${P} の段階「${step.type}」`)
      if (SHOTS && ev.chapter >= FROM) await shot(`step-${W}-${ev.id}-${String(a.step).padStart(2, '0')}-${step.type}`)
    }
    // 場面の背景・おはなしの名札を、段階を進めるたびに記録する
    // 声だけの話者の人影は、場面に立つ絵だけで見る。テレビ・通話の枠の中の絵（call-frame__portrait）は除く（第25章の story_094 では、テレビにハンビョルが映っている間に放送が話す。Phase 10 区切り5）
    const look = await evaluate(`(() => ({ bg: document.querySelector('.backdrop__sharp')?.getAttribute('src') ?? '', plates: [...document.querySelectorAll('.story .nameplate')].map((n) => n.textContent.trim()), figure: !!document.querySelector('.story .portrait:not(.call-frame__portrait)'), sfx: performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/audio/sfx/')) }))()`)
    const bgKey = Object.entries(bgManifest).find(([, v]) => look.bg.endsWith(v.src))?.[0]
    if (bgKey !== undefined && bgSeen.at(-1) !== bgKey) bgSeen.push(bgKey)
    for (const plate of look.plates) platesSeen.add(plate)
    for (const name of look.sfx) sfxLoaded.add(name.split('?')[0])
    if (look.figure && look.plates.some((p) => voiceOnlyRoles.includes(p))) voiceWithFigure = true
    if (step.type === 'story') {
      const t = await evaluate(`({ stood: document.querySelector('.story .story__portrait')?.dataset.character ?? null, called: document.querySelector('.story .call-frame__portrait')?.dataset.character === 'teacher', frame: !!document.querySelector('.story__stage .call-frame') })`)
      if (t.frame) callFrameSeen = true
      if (t.frame && t.stood !== null) callWithPortrait = true
      if (t.stood === 'teacher') teacherStood = true
      if (t.stood !== null) storyStood.add(t.stood)
      if (t.called) teacherCalled = true
    }
    // 音のファイルがある効果音を鳴らすおはなしでは、最初の「次へ」を本物のマウス操作で押す（遊ぶ人がタップしたのと同じく、
    // ブラウザが利用者の操作と認めて、止まっていた音の出口を動かせるように。スクリプトの click() では動かせない）
    // 効果音のあるおはなしは、ページが見えているのを確かめてから進める（見えない間は音の出口が止まり、効果音を鳴らさない。BUG-020）
    if (step.type === 'story' && storySfxFilesOf(ev).length > 0) await ensureVisible(P)
    if (step.type === 'story' && !sfxTapped && storySfxFilesOf(ev).length > 0 && (await has('.dialogue__next'))) {
      sfxTapped = true
      const pt = await evaluate(`(() => { const r = document.querySelector('.dialogue__next').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 })
      await sleep(150)
      continue
    }
    if (step.type === 'story') {
      const cg = await evaluate(`(() => { const l = document.querySelector('.cg-layer:not(.cg-layer--leaving)'); if (!l) return null; return { src: l.dataset.cg ?? '', portrait: !!document.querySelector('.story__portrait, .story__stage .call-frame') } })()`)
      if (cg !== null) {
        const key = Object.entries(cgManifest).find(([, v]) => cg.src.endsWith(v.src))?.[0] ?? cg.src
        if (!cgSeen.has(key) && SHOTS && ev.chapter >= FROM) await shot(`cg-${W}-${ev.id}-${key}`)
        cgSeen.add(key)
        if (cg.portrait) cgWithPortrait = true
      }
    }
    if (step.type === 'learn' && !clocksChecked.has(`${W}:${ev.id}:${a.step}`) && (await has('.figure--clock'))) {
      clocksChecked.add(`${W}:${ev.id}:${a.step}`)
      await checkClocks(step, `${W} ${ev.id}`)
    }
    if (step.type === 'column' && !columnChecked.has(`${W}:${step.id}`) && (await has('.column-card'))) {
      columnChecked.add(`${W}:${step.id}`)
      // コラムの韓国語は、字母だけの語（ㅋㅋㅋ など）も画面にはそのまま出す（読み上げのときだけ省く）
      const koreans = (columns.get(step.id)?.blocks ?? []).filter((b) => b.type === 'korean').map((b) => b.korean)
      const text = await evaluate(`[...document.querySelectorAll('.column-card__korean')].map((el) => { const c = el.cloneNode(true); c.querySelectorAll('rt, rp').forEach((r) => r.remove()); return c.textContent }).join(' ')`)
      const plain = (t) => t.replace(/\s/g, '')
      check(`${P}：コラム ${step.id} の韓国語 ${koreans.length} 文を、そのまま出す（ㅋㅋㅋ などの字母も）`, koreans.every((k) => plain(text).includes(plain(k))), text.slice(0, 200))
    }
    // 単語の小テスト（GAME_SPEC 4-2）：各章の最初の単語の「覚えよう」だけ、オンにして答える
    if (step.type === 'learn' && step.vocabulary.length > 0 && !quizTried.has(`${W}:${ev.chapter}`) && (await has('.learn-card'))) await playWordQuiz(ev, step, a.step, P, W)
    else if (step.type === 'conversation' && (await has('.conversation'))) await playConversation(step.id, P, a.step, ev.id)
    else if (step.type === 'reading' && (await has('.reading-step'))) await playReading(step.id, P)
    else if (step.type === 'order' && (await has('.order-step'))) await playOrder(step.id, P)
    else if (step.type === 'listening' && (await has('.quiz .choice__button, .notice--warn'))) await playListening(ev.id, P)
    else if (step.type === 'chapterEnd' && (await has('.chapter-end'))) await playChapterEnd(ev, P, W)
    else if (step.type === 'book' && (await has('.book-step'))) await playBook(step.id, P)
    else if (await advanceOnce()) idle = 0
    else if (++idle > 40) await stuck(`${P}：段階 ${a.step}（${step.type}）を進められません`)
    else continue
    idle = 0
  }
  await checkToastLayout(ev, P, W)
  const doubles = await evaluate(`(window.__doubleBgm ?? []).splice(0)`)
  check(`${P}：BGM が二重に鳴らない（2つの曲が4秒以上いっしょに流れていない。前のイベントのあとの施設の出入りも含む。BUG-015）`, doubles.length === 0, doubles.join('、'))
  const after = await saved()
  const nextAuto = after.progress.activeEvent !== null && eventsById.get(after.progress.activeEvent.id)?.start === 'auto'
  check(`${P}：終えたイベントとして記録し、施設の画面に戻る（次が自動で始まるイベントなら、それが始まる）`, after.progress.completedEvents.includes(ev.id) && (nextAuto || (after.progress.activeEvent === null && (await evaluate(atLocationScreen)))), JSON.stringify(after.progress.activeEvent))
  check(`${P}：仮データの印（reviewed: false）を出さない`, !draft || DRAFT_EVENTS.has(ev.id), DRAFT_EVENTS.has(ev.id) ? 'ChatGPT の確認待ちのおはなしがあるイベント' : '')
  // イベントの中だけの注文（eventOnly。第11章の服屋）は、終えたあとも施設の画面に「買う」「注文する」を出さない。ほかの注文は出す（GAME_SPEC 4-4）
  for (const step of ev.steps.filter((x) => x.type === 'order')) {
    const order = orders.get(step.id)
    if (!(await evaluate(atLocationScreen))) continue
    const label = order.kind === 'shop' ? '買う（品物を見る）' : '注文する（メニューを見る）'
    // 同じ施設に同じ言葉のボタンの注文がある（第18章の order_007 と第4章の order_002）ので、ボタンの数で確かめる：
    // この施設の、eventOnly でない・同じ種類の注文のうち、注文したか、その注文の段階のあるイベントを終えたものの数
    const labelOf = (o) => (o.kind === 'shop' ? '買う（品物を見る）' : '注文する（メニューを見る）')
    const expected = [...orders.values()].filter(
      (o) => o.location === order.location && o.eventOnly !== true && labelOf(o) === label && (after.learning.orders[o.id] !== undefined || events.some((e) => e.steps.some((x) => x.type === 'order' && x.id === o.id) && after.progress.completedEvents.includes(e.id))),
    )
    const count = await evaluate(`[...document.querySelectorAll('main button')].filter((b) => b.textContent.trim() === ${JSON.stringify(label)}).length`)
    check(
      `${P}：注文 ${step.id} の「${label}」を、施設の画面に${order.eventOnly === true ? '出さない（eventOnly）' : '出す'}（このボタンは ${expected.map((o) => o.id).join('・') || 'なし'} の ${expected.length} つ）`,
      count === expected.length && expected.some((o) => o.id === order.id) === (order.eventOnly !== true),
      `ボタン ${count} 個`,
    )
  }
  const expectedBg = sceneBackgroundsOf(ev)
  if (expectedBg.length > 0) {
    const inOrder = expectedBg.reduce((at, k) => (at < 0 ? at : bgSeen.indexOf(k, at) < 0 ? -1 : bgSeen.indexOf(k, at) + 1), 0) >= 0
    check(`${P}：場面の背景を、${expectedBg.join(' → ')} の順に出す`, inOrder, bgSeen.join(' → '))
  }
  for (const [outside, inside] of returnsInsideOf(ev)) {
    const at = bgSeen.indexOf(outside)
    // 引っ越す前の自宅は、引っ越したばかりの部屋（home_moving）の背景で出る（第1章）
    const insides = inside === 'home' ? ['home', 'home_moving'] : [inside]
    check(`${P}：場面の背景を ${outside} から、施設の中の ${insides.join('／')} にもどす`, at >= 0 && bgSeen.slice(at + 1).some((k) => insides.includes(k)), bgSeen.join(' → '))
  }
  const plates = storyPlatesOf(ev)
  if (plates.size > 0) {
    check(`${P}：おはなしの名札だけの話者（${[...plates.keys()].join('・')}）は、名札「${[...plates.values()].join('」「')}」で出す`, [...plates.values()].every((t) => platesSeen.has(t)), [...platesSeen].join('・'))
    check(`${P}：声だけの話者（${voiceOnlyRoles.join('・')}）の台詞では、人影を出さない`, !voiceWithFigure)
  }
  for (const id of storySfxFilesOf(ev)) {
    const src = sfxManifest[id].src.split('?')[0]
    // 段階を進めるたびに記録した分も見る（途中でページを読み込み直すと、performance の記録は消えるため）
    // 読み込みが終わる前にページを開き直したときのため、ファイルを頼んだこと（Network.requestWillBeSent）でも確かめる（BUG-020）
    const loadedByTiming = [...sfxLoaded].some((n) => n.endsWith(src)) || (await waitFor(`performance.getEntriesByType('resource').some((e) => e.name.includes(${JSON.stringify(src)}))`, 5000))
    const heard = loadedByTiming || sfxHeard(src)
    if (!loadedByTiming && heard) console.log(`（${P}：効果音 ${src} は、読み込みの記録がない〔読み込みが終わる前にページを開き直した〕ので、ファイルを頼んだ記録で確かめた）`)
    check(
      `${P}：おはなしの効果音 ${id}（${src}）を鳴らす`,
      heard,
      `読み込んだ ${[...sfxLoaded].map((n) => n.split('/').at(-1)).join('・') || 'なし'}／頼んだ ${[...sfxRequested].map((n) => n.split('/').at(-1)).join('・') || 'なし'}`,
    )
  }
  const teacherScenes = ev.steps
    .filter((st) => st.type === 'story')
    .flatMap((st) => stories.get(st.id)?.beats ?? [])
    .filter((b) => b.type === 'scene' && (b.character === 'teacher' || b.call === 'teacher'))
  if (teacherScenes.length > 0) {
    const stand = teacherScenes.some((b) => b.character === 'teacher')
    const call = teacherScenes.some((b) => b.call === 'teacher')
    check(`${P}：おはなしの先生は、${[stand ? '立ち絵' : '', call ? 'ビデオ通話の枠' : ''].filter((x) => x !== '').join('と')}で出る`, teacherStood === stand && teacherCalled === call, `立ち絵 ${teacherStood}・通話の枠 ${teacherCalled}`)
  }
  // おはなしで場面に立つ、名前のある人物（第20章から。story_072 のおばあさんなど）
  if (ev.chapter >= 20) {
    const standers = [
      ...new Set(
        ev.steps
          .filter((st) => st.type === 'story')
          .flatMap((st) => stories.get(st.id)?.beats ?? [])
          .flatMap((b) => (b.type === 'scene' && typeof b.character === 'string' && hasPortrait(b.character) ? [b.character] : [])),
      ),
    ]
    if (standers.length > 0) check(`${P}：おはなしで、${standers.join('・')} が立ち絵で場面に立つ`, standers.every((c) => storyStood.has(c)), [...storyStood].join('・'))
  }
  // 場面の背景を切り替えたイベントを終えて、その施設の画面に戻ったら、施設のふだんの背景にもどる（第20章の桜の公園 → ふだんの公園など。自宅は部屋の絵なので除く）
  if (expectedBg.length > 0 && ev.location !== 'home' && after.progress.activeEvent === null && after.progress.currentLocationId === ev.location && bgManifest[ev.location] !== undefined && (await evaluate(atLocationScreen))) {
    const src = bgManifest[ev.location].src
    const back = await waitFor(`(document.querySelector('.backdrop__sharp')?.getAttribute('src') ?? '').endsWith(${JSON.stringify(src)})`, 4000)
    check(`${P}：終えて施設の画面に戻ると、背景は施設のふだんの背景（${ev.location}）`, back, await evaluate(`document.querySelector('.backdrop__sharp')?.getAttribute('src') ?? ''`))
    if (SHOTS && ev.chapter >= FROM) await shot(`bg-back-${W}-${ev.id}`)
  }
  // 章を終える実績（chapterCleared）：その章の最後のイベントを終えたら達成し、知らせに名前を出す（第20章の「第2部クリア」など）
  for (const a of achievements.filter((x) => x.condition.type === 'chapterCleared' && x.condition.target === ev.chapter)) {
    if (!events.filter((e) => e.chapter === ev.chapter).every((e) => after.progress.completedEvents.includes(e.id))) continue
    const named = await waitFor(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(${JSON.stringify(`「${a.titleJa}」`)}))`, 4000)
    check(`${P}：第${ev.chapter}章を終えたので、実績「${a.titleJa}」を達成し、知らせに出す`, after.achievements[a.id] !== undefined && named, await toast())
    if (SHOTS && ev.chapter >= FROM) await shot(`achievement-${W}-${ev.id}-${a.id}`)
  }
  if (callFrameSeen) check(`${P}：おはなしで通話・テレビの枠を出している間は、立ち絵を出さない（枠を閉じると戻る）`, !callWithPortrait)
  const expectedCg = cgOfEvent(ev)
  if (expectedCg.length > 0) {
    check(`${P}：おはなしの一枚絵（${expectedCg.join('・')}）を、画面いっぱいに出す`, expectedCg.every((k) => cgSeen.has(k)) && cgSeen.size === expectedCg.length, [...cgSeen].join('・'))
    check(`${P}：一枚絵を出している間は、立ち絵・通話の枠を出さない`, !cgWithPortrait)
    check(`${P}：おはなしが終わったら、一枚絵は消える`, await waitFor(`!document.querySelector('.cg-layer')`))
  }
  for (const id of ev.unlocks ?? []) {
    const name = locations.get(id)?.nameJa ?? id
    // 知らせは、ほかの知らせ（経験値・実績など）の後に出ることがあるので、少し待つ
    const shown = await waitFor(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(${JSON.stringify(`${name}に行けるようになりました`)}))`, 4000)
    check(`${P}：「${name}に行けるようになりました」と知らせる`, shown, await toast())
  }
  // 物語の中でもらう家具（giftEvent。GAME_SPEC 6-3）：知らせが出て、持ち物に入り、空いていれば部屋に置く（自宅なら、背景の部屋にも出る）。
  // 場所がふさがっていれば、置いてある家具はそのまま（第11章のスノードームは、第10章でもらった花びんと同じ窓のそば）
  for (const item of furniture.filter((f) => f.giftEvent === ev.id)) {
    check(`${P}：「🎁 家具「${item.nameJa}」をもらいました」と知らせる`, (await toast()).includes(`🎁 家具「${item.nameJa}」をもらいました`), await toast())
    if (SHOTS && ev.chapter >= FROM) await shot(`gift-${W}-${ev.id}-${item.id}`)
    const empty = placementBefore[item.slot] === undefined
    const placed = after.home.placement[item.slot] === item.id
    check(
      `${P}：もらった家具（${item.id}）が持ち物に入り、${empty ? `部屋（${item.slot}）に置かれる` : `部屋（${item.slot}）に置いてある ${placementBefore[item.slot]} はそのまま`}`,
      after.home.owned[item.id] !== undefined && (empty ? placed : after.home.placement[item.slot] === placementBefore[item.slot]),
      JSON.stringify(after.home),
    )
    // 置けなかったときは、知らせに置き方を足す（Phase 9 の前の見直しの Q7 C）。1つのイベントで2つもらう（第18章の event_088）ので、その家具の行だけを見る
    const line = await evaluate(`[...document.querySelectorAll('.toast .toast__furniture')].map((el) => el.textContent).find((t) => t.includes(${JSON.stringify(`「${item.nameJa}」`)})) ?? ''`)
    const note = line.includes('持ち物に入りました。「部屋を飾る」で置けます')
    check(`${P}：${placed ? `部屋に置いたので、知らせの「${item.nameJa}」の行に「持ち物に入りました」を出さない` : `置けなかったので、知らせの「${item.nameJa}」の行に「持ち物に入りました。「部屋を飾る」で置けます」と出す`}`, note === !placed, line || (await toast()))
    if (ev.location === 'home' && placed) {
      check(`${P}：自宅の背景の部屋に、もらった家具（${item.id}）が出る`, await waitFor(`!!document.querySelector('.backdrop [data-furniture="${item.id}"]')`), '')
    }
  }
  await checkBookCorner(ev, P)
  await checkStoryFurniture(ev, P)
}

/**
 * イベントを終えて施設の画面に戻ったとき（1日の終わりのあるイベントのあとは自宅。いま出ている施設はセーブデータの現在地）：
 * その施設で始められるイベントがあれば、そのボタンを出す。なければ「いまは、ここですることはありません」。
 * 前提をまだ満たしていないイベント（好きな順の訪問を残したお祝いなど）のボタンは出さない
 */
async function checkLocationActions(ev, W) {
  const s = await saved()
  if (s.progress.activeEvent !== null || !(await evaluate(atLocationScreen))) return
  const loc = s.progress.currentLocationId ?? ev.location
  const title = await evaluate(`document.querySelector('h1')?.textContent.trim() ?? ''`)
  const P = `${W} ${ev.id} のあと（${locations.get(loc)?.nameJa}）`
  check(`${P}：いま出ている施設の画面は、セーブデータの現在地（${locations.get(loc)?.nameJa}）`, title === locations.get(loc)?.nameJa, title)
  const here = availableIn(s.progress).filter((e) => e.location === loc)
  const waiting = events.filter((e) => e.location === loc && !s.progress.completedEvents.includes(e.id) && !here.includes(e))
  const buttons = await evaluate(`[...document.querySelectorAll('.actions button')].map((b) => b.textContent.trim())`)
  if (here.length === 0) {
    const idle = await evaluate(`document.querySelector('.actions')?.textContent.includes('いまは、ここですることはありません') ?? false`)
    check(`${P}：ここで始められるイベントはなく、「いまは、ここですることはありません」${waiting.length > 0 ? `（${waiting.map((e) => e.id).join('・')} は前提を満たすまで出さない）` : ''}`, idle && !waiting.some((e) => buttons.some((t) => t.startsWith(e.actionJa))), buttons.join(' / '))
  } else {
    check(`${P}：ここで始められるイベント（${here.map((e) => e.id).join('・')}）のボタンを出す`, here.every((e) => buttons.some((t) => t.startsWith(e.actionJa))), buttons.join(' / '))
  }
}

// ---------- 遊ぶ ----------
for (const [W, H, mobile] of WIDTHS) {
  await viewport(W, H, mobile)
  clearedChapters.clear()
  sfxLoaded.clear()
  sfxRequested.clear()
  if (FROM === 1) {
    await freshStart()
    await start('はじめから')
  } else {
    // 前の章までのイベントを終えたセーブデータ（施設が開くかどうかは、終えたイベントの unlocks から決まる）
    const before = events.filter((e) => e.chapter < FROM).map((e) => e.id)
    await freshStart({ save: saveAtHome({ progress: { completedEvents: before } }) })
    await start('つづきから')
  }
  await sleep(300)
  const xp0 = (await saved())?.stats.xp ?? 0

  for (let guard = 0; guard < targets.length + 5; guard++) {
    const s = await saved()
    const completed = new Set(s.progress.completedEvents)
    if (targets.every((e) => completed.has(e.id))) break
    let ev
    if (await evaluate(running)) {
      ev = eventsById.get(s.progress.activeEvent?.id)
    } else {
      // 始められるイベントのうち、--order forward ならファイルで先のもの、reverse なら後のもの（好きな順のイベントを逆の順に遊ぶ）
      const choices = availableIn(s.progress).filter((e) => targets.includes(e))
      ev = ORDER === 'reverse' ? choices.at(-1) : choices[0]
      if (ev === undefined) {
        check(`${W}：次に遊べるイベントがある（前提 requires を満たすもの）`, false, targets.filter((e) => !completed.has(e.id)).map((e) => `${e.id}←${e.requires.join('+')}`).join(' '))
        break
      }
      await dumpSavePoint(savePointBefore(ev.id), W)
      const P = `${W} ${ev.id}（第${ev.chapter}章）`
      await goTo(ev.location, P, W)
      await checkLocationBgm(ev.location, W, P)
      if (!(await evaluate(running))) {
        const person = personAt(ev.location, ev)
        const shown = await evaluate(stagePerson)
        check(`${P}：施設の画面に立つ人は ${person ?? 'なし'}`, shown === person, `出ていたのは ${shown ?? 'なし'}`)
        const startOk = await evaluate(`(() => { const b = [...document.querySelectorAll('.actions button')].find((b) => b.textContent.startsWith(${JSON.stringify(ev.actionJa)})); if (!b || b.disabled) return false; b.click(); return true })()`)
        check(`${P}：施設の画面に「${ev.actionJa}」があり、押すと始まる`, startOk)
        if (!startOk) break
        await sleep(200)
      }
      const started = eventsById.get((await saved()).progress.activeEvent?.id)
      if (started !== undefined && started.id !== ev.id) {
        check(`${P}：始まったのは、押したボタンのイベント`, false, `始まったのは ${started.id}`)
        ev = started
      }
    }
    if (ev === undefined) throw new Error('始まったイベントが教材にありません')
    await playEvent(ev, W)
    await checkLocationActions(ev, W)
  }

  const final = await saved()
  const done = new Set(final.progress.completedEvents)
  // 遊び終えたあと（次のイベントがその施設にないとき）は、開いている施設に、そこで働いている人が立つ
  const nextAfter = events.find((e) => !done.has(e.id) && e.requires.every((r) => done.has(r)))
  for (const id of unlockedBy(done)) {
    if (nextAfter?.location === id) continue
    await goTo(id, `${W} 終えたあと`, undefined)
    const person = personAt(id, undefined)
    const shown = await evaluate(stagePerson)
    check(`${W} 終えたあと：${locations.get(id)?.nameJa ?? id} の画面に立つ人は ${person ?? 'なし'}`, shown === person, `出ていたのは ${shown ?? 'なし'}`)
    if (person !== null) await shot(`${W}-staff-${id}`)
  }
  check(`${W}：第${chaptersInRange.join('・')}章のイベント ${targets.length}個をすべて終えた`, targets.every((e) => done.has(e.id)), targets.filter((e) => !done.has(e.id)).map((e) => e.id).join(','))
  const withEnd = chaptersInRange.filter((c) => targets.some((e) => e.chapter === c && e.steps.some((st) => st.type === 'chapterEnd')))
  check(`${W}：章の終わりの画面が、章の数（${withEnd.length}）だけ出た`, withEnd.every((c) => clearedChapters.has(c)), [...clearedChapters].join(','))
  check(`${W}：経験値が増えた`, final.stats.xp > xp0, `${xp0} → ${final.stats.xp}`)
  if (events.every((e) => done.has(e.id))) {
    await dumpSavePoint(SAVE_POINTS.find((p) => p.end === true), W, final)
    if (SAVE_POINTS_DIR !== null && savePointsWidth === W) await dumpFurnitureExtra(final)
    await dumpNoteRetry(W)
    await dumpFurnitureAll(W, final)
    // すべてのイベントを終えたときの HUD の言葉（GAME_SPEC v2.20）
    check(`${W}：すべて終えたら、HUD の目標が「${ALL_DONE_TEXT}」`, (await hudText()) === ALL_DONE_TEXT, (await hudText()) ?? 'なし')
    await shot(`${W}-hud-done`)
    // 施設の「もう一度遊ぶ」の章分け（章の多い自宅と、カフェ）
    for (const id of ['home', 'cafe']) await checkReplays(id, W, done)
  }
  await shot(`${W}-last`)
  // URL に ?debug=audio を付けたときは、音の記録（画面の下の欄）を書き出す（効果音が鳴らない原因を調べるため）
  if (process.argv[2].includes('debug=audio')) {
    await evaluate(`(() => { const b = [...document.querySelectorAll('.audio-debug__button')].find((x) => x.textContent.includes('ひらく')); b?.click() })()`)
    await sleep(200)
    const log = await evaluate(`[...document.querySelectorAll('.audio-debug__row')].map((r) => r.textContent).reverse()`)
    writeFileSync(`e2e-output/playthrough/audio-log-${W}.txt`, log.join(String.fromCharCode(10)))
    console.log(`音の記録：e2e-output/playthrough/audio-log-${W}.txt`)
    if (IOS) console.log(`鳴らした数：波形 ${await evaluate('window.__bufferStarts')}・発振器 ${await evaluate('window.__oscStarts')}`)
  }
  // 小テストで間違えた単語が、翌日の今日の復習に出る（最後に1回。日付を進めて開き直すので、ほかの確かめのあと）
  await checkQuizReview(W)
}

await b.finish()
