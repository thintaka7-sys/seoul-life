// Phase 8 区切り0.5（新しい図の種類：分かれ道の図 branch・変化の段階の図 change）を、画面で確かめて写真を撮る。
// - 教材のデータから、新しい図を使っている文法カードを探す。そのカードを習うイベントの段階から始めて（セーブデータを入れて「つづきから」）、
//   カードまでめくる
// - 図の数（教材の figures の数）、分かれ道の道の数・種類の札、変化の段階の数・色を付けた文字、横にはみ出さないこと・44px を確かめる
// - 写真：幅375・1280（カードごと）
// 新しい図を使う教材がまだないときは、そう知らせて終わる（NG にはしない）。
// 使い方: node scripts/e2e/figures.mjs <URL>

import { readdirSync, readFileSync } from 'node:fs'
import { openBrowser, saveAtHome, sleep } from './browser.mjs'

const NEW_TYPES = ['branch', 'change']
const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const events = readDir('events')
const grammars = readDir('grammar')
const BRANCH_LABELS = { batchim: 'パッチムで分かれる', vowel: '母音で分かれる' }
// 横に並べる図の幅（src/styles/global.css の @container と同じ値）。道の数ごと・変化の段階
const BRANCH_ROW_WIDTH = { 2: 400, 3: 560, 4: 720 }
const CHANGE_ROW_WIDTH = 640

// 新しい図を使っている文法カードと、それを習うイベントの段階
const targets = grammars
  .filter((g) => (g.figures ?? []).some((f) => NEW_TYPES.includes(f.type)))
  .flatMap((g) => {
    for (const e of events) {
      const step = e.steps.findIndex((s) => s.type === 'learn' && (s.grammar ?? []).includes(g.id))
      if (step >= 0) return [{ grammar: g, event: e, step }]
    }
    console.log(`（${g.id} を習うイベントの段階が見つからないので、飛ばす）`)
    return []
  })
if (targets.length === 0) {
  console.log('新しい図（branch・change）を使っている文法カードは、まだありません')
  process.exit(0)
}

const b = await openBrowser('figures')
const { evaluate, click, viewport, shot, freshStart, check, layoutCheck } = b

const waitFor = async (cond, ms = 5000) => {
  for (let t = 0; t < ms; t += 100) {
    if (await evaluate(cond)) return true
    await sleep(100)
  }
  return false
}

/** いま出ている文法カードの図の様子 */
const cardFigures = () =>
  evaluate(`(() => {
    const card = document.querySelector('.learn-card')
    if (!card) return null
    const figs = [...card.querySelectorAll('.figure')]
    // @container が測る幅（図の枠の内側。padding を除く）
    const inner = (f) => { const cs = getComputedStyle(f); return f.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }
    const sameRow = (els) => { const t = els.map((x) => x.getBoundingClientRect().top); return t.length > 1 && t.every((v) => Math.abs(v - t[0]) < 2) }
    return {
      count: figs.length,
      branches: [...card.querySelectorAll('.figure--branch')].map((f) => ({
        kind: f.querySelector('.branch__kind')?.textContent ?? null,
        routes: f.querySelectorAll('.branch__route').length,
        examples: f.querySelectorAll('.branch__example').length,
        speak: f.querySelectorAll('.branch__example button').length,
        width: inner(f),
        horizontal: sameRow([...f.querySelectorAll('.branch__route')]),
      })),
      changes: [...card.querySelectorAll('.figure--change')].map((f) => ({
        stages: f.querySelectorAll('.change__step').length,
        marks: [...f.querySelectorAll('.change__mark')].map((m) => m.textContent),
        notes: f.querySelectorAll('.change__note').length,
        speak: f.querySelectorAll('.change__step--last button').length,
        width: inner(f),
        horizontal: sameRow([...f.querySelectorAll('.change__step')]),
      })),
      // 図の中身が図の枠からはみ出していないか
      overflow: figs.some((f) => f.scrollWidth > f.clientWidth + 1),
    }
  })()`)

