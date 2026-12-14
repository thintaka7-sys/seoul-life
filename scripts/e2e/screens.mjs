// 画面ごとの背景と見た目を確かめる（スマホ幅とPC幅）。
// - タイトル：マップの絵を背景に敷く／マップ画面とそこから開いた設定：敷かない（GAME_SPEC 6-1）
// - 施設とそこから開いた設定：施設の背景
// - 図鑑の「学んだ単語：n / n 語」が板に載っている（QA_REPORT BUG-001）
// - 画面の上の「戻る」：自宅の画面（← マップへ）と、自宅から開く一覧の画面にあり、押すと戻る。答えている途中の画面にはない
// - 検索サイトに載せない指定（robots の noindex）がある
// 使い方: node scripts/e2e/screens.mjs <URL>

import { readFileSync, readdirSync } from 'node:fs'
import { openBrowser, saveAtHome, sleep } from './browser.mjs'

const b = await openBrowser('screens')
const { evaluate, click, heading, viewport, view, freshStart, check, layoutCheck } = b

const T = '2026-11-19T10:00:00.000Z'
const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const eventIds = readDir('events').map((e) => e.id)
const vocabIds = readDir('vocabulary').map((v) => v.id)
// カフェが開いたところ（カフェを開くイベントまで終えた）
const opener = readDir('events').find((e) => (e.unlocks ?? []).includes('cafe')).id
const newSave = saveAtHome({ progress: { completedEvents: eventIds.slice(0, eventIds.indexOf(opener) + 1) } })
const words = Object.fromEntries(vocabIds.map((id) => [id, { learnedAt: T, chapter: 1 }]))
// すべての単語を覚えたところ（イベントの中の図鑑の段階は、第3章の教材で使わなくなった）
const dictSave = saveAtHome({ progress: { completedEvents: eventIds }, learning: { words }, stats: { xp: 100 } })

const backdrop = () => evaluate(`(() => { const a = document.querySelector('.app'); const img = document.querySelector('.backdrop__sharp'); return { cls: a.classList.contains('app--backdrop'), src: img ? img.getAttribute('src') : null } })()`)
const dictCount = () => evaluate(`(() => { const p = document.querySelector('.dict-count'); const cs = getComputedStyle(p); return { bg: cs.backgroundColor, pad: cs.paddingLeft, text: p.textContent.trim() } })()`)

