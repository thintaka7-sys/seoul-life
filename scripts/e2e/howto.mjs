// Phase 6 区切り5（遊び方の説明・版の番号）を、画面を操作して確かめる。
// - タイトル画面と設定の画面（いちばん上）から「遊び方」を開ける。今の画面の上に重ねて出し、閉じると元の画面に戻る
//   （設定から開いたら設定へ。設定のスクロール位置もそのまま）。ブラウザの「戻る」でも同じ
// - 見出し7つを開け閉めでき、開いたときは最初の「このゲームについて」だけ開いている。44px・横にはみ出さない
// - 設定の画面の下に版の番号（「版 2026-12-14・a890d9d」の形）。--commit を付けると、その番号かも確かめる
// - 写真：遊び方（幅320・375・1280。開いた所・見出しを全部開いた所）、版の番号
// 使い方: node scripts/e2e/howto.mjs <URL> [--commit a890d9d]

import { openBrowser, saveAtHome, sleep } from './browser.mjs'

const args = process.argv.slice(3)
const commit = args.includes('--commit') ? args[args.indexOf('--commit') + 1] : null

const b = await openBrowser('howto')
const { send, evaluate, click, viewport, shot, freshStart, check, layoutCheck } = b

const HEADINGS = ['このゲームについて', '進め方', '答え方', '音について', 'ホーム画面に追加する（おすすめ）', 'データの保存', '困ったときは']

const howto = () =>
  evaluate(`(() => {
    const page = document.querySelector('.howto')
    const holder = document.querySelector('.scene-holder')
    return {
      title: document.querySelector('main h1')?.textContent ?? '',
      headings: page ? [...page.querySelectorAll('summary')].map((s) => s.textContent.trim()) : [],
      open: page ? [...page.querySelectorAll('details')].map((d) => d.open) : [],
      text: page?.innerText ?? '',
      hidden: holder?.hidden === true && holder?.inert === true,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })()`)
const visibleTitle = () => evaluate(`(document.querySelector('.scene-holder:not([hidden]) main h1') ?? document.querySelector('main h1'))?.textContent ?? ''`)
const isTitle = () => evaluate(`!!document.querySelector('.scene-holder:not([hidden]) .screen--title')`)
async function touch() {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: 5, y: 5, button: 'left', clickCount: 1 })
  await sleep(200)
}

for (const W of [320, 375, 1280]) {
  const P = `幅${W}`
  await viewport(W, W === 1280 ? 800 : 700, W !== 1280)
  await freshStart()

  // タイトル画面から開く
  await click('遊び方')
  await sleep(300)
  const h = await howto()
  check(`${P}：タイトル画面の「遊び方」で、遊び方の画面を上に重ねて出す（タイトル画面は隠す）`, h.title === '遊び方' && h.hidden, JSON.stringify({ title: h.title, hidden: h.hidden }))
  check(`${P}：見出しは7つ（教材担当の案の順）`, JSON.stringify(h.headings) === JSON.stringify(HEADINGS), JSON.stringify(h.headings))
  check(`${P}：開いたときは「このゲームについて」だけ開いている`, JSON.stringify(h.open) === JSON.stringify([true, false, false, false, false, false, false]), JSON.stringify(h.open))
  check(`${P}：横にはみ出さない（開いたとき）`, !h.overflow)
  await layoutCheck(`${P}：遊び方（開いたとき）`)
  await shot(`howto-${W}-open`)

  // 見出しを全部開く
  for (let i = 1; i < HEADINGS.length; i++) await evaluate(`document.querySelectorAll('.howto summary')[${i}].click()`)
  await sleep(200)
  const all = await howto()
  check(`${P}：見出しをタップすると開く（全部開いた）`, all.open.every(Boolean), JSON.stringify(all.open))
  check(
    `${P}：文の中の名前が今の画面に合っている（「▶ 聞く」・自宅の「勉強する」・ドリル・テスト・「音声入力」・「2回くり返す」）`,
    ['「▶ 聞く」', '自宅の「勉強する」', 'ドリル・テスト', '設定の「音声入力」', '「2回くり返す」', 'ファイルに書き出す', '読み上げの確認', '版の番号'].every((t) => all.text.includes(t)),
  )
  check(`${P}：太字の印（**）がそのまま出ていない。太字は3つ（選ぶ・書く・話す）`, !all.text.includes('**') && (await evaluate(`document.querySelectorAll('.howto strong').length`)) === 3)
  check(`${P}：横にはみ出さない（全部開いたとき）`, !all.overflow)
  await layoutCheck(`${P}：遊び方（全部開いたとき）`)
  await shot(`howto-${W}-all`)

  // もう一度タップすると閉じる
  await evaluate(`document.querySelectorAll('.howto summary')[0].click()`)
  await sleep(100)
  check(`${P}：開いた見出しをもう一度タップすると閉じる`, (await howto()).open[0] === false)

  // 戻る → タイトル画面
  await click('戻る', { within: '.screen__footer' })
  await sleep(300)
  check(`${P}：「戻る」でタイトル画面に戻る`, await isTitle())
}

