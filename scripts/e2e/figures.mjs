// Phase 8 区切り0.5（新しい図の種類：分かれ道の図 branch・変化の段階の図 change）と、区切り1（第1部の文法カード・ドリルに足した図）を、
// 画面で確かめて写真を撮る。
// - 教材のデータから、新しい図か、札を重ねた絵の図を使っている文法カードを探す。そのカードを習うイベントの段階から始めて
//   （セーブデータを入れて「つづきから」）、カードまでめくる
// - 図の数（教材の figures の数）、分かれ道の道の数・種類の札、変化の段階の数・色を付けた文字、横にはみ出さないこと・44px を確かめる
// - 札を重ねた絵の図（文法カードと基礎ドリル）：絵が出て、札の数が教材と同じ、札どうしが重ならない、札が絵からはみ出さない
// - 写真：幅375・1280（カード・ドリルの図ごと。figures-<ID>-<幅>-<図の番号>）
// - 吹き出しの形の文法カード（bubbles。Phase 9 の前の見直し）：吹き出しの数・見出し、図がその吹き出しの中（すぐ後ろ）にあること
// 対象の教材がまだないときは、そう知らせて終わる（NG にはしない）。
// - 図の読みの行（カタカナ）：語の途中で折り返さない（空白の所だけで折る。Phase 9 区切り5 の Q1）。読みの行ごとの行数と折れた所を readings-<幅>.json に書き出す
// 使い方: node scripts/e2e/figures.mjs <URL> [--grammar grammar_027,…] [--all] [--widths 320,375,1280]
//   --widths：文法カードを確かめる幅（省略したら 375・1280。BUG-018 の直しで、幅320 も見られるようにした）
//   --all：図のある文法カードとドリルを、すべて確かめる（読みの行の折り返しを直す前と後で比べるため。Phase 9 区切り5）

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openBrowser, saveAtHome, sleep } from './browser.mjs'

const NEW_TYPES = ['branch', 'change', 'table']
const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const events = readDir('events')
const grammars = readDir('grammar')
/** 文法カードのすべての図（カードの figures と、吹き出しごとの figures。src/data/types.ts の grammarFigures と同じ） */
const allFigures = (g) => [...(g.figures ?? []), ...(g.bubbles ?? []).flatMap((b) => b.figures ?? [])]
const drills = readDir('drills')
/** 札を重ねた絵の図 */
const labeledImage = (f) => f.type === 'image' && (f.labels ?? []).length > 0
const BRANCH_LABELS = { batchim: 'パッチムで分かれる', vowel: '母音で分かれる' }
// 横に並べる図の幅（src/styles/global.css の @container と同じ値）。道の数ごと・変化の段階
const BRANCH_ROW_WIDTH = { 2: 400, 3: 560, 4: 720 }
const CHANGE_ROW_WIDTH = 640

// --grammar grammar_027,… で、ほかの図だけの文法カードも足せる（写真を撮るため。区切り3）
const extraArg = process.argv.indexOf('--grammar')
const extraGrammar = new Set(extraArg >= 0 ? (process.argv[extraArg + 1] ?? '').split(',').filter((x) => x !== '') : [])
const ALL = process.argv.includes('--all')
// 新しい図か、札を重ねた絵の図を使っている文法カードと、それを習うイベントの段階
const targets = grammars
  .filter((g) => extraGrammar.has(g.id) || (ALL && allFigures(g).length > 0) || g.bubbles !== undefined || allFigures(g).some((f) => NEW_TYPES.includes(f.type) || labeledImage(f)))
  .flatMap((g) => {
    for (const e of events) {
      const step = e.steps.findIndex((s) => s.type === 'learn' && (s.grammar ?? []).includes(g.id))
      if (step >= 0) return [{ grammar: g, event: e, step }]
    }
    console.log(`（${g.id} を習うイベントの段階が見つからないので、飛ばす）`)
    return []
  })
const drillTargets = drills.filter((d) => (ALL && (d.figures ?? []).length > 0) || (d.figures ?? []).some(labeledImage))
if (targets.length === 0 && drillTargets.length === 0) {
  console.log('新しい図（branch・change）や札を重ねた絵の図を使っている文法カード・ドリルは、まだありません')
  process.exit(0)
}

const b = await openBrowser('figures')
const { evaluate, click, viewport, shot, freshStart, check, layoutCheck, outDir } = b

