// iPhone の Safari に近い WebKit（Playwright の WebKit）で、「覚えよう」のカードの文字が横にはみ出さないかを確かめる（Phase 9 区切り0）。
// BUG-018（文法カードの題が Safari だけで折れずにはみ出す）は、開発者が iPhone で見つけるまで分からなかった。
// ほかの e2e（Edge）では見えない Safari の折り方の問題を、区切りごとに見つけるため。
//
// 使い方: node scripts/e2e/webkit.mjs <URL> [--chapters 16,17] [--widths 320,375] [--shots]
//   最初に1回だけ、WebKit を手元に入れる： npx playwright-core install webkit
//   --chapters：確かめる章（省略したら全部の章）。区切りでは、入れた章を指定する
//   --widths：幅（省略したら 320・375）
//   --shots：文法カードの写真を撮る（NG のカードは、指定しなくても撮る）
//
// 確かめること（章の「覚えよう」の段階を、1つずつ途中から始めて、カードを1枚ずつめくる）：
//   - カードの中の文字・図が、カードの右の端からはみ出さない
//   - ページに横スクロールが出ない
// Windows の WebKit は iPhone の Safari と同じではない（字の形・幅は少し違う）。見つけられるのは、折り方（word-break など）の違いによるはみ出し。
// 写真は e2e-output/webkit/ に出す。

import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { devices, webkit } from 'playwright-core'
import { FAST_SETTINGS, saveAtHome, sleep } from './browser.mjs'

const url = process.argv[2]
if (url === undefined || url.startsWith('--')) {
  console.error('使い方: node scripts/e2e/webkit.mjs <URL> [--chapters 16,17] [--widths 320,375] [--shots]')
  process.exit(2)
}
const argOf = (name) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? (process.argv[i + 1] ?? '') : undefined
}
const chapters = (argOf('--chapters') ?? '').split(',').map(Number).filter((n) => n > 0)
const widths = (argOf('--widths') ?? '320,375').split(',').map(Number).filter((n) => n > 0)
const allShots = process.argv.includes('--shots')

const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const events = readDir('events')
const earlierEvents = (e) => events.filter((x) => x.chapter < e.chapter).map((x) => x.id)

// 確かめる「覚えよう」の段階（章の順・ファイルの順）
const targets = events
  .filter((e) => chapters.length === 0 || chapters.includes(e.chapter))
  .flatMap((e) => e.steps.flatMap((s, step) => (s.type === 'learn' ? [{ event: e, step }] : [])))
if (targets.length === 0) {
  console.log('確かめる「覚えよう」の段階がありません（--chapters を見直してください）')
  process.exit(2)
}

const outDir = join(import.meta.dirname, '..', '..', 'e2e-output', 'webkit')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const results = []
const problems = []
const check = (label, ok, detail = '') => results.push([label, ok, detail])

let browser
try {
  browser = await webkit.launch()
} catch (e) {
  console.error(`WebKit を起動できません。最初に1回だけ「npx playwright-core install webkit」を流してください。\n${e instanceof Error ? e.message : String(e)}`)
  process.exit(2)
}

/** いま出ているカード（題・はみ出し・横スクロール） */
const inspectCard = (page) =>
  page.evaluate(() => {
    const card = document.querySelector('.learn-card')
    if (card === null) return null
    const right = card.getBoundingClientRect().right + 1
    const over = [...card.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.right > right
      })
      .map((el) => (el.textContent ?? '').trim().slice(0, 24))
    const title = card.querySelector('.learn-card__title')
    return {
      kind: card.querySelector('.figure, .grammar-bubble, .teacher-says') !== null && title !== null && card.textContent.includes('文法') ? 'grammar' : 'card',
      title: (title?.textContent ?? card.querySelector('[lang="ko"]')?.textContent ?? '').trim(),
      over: [...new Set(over)].slice(0, 4),
      titleOver: title !== null && title.scrollWidth > title.clientWidth + 1,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    }
  })

const clickButton = (page, text) =>
  page.evaluate((t) => {
    const b = [...document.querySelectorAll('main button, body button')].find((x) => x.textContent.replace(/▼/g, '').trim() === t && !x.disabled && !x.closest('[inert]'))
    if (b === undefined) return false
    b.click()
    return true
  }, text)

let shotNo = 0
for (const W of widths) {
  // iPhone 13 の Safari の設定（縦の幅だけ変える）
  const context = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: 700 } })
  const page = await context.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`))
  for (const { event: e, step } of targets) {
    const label = `幅${W} ${e.id}（第${e.chapter}章）の段階${step}`
    const save = saveAtHome({
      progress: { currentLocationId: e.location, completedEvents: [...new Set(['event_004', 'event_005', ...earlierEvents(e)])], activeEvent: { id: e.id, step } },
      stats: { xp: 5000, levelShown: 99 },
    })
    await page.goto(url)
    await page.evaluate(
      ([settings, saveData]) => {
        localStorage.clear()
        localStorage.setItem('seoul-life:settings', JSON.stringify(settings))
        localStorage.setItem('seoul-life:save', JSON.stringify(saveData))
      },
      [FAST_SETTINGS, save],
    )
    await page.reload()
    await page.waitForSelector('button', { timeout: 20_000 })
    if (!(await clickButton(page, 'つづきから'))) {
      check(`${label}：「つづきから」で始められる`, false)
      continue
    }
    let card = null
    for (let t = 0; t < 50 && card === null; t++) {
      await sleep(100)
      card = await inspectCard(page)
    }
    if (card === null) {
      check(`${label}：「覚えよう」のカードが出る`, false)
      continue
    }
    // カードを1枚ずつめくって、はみ出しを見る（最後のカードは「覚えた！」なので押さない）
    for (let n = 1; n <= 40; n++) {
      await sleep(150)
      const c = await inspectCard(page)
      if (c === null) break
      const ok = c.over.length === 0 && !c.titleOver && !c.overflowX
      check(`${label}：カード${n}（${c.title.slice(0, 20)}）がはみ出さない`, ok, ok ? '' : JSON.stringify(c))
      if (!ok || (allShots && c.kind === 'grammar')) {
        shotNo++
        // 前の章の実績・家具の知らせ（toast）がカードに重なるので、写真では隠す（はみ出しの確かめには関わらない）
        await page.addStyleTag({ content: '.toast-area { display: none !important; }' })
        await page.locator('.learn-card').screenshot({ path: join(outDir, `webkit-${W}-${e.id}-${step}-${n}${ok ? '' : '-NG'}.png`) })
      }
      if (!(await clickButton(page, '次へ'))) break
    }
  }
  await context.close()
}
await browser.close()

for (const [label, ok, detail] of results) console.log(`${ok ? 'OK' : 'NG'}  ${label}${detail ? '  ' + detail : ''}`)
const passed = results.filter((r) => r[1]).length
console.log(`\n${passed}/${results.length} OK`)
console.log(problems.length ? 'コンソール・通信の問題:\n' + [...new Set(problems)].join('\n') : 'コンソールのエラー・警告: なし')
console.log(`スクリーンショット（${shotNo}枚）: ${outDir}`)
process.exit(passed === results.length && problems.length === 0 ? 0 : 1)