for (const [w, h, m] of [
  [375, 760, true],
  [1280, 800, false],
]) {
  await viewport(w, h, m)

  // --- 背景 ---
  await freshStart({ save: newSave })
  let bd = await backdrop()
  check(`${w} タイトル：マップの絵を背景に敷く`, bd.cls && (bd.src ?? '').includes('map/town'), JSON.stringify(bd))
  await click('つづきから')
  await sleep(300)
  bd = await backdrop()
  check(`${w} 自宅：自宅の背景`, bd.cls && (bd.src ?? '').includes('bg/home'), JSON.stringify(bd))
  await click('外に出る（マップへ）')
  await sleep(300)
  bd = await backdrop()
  check(`${w} マップ画面：背景を敷かない`, (await heading()) === '街のマップ' && !bd.cls && bd.src === null, JSON.stringify(bd))
  check(`${w} マップ画面：画面の中のマップの絵は表示`, await evaluate(`!!document.querySelector('.town-map img')`))
  await view(`${w}-main`)
  await click('設定')
  await sleep(300)
  bd = await backdrop()
  check(`${w} マップから開いた設定：背景を敷かない`, (await heading()) === '設定' && !bd.cls && bd.src === null, JSON.stringify(bd))
  await layoutCheck(`${w} 設定`)
  await click('戻る')
  await sleep(300)
  check(`${w} 設定から戻るとマップ`, (await heading()) === '街のマップ')
  await click('カフェ', { exact: false, within: '.town-map' })
  await sleep(300)
  bd = await backdrop()
  check(`${w} カフェ：カフェの背景`, bd.cls && (bd.src ?? '').includes('bg/cafe'), JSON.stringify(bd))
  await click('設定')
  await sleep(300)
  bd = await backdrop()
  check(`${w} カフェから開いた設定：カフェの背景のまま`, bd.cls && (bd.src ?? '').includes('bg/cafe'), JSON.stringify(bd))
  // 設定から開いた遊び方（Phase 6 区切り5）：背景はそのまま、戻ると設定
  await click('遊び方')
  await sleep(300)
  bd = await backdrop()
  check(`${w} 設定から開いた遊び方：カフェの背景のまま`, (await heading()) === '遊び方' && bd.cls && (bd.src ?? '').includes('bg/cafe'), JSON.stringify(bd))
  await layoutCheck(`${w} 遊び方`)
  await click('戻る', { within: '.screen__footer' })
  await sleep(300)
  check(`${w} 遊び方から戻ると設定`, (await heading()) === '設定')

  // --- 図鑑 ---
  await freshStart({ save: dictSave })
  await click('つづきから')
  await sleep(300)
  await click('図鑑を見る')
  await sleep(300)
  const dc = await dictCount()
  check(`${w} 図鑑画面：「学んだ単語」を板に載せる（BUG-001）`, dc.bg !== 'rgba(0, 0, 0, 0)' && dc.pad === '14px' && dc.text.includes(`${vocabIds.length} / ${vocabIds.length}`), JSON.stringify(dc))
  await layoutCheck(`${w} 図鑑`)
  await view(`${w}-dictionary`)

  // --- 画面の上の「戻る」（2026-12-09。自宅の画面と、自宅から開く一覧の画面。答えている途中の画面には出さない） ---
  const topBack = () =>
    evaluate(`(() => {
      const b = document.querySelector('.screen__header .screen__back'); const t = document.querySelector('.screen__title')
      if (!b) return null
      const r = b.getBoundingClientRect()
      return { text: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width), above: r.bottom <= t.getBoundingClientRect().top + 1 }
    })()`)
  const pressTopBack = async () => {
    await evaluate(`document.querySelector('.screen__header .screen__back').click()`)
    await sleep(300)
  }
  const topBackOk = (tb, label) => tb !== null && tb.text === `← ${label}` && tb.h >= 44 && tb.w >= 44 && tb.above
  let tb = await topBack()
  check(`${w} 図鑑：上に「← 閉じる」（44px 以上・題の上）`, topBackOk(tb, '閉じる'), JSON.stringify(tb))
  await pressTopBack()
  check(`${w} 図鑑の上の「閉じる」で自宅に戻る`, (await heading()) === '自宅')
  tb = await topBack()
  check(`${w} 自宅：上に「← マップへ」（44px 以上・題の上）`, topBackOk(tb, 'マップへ'), JSON.stringify(tb))
  await view(`${w}-back-home`)
  for (const [button, title] of [
    ['勉強する（復習・練習・ハングル）', '勉強する'],
    ['部屋を飾る（家具）', '部屋を飾る'],
    ['スタンプカード', 'スタンプカード'],
    ['実績', '実績'],
    ['おはなしのアルバム', 'おはなしのアルバム'],
  ]) {
    await click(button)
    await sleep(300)
    tb = await topBack()
    check(`${w} ${title}：上に「← 戻る」（44px 以上・題の上）`, (await heading()) === title && topBackOk(tb, '戻る'), JSON.stringify(tb))
    if (title === '部屋を飾る') await view(`${w}-back-room`)
    await pressTopBack()
    check(`${w} ${title}の上の「戻る」で自宅に戻る`, (await heading()) === '自宅')
  }
  await click('勉強する（復習・練習・ハングル）')
  await sleep(300)
  for (const [button, title] of [
    ['会話をもう一度', '会話をもう一度'],
    ['ドリル・テスト', 'ドリル・テスト'],
    ['聞き分け', '聞き分け'],
    ['ノートに書く', 'ノートに書く'],
    ['ハングル（', 'ハングル'],
  ]) {
    await click(button, { exact: button !== 'ハングル（' })
    await sleep(300)
    tb = await topBack()
    check(`${w} ${title}の一覧：上に「← 戻る」`, (await heading()) === title && topBackOk(tb, '戻る'), JSON.stringify(tb))
    await pressTopBack()
    check(`${w} ${title}の一覧の上の「戻る」で「勉強する」に戻る`, (await heading()) === '勉強する')
  }
  // 答えている途中の画面（ドリル）には出さない
  await click('ドリル・テスト')
  await sleep(300)
  await evaluate(`document.querySelector('.lesson-item').click()`)
  await sleep(300)
  check(`${w} ドリルの画面（答えている途中）：上の「戻る」は出さない`, (await topBack()) === null, await heading())
  // 自宅の上の「マップへ」でマップへ
  await freshStart({ save: dictSave })
  await click('つづきから')
  await sleep(300)
  await pressTopBack()
  check(`${w} 自宅の上の「マップへ」でマップに出る`, (await heading()) === '街のマップ')
}

const robots = await evaluate(`document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? ''`)
check('検索サイトに載せない（robots: noindex, nofollow）', robots.includes('noindex') && robots.includes('nofollow'), robots)

b.finish()