const waitFor = async (cond, ms = 5000) => {
  for (let t = 0; t < ms; t += 100) {
    if (await evaluate(cond)) return true
    await sleep(100)
  }
  return false
}

/** 札を重ねた絵の図の様子（root の中の .figure--image ごと）。札どうしの重なり・絵からのはみ出しを測る */
const imageFigures = (root) =>
  evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(root)})
    if (!root) return null
    return [...root.querySelectorAll('.figure--image')].map((f) => {
      const img = f.querySelector('.figure__img')
      const art = f.querySelector('.figure__art')?.getBoundingClientRect()
      const labels = [...f.querySelectorAll('.figure__label')].map((l) => { const r = l.getBoundingClientRect(); return { text: l.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom } })
      const overlaps = []
      for (let i = 0; i < labels.length; i++)
        for (let j = i + 1; j < labels.length; j++) {
          const a = labels[i], b = labels[j]
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlaps.push(a.text + '／' + b.text + '（横 ' + Math.round(Math.min(a.right, b.right) - Math.max(a.left, b.left)) + 'px・縦 ' + Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) + 'px）')
        }
      const outside = art === undefined ? [] : labels.filter((l) => l.left < art.left - 1 || l.right > art.right + 1 || l.top < art.top - 1 || l.bottom > art.bottom + 1).map((l) => l.text)
      return { loaded: !!img && img.complete && img.naturalWidth > 0, width: Math.round(art?.width ?? 0), labels: labels.length, overlaps, outside }
    })
  })()`)

/** 札を重ねた絵の図を確かめる（want は教材の figures、root は図を探す所） */
async function checkImageFigures(P, id, want, root) {
  const got = (await imageFigures(root)) ?? []
  want
    .filter((f) => f.type === 'image')
    .forEach((f, i) => {
      const x = got[i]
      const n = (f.labels ?? []).length
      check(`${P} ${id}：絵の図${i + 1}（${f.image}）の絵が出て、札が${n}個`, x !== undefined && x.loaded && x.labels === n, JSON.stringify(x))
      if (x === undefined || n === 0) return
      check(`${P} ${id}：絵の図${i + 1}（${f.image}。絵の幅 ${x.width}px）の札どうしが重ならない`, x.overlaps.length === 0, x.overlaps.join('、'))
      check(`${P} ${id}：絵の図${i + 1}（${f.image}）の札が絵からはみ出さない`, x.outside.length === 0, x.outside.join('、'))
    })
}

/** root の中の図を1つずつ画面の上に出して撮る */
async function shotFigures(root, name) {
  const n = await evaluate(`document.querySelectorAll(${JSON.stringify(`${root} .figure`)}).length`)
  for (let i = 0; i < n; i++) {
    await evaluate(`document.querySelectorAll(${JSON.stringify(`${root} .figure`)})[${i}]?.scrollIntoView({ block: 'start' })`)
    await sleep(150)
    await shot(`${name}-${i + 1}`)
  }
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
      tables: [...card.querySelectorAll('.figure--table')].map((f) => ({
        columns: f.querySelectorAll('th').length,
        rows: f.querySelectorAll('tbody tr').length,
        speak: f.querySelectorAll('.table-fig__speak').length,
        marks: [...f.querySelectorAll('.change__mark')].map((m) => m.textContent),
        // マスの中身がマスからはみ出していないか・読み上げのマスの高さ（44px 以上）
        cellOver: [...f.querySelectorAll('th, td, .table-fig__korean')].filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent),
        lowButtons: [...f.querySelectorAll('.table-fig__speak')].filter((x) => x.getBoundingClientRect().height < 44).length,
        tableOver: f.querySelector('table').getBoundingClientRect().right > f.getBoundingClientRect().right + 1,
      })),
      // 図の中身が図の枠からはみ出していないか
      overflow: figs.some((f) => f.scrollWidth > f.clientWidth + 1),
    }
  })()`)

/**
 * root の中の図の読みの行（カタカナだけの文字の要素）を、1つずつ測る。
 * 1文字ずつ位置を見て、行が変わった所を探し、その前と後がどちらも空白でなければ「語の途中で折れた」とする
 */
