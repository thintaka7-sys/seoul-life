// 新しい版への切り替え（PWA。GAME_SPEC 10-6。2026-11-30 の iPhone での確認：木の引き出しが古い絵のまま残った）。
// 小さなサーバー（staticServer.mjs）を立て、途中で中身を「前の版」から「新しい版」に入れ替えて、前の版を開いたことのあるブラウザで確かめる。
//
//   node scripts/e2e/pwa-update.mjs <前の版の dist> <新しい版の dist>
//
// A. 前の版 → 新しい版（前の版のゲーム本体は、新しい版の切り替え方を知らない）
//    - 前の版で開き、Service Worker が受け持って、部屋の絵（本棚・引き出し）が前の版の中身であること
//    - サーバーを新しい版にして、画面に戻ったときと同じく新しい版があるか確かめると、新しい版の Service Worker が受け持つこと
//    - 開き直すと、新しい版のゲーム本体と、新しい版の絵（中身が新しい版のファイルと同じ）になり、前の版の保存が残らないこと
// B. 新しい版 → さらに新しい版（新しい版の切り替え方）：新しい版の dist を写して、本棚の絵だけを変えた版を2つ作る
//    - 自宅（読み直してよい画面）では、開き直さなくても自動で読み直し、自宅から続けて「新しい版に切り替えました」を出し、絵が変わること
//    - おはなしをもう一度見ている途中（やりかけの画面）では読み直さず、終えてアルバムに戻ったときに読み直すこと

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'

const [prevDir, nextDir] = process.argv.slice(2).map((d) => d && resolve(d))
if (!prevDir || !nextDir || !existsSync(join(prevDir, 'sw.js')) || !existsSync(join(nextDir, 'sw.js'))) {
  console.error('使い方: node scripts/e2e/pwa-update.mjs <前の版の dist> <新しい版の dist>（どちらも sw.js のある、build した後のフォルダ）')
  process.exit(2)
}

// ---------- サーバー（別の処理。scripts/e2e/staticServer.mjs） ----------
const serverProc = spawn(process.execPath, [join(import.meta.dirname, 'staticServer.mjs'), prevDir], { stdio: ['ignore', 'pipe', 'inherit'] })
process.on('exit', () => serverProc.kill())
const port = await new Promise((r) => serverProc.stdout.once('data', (d) => r(String(d).trim())))
const URL_ROOT = `http://127.0.0.1:${port}/seoul-life/`
/** サーバーが出すフォルダを入れ替える（新しい版を公開したのと同じ） */
const serve = async (dir) => {
  await fetch(`http://127.0.0.1:${port}/__e2e/serve?dir=${encodeURIComponent(dir)}`)
}
// browser.mjs は URL を process.argv[2] から読む
process.argv[2] = URL_ROOT

const { FAST_SETTINGS, openBrowser, saveAtHome, sleep } = await import('./browser.mjs')
const b = await openBrowser('pwa-update')
const { evaluate, check, click, freshStart, load, shot } = b

const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16)
const fileHash = (dir, rel) => sha(readFileSync(join(dir, rel)))
const bundleOf = (dir) => readFileSync(join(dir, 'index.html'), 'utf8').match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0]
const SHELF = 'assets/room/tall_bookshelf.webp'
const CHEST = 'assets/room/wood_chest.webp'

const old = '2026-11-01T00:00:00.000Z'
const achievements = JSON.parse(readFileSync('src/data/achievements/achievements.json', 'utf8'))
const storyTitles = JSON.parse(readFileSync('src/data/stories/ch01.json', 'utf8'))
const story = storyTitles.find((s) => s.id === 'story_004')
const SAVE = saveAtHome({
  progress: { completedEvents: ['event_004', 'event_005', 'event_001', 'event_006'], storiesSeen: { story_004: { seenAt: old } } },
  stats: { xp: 3000, coins: 500, levelShown: 10 },
  achievements: Object.fromEntries(achievements.map((a) => [a.id, { at: old }])),
  home: { owned: { furniture_009: { at: old }, furniture_010: { at: old } }, placement: { window: 'furniture_009', floor_left: 'furniture_010' } },
})