// 設定から開く（幅375。施設の画面 → 設定 → 遊び方 → 設定 → 施設）
await viewport(375, 700, true)
await freshStart({ save: saveAtHome() })
await touch()
await b.continueToHome()
const placeTitle = await visibleTitle()
await click('設定')
await sleep(300)
const first = await evaluate(`(() => { const body = document.querySelector('.screen__body'); const btn = body?.querySelector('button'); return btn?.textContent.trim() ?? '' })()`)
check('設定：いちばん上のボタンが「遊び方」', first === '遊び方', first)

// 版の番号（設定の画面の下）
const version = await evaluate(`document.querySelector('.version-label')?.textContent ?? ''`)
const m = version.match(/^版 (\d{4}-\d{2}-\d{2})・([0-9a-f]{7,})(\+?)$/)
check('設定：画面の下に版の番号（「版 年-月-日・コミットの番号」）', m !== null, version)
if (commit !== null) check(`設定：版の番号が ${commit}（公開した版のコミット）`, m !== null && m[2] === commit && m[3] === '', version)
await evaluate(`document.querySelector('.version-label').scrollIntoView({ block: 'center' })`)
await sleep(200)
await b.view('version-375')
const settingsScroll = await evaluate('Math.round(window.scrollY)')

// 設定の上に遊び方を重ねる（いちばん上のボタン。スクロールして押したふり）
await evaluate(`document.querySelector('.settings-howto button').click()`)
await sleep(300)
const hs = await howto()
check('設定 →「遊び方」：遊び方の画面を出す', hs.title === '遊び方', JSON.stringify({ title: hs.title }))
const settingsGone = await evaluate(`!document.querySelector('.version-label')`)
check('設定 →「遊び方」：設定の画面は見えない（遊び方だけ）', settingsGone)
await click('戻る', { within: '.screen__footer' })
await sleep(400)
const back1 = await evaluate(`({ title: document.querySelector('main h1')?.textContent ?? '', y: Math.round(window.scrollY) })`)
check('遊び方の「戻る」：設定の画面に戻り、スクロール位置もそのまま', back1.title === '設定' && Math.abs(back1.y - settingsScroll) <= 2, JSON.stringify({ back1, settingsScroll }))

// ブラウザの「戻る」：遊び方 → 設定 → 施設
await evaluate(`document.querySelector('.settings-howto button').click()`)
await sleep(300)
await evaluate('history.back()')
await sleep(600)
check('ブラウザの「戻る」：遊び方を閉じて設定に戻る', (await evaluate(`document.querySelector('main h1')?.textContent ?? ''`)) === '設定')
await evaluate('history.back()')
await sleep(600)
check('ブラウザの「戻る」：もう一度で設定を閉じて、施設の画面に戻る', (await visibleTitle()) === placeTitle && !(await evaluate(`!!document.querySelector('.version-label')`)), placeTitle)

// タイトル画面の遊び方で、ブラウザの「戻る」
await freshStart()
await touch()
await click('遊び方')
await sleep(300)
await evaluate('history.back()')
await sleep(600)
check('ブラウザの「戻る」：タイトル画面から開いた遊び方を閉じて、タイトル画面に戻る', await isTitle())

await b.finish()