const readingLines = (root) =>
  evaluate(`(() => {
    const kana = /[\\u30A0-\\u30FF]/
    const only = /^[\\u30A0-\\u30FF\\u3000\\s・／ー（）()［］、。？！?!〜~]+$/
    const els = [...document.querySelectorAll(${JSON.stringify(`${root} .figure *`)})].filter((el) => el.children.length === 0 && kana.test(el.textContent) && only.test(el.textContent.trim()) && el.getClientRects().length > 0)
    return els.map((el) => {
      const node = [...el.childNodes].find((n) => n.nodeType === 3)
      const text = node?.textContent ?? ''
      const range = document.createRange()
      const tops = []
      for (let i = 0; i < text.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const r = [...range.getClientRects()].find((x) => x.width > 0)
        tops.push(r === undefined ? null : r.top)
      }
      // 折れ目：前の行の最後の字と次の行の最初の字のあいだ。行の終わりの空白は幅が 0 になる（tops が null）ので、
      // あいだの字（飛ばした字）も見て、空白があれば空白の所で折れたとみなす
      const breaks = []
      let prev = null
      for (let i = 0; i < text.length; i++) {
        if (tops[i] === null) continue
        if (prev !== null && tops[i] > tops[prev] + 4) breaks.push({ at: i, mid: !/\\s/.test(text.slice(prev, i + 1)) })
        prev = i
      }
      // 枠より長い1語（その語が行の頭から始まっていて、それでも収まらない）は、語の途中で折ってよい（overflow-wrap: anywhere。Phase 9 区切り5 の Q1）
      const lineStarts = [0, ...breaks.map((x) => x.at)]
      const longWord = (x) => lineStarts.some((s) => s < x.at && !/\\s/.test(text.slice(s, x.at)))
      const mark = (x) => text.slice(0, x.at) + '／' + text.slice(x.at)
      const fig = el.closest('.figure')
      return { text, lines: breaks.length + 1, mid: breaks.filter((x) => x.mid && !longWord(x)).map(mark), longWord: breaks.filter((x) => x.mid && longWord(x)).map(mark), figure: [...document.querySelectorAll(${JSON.stringify(`${root} .figure`)})].indexOf(fig) + 1, width: Math.round(el.getBoundingClientRect().width) }
    })
  })()`)

const readingRecords = {}
/** 図の読みの行が、語の途中で折れていないかを確かめて、記録に残す */
async function checkReadings(P, W, id, root) {
  const got = (await readingLines(root)) ?? []
  ;(readingRecords[W] ??= {})[id] = got
  const mid = got.filter((x) => x.mid.length > 0)
  check(`${P} ${id}：図の読みの行（${got.length}つ）が、語の途中で折れない`, mid.length === 0, mid.map((x) => `図${x.figure}「${x.mid.join('」「')}」（幅 ${x.width}px）`).join('、'))
}

const earlierEvents = (e) => events.filter((x) => x.chapter < e.chapter).map((x) => x.id)

// --widths 320,375,1280 で、文法カードを確かめる幅を変えられる（BUG-018）
const widthArg = process.argv.indexOf('--widths')
const cardWidths = widthArg >= 0 ? (process.argv[widthArg + 1] ?? '').split(',').map(Number).filter((n) => n > 0) : [375, 1280]