/** Service Worker が受け持つまで待つ */
const waitControlled = () => evaluate(`(async () => { await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 30000))]); for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100)); return !!navigator.serviceWorker.controller })()`)
/** 自宅の背景に重ねた家具の絵：src・大きさと、ページから（Service Worker を通して）読んだ中身 */
const furnitureImage = (id) =>
  evaluate(`(async () => {
    for (let i = 0; i < 100; i++) {
      const img = document.querySelector('.backdrop__room [data-furniture="${id}"] .room__item')
      if (img && img.complete && img.naturalWidth > 0) {
        const buf = await (await fetch(img.src)).arrayBuffer()
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16)
        return { src: new URL(img.src).pathname + new URL(img.src).search, w: img.naturalWidth, h: img.naturalHeight, hash }
      }
      await new Promise((r) => setTimeout(r, 100))
    }
    return null
  })()`)
const bundle = () => evaluate(`[...document.scripts].map((s) => s.getAttribute('src') ?? '').find((s) => s.includes('assets/index-'))?.replace(/^.*?(assets\\/)/, '$1') ?? ''`)
/** 保存してある（Service Worker の）ファイルの一覧 */
const cachedUrls = () =>
  evaluate(`(async () => {
    const out = []
    for (const name of await caches.keys()) {
      for (const r of await (await caches.open(name)).keys()) {
        const u = new URL(r.url)
        out.push(u.pathname.replace('/seoul-life/', '') + u.search)
      }
    }
    return out
  })()`)
/** 新しい版があるかを確かめる（画面に戻ったとき・1時間ごとと同じ）。待たない（読み直しで、ページが入れ替わることがある） */
/** 自宅へ。タイトル画面なら「つづきから」を押す（新しい版に切り替えた直後は、自分で自宅に戻っていることがある） */
async function toHome() {
  for (let i = 0; i < 40; i++) {
    const at = await evaluate(`document.querySelector('.screen--title .menu button') ? 'title' : document.querySelector('.backdrop__room .room__bg') ? 'home' : ''`).catch(() => '')
    if (at === 'title') return b.continueToHome()
    if (at === 'home') return
    await sleep(250)
  }
  return b.continueToHome()
}
const checkUpdate =() => evaluate(`void navigator.serviceWorker.getRegistration().then((r) => r?.update()); true`)
/** ページを読み直したか（読み直す前に印を付けておき、消えたら読み直した） */
const mark = () => evaluate(`window.__e2eMark = 1; true`)
const marked = async () => {
  try {
    return await evaluate(`window.__e2eMark === 1`)
  } catch {
    return false // 読み直しの途中
  }
}
async function waitReloaded(ms = 40000) {
  for (let t = 0; t < ms; t += 250) {
    if (!(await marked())) {
      for (let i = 0; i < 40 && !(await evaluate(`document.readyState === 'complete' && !!document.querySelector('main')`).catch(() => false)); i++) await sleep(250)
      await sleep(800)
      return true
    }
    await sleep(250)
  }
  return false
}
/** 新しい版の Service Worker が受け持つまで待つ（いま受け持っている Service Worker の版の印が変わるまで） */
const controllerId = () => evaluate(`navigator.serviceWorker.controller ? (navigator.serviceWorker.controller.scriptURL + '#' + performance.timeOrigin) : ''`)