const earlierEvents = (e) => events.filter((x) => x.chapter < e.chapter).map((x) => x.id)

for (const W of [375, 1280]) {
  const P = `幅${W}`
  await viewport(W, W === 1280 ? 800 : 700, W !== 1280)
  for (const { grammar: g, event: e, step } of targets) {
    const save = saveAtHome({
      progress: { currentLocationId: e.location, completedEvents: [...new Set(['event_004', 'event_005', ...earlierEvents(e)])], activeEvent: { id: e.id, step } },
      stats: { xp: 5000, levelShown: 99 },
    })
    await freshStart({ save })
    await click('つづきから')
    const title = g.title
    // カードをめくって、その文法カードまで進める
    let found = false
    for (let i = 0; i < 30 && !found; i++) {
      found = await evaluate(`(document.querySelector('.learn-card')?.textContent ?? '').includes(${JSON.stringify(title)}) && !!document.querySelector('.learn-card .figure')`)
      if (!found) {
        const ok = await waitFor(`[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === '次へ' && !b.disabled)`, 2000)
        if (!ok) break
        await click('次へ')
        await sleep(150)
      }
    }
    check(`${P} ${g.id}（${e.id} の段階 ${step}）：文法カードまで進める`, found)
    if (!found) continue
    const want = g.figures
    const got = await cardFigures()
    check(`${P} ${g.id}：図の数（${want.length}個）`, got.count === want.length, JSON.stringify(got))
    const wantBranches = want.filter((f) => f.type === 'branch')
    wantBranches.forEach((f, i) => {
      const x = got.branches[i]
      const examples = f.routes.reduce((n, r) => n + r.examples.length, 0)
      check(
        `${P} ${g.id}：分かれ道の図${i + 1}（道${f.routes.length}本・例${examples}個・札「${f.kind === undefined ? 'なし' : BRANCH_LABELS[f.kind]}」）`,
        x !== undefined && x.routes === f.routes.length && x.examples === examples && x.speak === examples && x.kind === (f.kind === undefined ? null : BRANCH_LABELS[f.kind]),
        JSON.stringify(x),
      )
      // 図の幅が足りるときだけ横に並べる（375px ではいつも縦）
      if (x !== undefined) {
        const row = x.width >= BRANCH_ROW_WIDTH[f.routes.length]
        check(`${P} ${g.id}：分かれ道の図${i + 1}の道を${row ? '横' : '縦'}に並べる（図の幅 ${Math.round(x.width)}px）`, x.horizontal === row && (W !== 375 || !row), JSON.stringify(x))
      }
    })
    want
      .filter((f) => f.type === 'change')
      .forEach((f, i) => {
        const x = got.changes[i]
        const marks = f.stages.flatMap((s) => (s.mark === undefined ? [] : [s.mark]))
        const notes = f.stages.filter((s) => s.noteJa !== undefined).length
        check(
          `${P} ${g.id}：変化の段階の図${i + 1}（段階${f.stages.length}つ・色${marks.length}か所・ひとこと${notes}つ・最後に読み上げ）`,
          x !== undefined && x.stages === f.stages.length && JSON.stringify(x.marks) === JSON.stringify(marks) && x.notes === notes && x.speak === 1,
          JSON.stringify(x),
        )
        if (x !== undefined) {
          const row = x.width >= CHANGE_ROW_WIDTH
          check(`${P} ${g.id}：変化の段階の図${i + 1}を${row ? '横' : '縦'}に並べる（図の幅 ${Math.round(x.width)}px）`, x.horizontal === row, JSON.stringify(x))
        }
      })
    check(`${P} ${g.id}：図の中身が枠からはみ出さない`, !got.overflow)
    await layoutCheck(`${P} ${g.id}`)
    await evaluate(`document.querySelector('.learn-card .figure--branch, .learn-card .figure--change')?.scrollIntoView({ block: 'start' })`)
    await shot(`figures-${g.id}-${W}`)
  }
}

await b.finish()