for (const W of cardWidths) {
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
      found = await evaluate(`(document.querySelector('.learn-card')?.textContent ?? '').includes(${JSON.stringify(title)}) && (${allFigures(g).length === 0} || !!document.querySelector('.learn-card .figure'))`)
      if (!found) {
        const ok = await waitFor(`[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === '次へ' && !b.disabled)`, 2000)
        if (!ok) break
        await click('次へ')
        await sleep(150)
      }
    }
    check(`${P} ${g.id}（${e.id} の段階 ${step}）：文法カードまで進める`, found)
    if (!found) continue
    const want = allFigures(g)
    if (g.bubbles !== undefined) {
      // 吹き出しの形：吹き出しごとに、見出しの札と、その吹き出しのすぐ後ろに出す図の数
      const shownBubbles = await evaluate(`[...document.querySelectorAll('.learn-card .grammar-bubble')].map((b) => ({ heading: b.querySelector('.grammar-bubble__heading')?.textContent ?? null, figures: b.querySelectorAll('.figure').length }))`)
      const wantBubbles = g.bubbles.map((b) => ({ heading: b.headingJa ?? null, figures: (b.figures ?? []).length }))
      check(`${P} ${g.id}：吹き出し${wantBubbles.length}個（見出しと、吹き出しごとの図の数）`, JSON.stringify(shownBubbles) === JSON.stringify(wantBubbles), JSON.stringify(shownBubbles))
    }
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
        check(`${P} ${g.id}：分かれ道の図${i + 1}の道を${row ? '横' : '縦'}に並べる（図の幅 ${Math.round(x.width)}px）`, x.horizontal === row && (W > 375 || !row), JSON.stringify(x))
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
    want
      .filter((f) => f.type === 'table')
      .forEach((f, i) => {
        const x = got.tables[i]
        const speak = f.rows.flat().filter((c) => c.korean !== undefined).length
        const marks = f.rows.flat().flatMap((c) => (c.mark === undefined ? [] : [c.mark]))
        check(
          `${P} ${g.id}：表の図${i + 1}（列${f.columns.length}・行${f.rows.length}・読み上げのマス${speak}・色${marks.length}か所）`,
          x !== undefined && x.columns === f.columns.length && x.rows === f.rows.length && x.speak === speak && JSON.stringify(x.marks) === JSON.stringify(marks),
          JSON.stringify(x),
        )
        check(`${P} ${g.id}：表の図${i + 1}のマスの中身がはみ出さず、読み上げのマスは高さ44px以上`, x !== undefined && x.cellOver.length === 0 && x.lowButtons === 0 && !x.tableOver, JSON.stringify(x))
      })
    check(`${P} ${g.id}：図の中身が枠からはみ出さない`, !got.overflow)
    // 題：韓国語の部分だけ lang="ko"（日本語に「語の途中で折らない」が効くと、Safari で折れずにはみ出す。BUG-018）。カードの右からはみ出さない
    const head = await evaluate(`(() => {
      const card = document.querySelector('.learn-card')
      const t = card.querySelector('.learn-card__title')
      const jp = /[\\u3040-\\u30FF\\u4E00-\\u9FFF\\uFF00-\\uFFEF]/
      const right = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight) + 1
      return {
        lang: t.getAttribute('lang'),
        koWithJa: [...t.querySelectorAll('[lang="ko"]')].filter((s) => jp.test(s.textContent)).map((s) => s.textContent),
        jaKeepAll: getComputedStyle(t).wordBreak === 'keep-all',
        over: [...card.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > card.getBoundingClientRect().right + 1).length,
        titleOver: [...t.querySelectorAll('*'), t].some((el) => el.getBoundingClientRect().right > right) || t.scrollWidth > t.clientWidth + 1,
      }
    })()`)
    check(`${P} ${g.id}：題の日本語に「語の途中で折らない」が効かない（韓国語の部分だけ lang="ko"）`, head.lang === null && head.koWithJa.length === 0 && !head.jaKeepAll, JSON.stringify(head))
    check(`${P} ${g.id}：題とカードの中身が、カードの右からはみ出さない`, !head.titleOver && head.over === 0, JSON.stringify(head))
    await checkImageFigures(P, g.id, want, '.learn-card')
    await checkReadings(P, W, g.id, '.learn-card')
    await layoutCheck(`${P} ${g.id}`)
    await shotFigures('.learn-card', `figures-${g.id}-${W}`)
  }

  // 基礎ドリルの図（ドリルを開いたときの説明に出る）
  for (const d of drillTargets) {
    await freshStart({ save: saveAtHome({ progress: { currentLocationId: 'home' } }) })
    await click('つづきから')
    await waitFor(`[...document.querySelectorAll('main button')].some((b) => b.textContent.includes('勉強する'))`)
    await click('勉強する（復習・練習・ハングル）')
    await sleep(300)
    await click('ドリル・テスト')
    await sleep(300)
    await click(d.titleJa, { exact: false, within: '.lesson-list' })
    const shown = await waitFor(`document.querySelectorAll('main .figure').length > 0 && [...document.querySelectorAll('main .figure__img')].every((i) => i.complete)`)
    check(`${P} ${d.id}（${d.titleJa}）：ドリルを開くと図が${d.figures.length}個出る`, shown && (await evaluate(`document.querySelectorAll('main .figure').length`)) === d.figures.length)
    await checkImageFigures(P, d.id, d.figures, 'main')
    await checkReadings(P, W, d.id, 'main')
    await layoutCheck(`${P} ${d.id}`)
    await shotFigures('main', `figures-${d.id}-${W}`)
  }
  writeFileSync(join(outDir, `readings-${W}.json`), JSON.stringify(readingRecords[W] ?? {}, null, 1))
}

await b.finish()