// ================= A. 前の版 → 新しい版 =================
await serve(prevDir)
// 設定とセーブデータは、前の版も読める形（設定 v8・セーブデータ v8）で入れる（新しい版は v9 に移す。
// 前の版が新しい版の形を知らないと「対応していないバージョン」になるため。Phase 6 区切り1・2）
const { noteHint: _noteHint, ...FAST_SETTINGS_PREV } = { ...FAST_SETTINGS, version: 8 }
const { note: _note, ...SAVE_PREV } = { ...SAVE, version: 8 }
await freshStart({ settings: { ...FAST_SETTINGS_PREV, lastExportAt: new Date().toISOString() }, save: SAVE_PREV })
// 前の版の Service Worker は、開いているページを受け持たない（clientsClaim なし）ので、保存が終わったら開き直す。
// ready は受け持ちを始める途中（activating）で返るので、activated になるまで待つ（2026-12-18。Phase 8 区切り0 の調べ）：
// 途中で開き直すと、ページは初めは受け持たれず（controller が null）、ゲームは最初の画面が出終わって3秒たってから登録する
// （src/pwa/register.ts）。その前に新しい版を出すと、前の版のページは新しい版が受け持ったことを知らず、自分で読み直さなかった
await evaluate(`Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 60000))])`)
await evaluate(`(async () => {
  const reg = await navigator.serviceWorker.getRegistration()
  for (let i = 0; i < 300 && reg?.active?.state !== 'activated'; i++) await new Promise((r) => setTimeout(r, 100))
  return reg?.active?.state ?? null
})()`)
await load()
check('A 前の版：Service Worker が受け持つ', await waitControlled())
await b.continueToHome()
await sleep(500)
const prevBundle = bundleOf(prevDir)
const nextBundle = bundleOf(nextDir)
const a1 = { bundle: await bundle(), shelf: await furnitureImage('furniture_009'), chest: await furnitureImage('furniture_010') }
check('A 前の版：ゲーム本体は前の版', a1.bundle === prevBundle, JSON.stringify({ got: a1.bundle, prevBundle }))
check(
  'A 前の版：部屋の本棚・引き出しは、前の版の絵（中身が前の版のファイルと同じ）',
  a1.shelf?.hash === fileHash(prevDir, SHELF) && a1.chest?.hash === fileHash(prevDir, CHEST),
  JSON.stringify(a1),
)
await shot('a1-prev-home')

// サーバーを新しい版にする（公開した）。画面に戻ったときと同じく、新しい版があるか確かめる
await serve(nextDir)
const ctl0 = await controllerId()
await mark()
await checkUpdate()
let switched = false
for (let i = 0; i < 160 && !switched; i++) {
  await sleep(250)
  const urls = await cachedUrls().catch(() => [])
  switched = urls.includes(nextBundle) && !urls.includes(prevBundle)
}
check('A 新しい版を受け取ると、新しい版の Service Worker がすぐに受け持ち、前の版の保存を消す（押さなくてよい）', switched, JSON.stringify({ ctl0, now: await controllerId().catch(() => '') }))

// 前の版が 85c28e8 以降なら、前の版のページが自分で読み直して自宅に戻る。それが終わるのを待ってから開き直す（取り合わないように）
const reloadedA = await waitReloaded(8000)
if (readFileSync(join(prevDir, prevBundle)).includes('新しい版に切り替えました')) {
  const homeA = await evaluate(`({ home: !!document.querySelector('.backdrop__room'), title: !!document.querySelector('.screen--title'), notice: document.querySelector('.update-notice')?.textContent ?? '' })`).catch(() => null)
  check('A 前の版（85c28e8 以降）のページは、自宅で押さなくても新しい版に読み直し、自宅から続けて「新しい版に切り替えました」を出す', reloadedA && homeA?.home && !homeA.title && homeA.notice.includes('新しい版に切り替えました'), JSON.stringify({ reloadedA, homeA }))
  const bundleA = await bundle()
  check('A 読み直した後：ゲーム本体は新しい版', bundleA === nextBundle, JSON.stringify({ bundleA, nextBundle }))
  await shot('a1b-prev-auto-reload')
}
// 開き直す（iPhone で Safari に戻る・タブを開き直すのと同じ）
await load()
await toHome()
await sleep(500)
const a2 = { bundle: await bundle(), shelf: await furnitureImage('furniture_009'), chest: await furnitureImage('furniture_010') }
const nextManifest = JSON.parse(readFileSync('src/data/assets/manifest.json', 'utf8')).roomFurniture
check('A 開き直すと：ゲーム本体は新しい版', a2.bundle === nextBundle, JSON.stringify({ got: a2.bundle, nextBundle }))
check(
  'A 開き直すと：本棚・引き出しは新しい版の絵（中身が新しい版のファイルと同じ。大きさも新しい版の manifest と同じ）',
  a2.shelf?.hash === fileHash(nextDir, SHELF) &&
    a2.chest?.hash === fileHash(nextDir, CHEST) &&
    a2.shelf?.w === nextManifest.tall_bookshelf.item.width &&
    a2.shelf?.h === nextManifest.tall_bookshelf.item.height &&
    a2.chest?.w === nextManifest.wood_chest.item.width &&
    a2.chest?.h === nextManifest.wood_chest.item.height,
  JSON.stringify({ a2, want: { shelf: fileHash(nextDir, SHELF), chest: fileHash(nextDir, CHEST) } }),
)
const cachedA = await cachedUrls()
check(
  'A 開き直すと：保存してある絵は、どれも新しい版の中身の印つき（印のない古い絵が残らない）',
  cachedA.some((u) => u.startsWith(`${SHELF}?__WB_REVISION__=`)) && !cachedA.includes(SHELF) && !cachedA.some((u) => /^assets\/(room|fur|bg|char)\/[^?]+$/.test(u)),
  JSON.stringify(cachedA.filter((u) => u.includes('tall_bookshelf') || /^assets\/(room|fur|bg|char)\/[^?]+$/.test(u)).slice(0, 10)),
)
await shot('a2-next-home')

// 新しい版の sw.js：絵・音などは、どれも中身の印（revision）つきで保存する（印がないと、差し替えた絵を取り直さない）
const unrevisioned = [...readFileSync(join(nextDir, 'sw.js'), 'utf8').matchAll(/\{url:"([^"]+)",revision:null\}/g)].map((m) => m[1]).filter((u) => !/^assets\/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(u))
check('A 新しい版の sw.js：名前に中身の印のないファイル（絵など）は、すべて中身の印つきで保存する', unrevisioned.length === 0, JSON.stringify(unrevisioned.slice(0, 8)))
if (unrevisioned.length > 0) await b.finish()

// ================= B. 新しい版 → さらに新しい版（自動で読み直す） =================
// 新しい版の dist を写し、本棚の絵だけを入れ替えた版を作る（sw.js の中身の印も合わせて直す）
/** フォルダを写す（Windows の Node 24 の fs.cpSync は、日本語を含む場所で落ちることがあったので使わない） */
function copyDir(from, to) {
  mkdirSync(to, { recursive: true })
  for (const e of readdirSync(from, { withFileTypes: true })) {
    if (e.isDirectory()) copyDir(join(from, e.name), join(to, e.name))
    else copyFileSync(join(from, e.name), join(to, e.name))
  }
}
function variant(name, shelfBytes) {
  const dir = resolve('e2e-output', 'pwa-update', name)
  rmSync(dir, { recursive: true, force: true })
  copyDir(nextDir, dir)
  writeFileSync(join(dir, SHELF), shelfBytes)
  const md5 = createHash('md5').update(shelfBytes).digest('hex')
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8')
  const next = sw.replace(/(\{url:"assets\/room\/tall_bookshelf\.webp",revision:")[0-9a-f]+(")/, `$1${md5}$2`)
  if (next === sw) throw new Error('sw.js に本棚の絵がありません（中身の印が付いていない？）')
  writeFileSync(join(dir, 'sw.js'), next)
  return dir
}
// v2 の本棚は前の版の絵。前の版と新しい版で本棚の絵が同じなら、ほかの絵（本棚の影）を使う（中身が変わらないと、新しい版にならない）
const prevShelf = readFileSync(join(prevDir, SHELF))
const v2 = variant('v2', prevShelf.equals(readFileSync(join(nextDir, SHELF))) ? readFileSync(join(nextDir, 'assets/room/tall_bookshelf_shadow.webp')) : prevShelf)
const v3 = variant('v3', readFileSync(join(nextDir, 'assets/room/wood_chest_shadow.webp')))

// B1. 自宅（読み直してよい画面）で新しい版が届く → 自動で読み直し、自宅から続ける
await serve(v2)
await mark()
await checkUpdate()
const reloaded1 = await waitReloaded()
const home1 = await evaluate(`({ home: !!document.querySelector('.backdrop__room'), title: !!document.querySelector('.screen--title'), notice: document.querySelector('.update-notice')?.textContent ?? '' })`)
check('B 自宅で新しい版が届くと、押さなくても読み直し、自宅から続けて「新しい版に切り替えました」を出す', reloaded1 && home1.home && !home1.title && home1.notice.includes('新しい版に切り替えました'), JSON.stringify({ reloaded1, home1 }))
const b1 = await furnitureImage('furniture_009')
check('B 読み直した後：本棚は届いた版の絵（中身が同じ）', b1?.hash === fileHash(v2, SHELF), JSON.stringify({ b1, want: fileHash(v2, SHELF) }))
await shot('b1-auto-reload-home')
await click('おはなしのアルバム')
await sleep(300)
check('B 自宅を離れたら「新しい版に切り替えました」は消す', !(await evaluate(`!!document.querySelector('.update-notice')`)))

// B2. おはなしをもう一度見ている途中（やりかけの画面）で新しい版が届く → 読み直さない。アルバムに戻ったら読み直す
await click(story.titleJa)
await sleep(500)
const inStory = () => evaluate(`document.querySelector('.screen__eyebrow')?.textContent === 'おはなしのアルバム' && document.querySelector('h1')?.textContent === ${JSON.stringify(story.titleJa)}`)
check('B おはなしをもう一度見ている', await inStory())
await serve(v3)
await mark()
await checkUpdate()
let swNow = false
for (let i = 0; i < 160 && !swNow; i++) {
  await sleep(250)
  swNow = (await cachedUrls().catch(() => [])).some((u) => u === `${SHELF}?__WB_REVISION__=${createHash('md5').update(readFileSync(join(v3, SHELF))).digest('hex')}`)
}
await sleep(1500)
check('B おはなしの途中では、新しい版が受け持っても読み直さない（おはなしを続けられる）', swNow && (await marked()) && (await inStory()), JSON.stringify({ swNow, marked: await marked() }))
await click('閉じる')
const reloaded2 = await waitReloaded()
const home2 = await evaluate(`({ home: !!document.querySelector('.backdrop__room'), notice: document.querySelector('.update-notice')?.textContent ?? '' })`)
check('B おはなしを終えてアルバムに戻ると読み直し、自宅から続ける', reloaded2 && home2.home && home2.notice.includes('新しい版に切り替えました'), JSON.stringify({ reloaded2, home2 }))
const b2 = await furnitureImage('furniture_009')
check('B 読み直した後：本棚は届いた版の絵', b2?.hash === fileHash(v3, SHELF), JSON.stringify({ b2, want: fileHash(v3, SHELF) }))

// B3. タイトル画面で新しい版が届く → タイトル画面のまま読み直す
await load()
await sleep(500)
await serve(v2)
await mark()
await checkUpdate()
const reloaded3 = await waitReloaded()
const title3 = await evaluate(`({ title: !!document.querySelector('.screen--title'), notice: document.querySelector('.update-notice')?.textContent ?? '' })`)
check('B タイトル画面で新しい版が届くと、タイトル画面のまま読み直して「新しい版に切り替えました」を出す', reloaded3 && title3.title && title3.notice.includes('新しい版に切り替えました'), JSON.stringify({ reloaded3, title3 }))

await b.finish()
