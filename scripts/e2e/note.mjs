// ノートの書き取り（GAME_SPEC 4-12。Phase 6 区切り2）を、画面を操作して確かめる（幅 320・375・1280）。
// - 学習の画面の入口、先生の説明（初めてのときだけ。「先生の説明をもう一度読む」で読み直せる）
// - 範囲を選ぶ：覚えた単語ぜんぶ・第◯章の単語（覚えた単語がない章は押せない）・もう一度書く（リストに単語があるときだけ）
// - 問題：「▶ 聞く」で読み上げる・日本語のヒント（出す／出さない。範囲の画面と設定の画面の両方で切り替え）・答えを見る・○△×
// - 終わり：○△× の数と文（△× があるとき・ないとき）。△× の単語は次の回に先に出て、○ で外れる
// - 記録：書いた回数・経験値（1日3回まで）・スタンプ・実績。今日の復習・図鑑には入れない。途中で読み直したら何も残さない
// - 読み上げが使えない端末：日本語の意味をいつも出し、それを見て書く形にする
// 読み上げは偽の音声（localStorage の e2e:fakeSpeech。playthrough.mjs と同じ）で確かめる。
// 使い方: node scripts/e2e/note.mjs <URL>

import { readFileSync, readdirSync } from 'node:fs'
import { FAST_SETTINGS, openBrowser, saveAtHome, sleep } from './browser.mjs'

const b = await openBrowser('note')
const { send, evaluate, load, reload, click, heading, mainText, saved, stepHeading, viewport, shot, check, layoutCheck, continueToHome } = b

const dataDir = new URL('../../src/data/', import.meta.url)
const readDir = (d) => readdirSync(new URL(`${d}/`, dataDir)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(new URL(`${d}/${f}`, dataDir), 'utf8')))
const events = readDir('events')
const vocab = new Map(readDir('vocabulary').map((v) => [v.id, v]))
const balance = JSON.parse(readFileSync(new URL('game/balance.json', dataDir), 'utf8'))
const learnWords = (chapter) => [...new Set(events.filter((e) => e.chapter === chapter).flatMap((e) => e.steps.flatMap((s) => (s.type === 'learn' ? s.vocabulary : []))))]
const NOTE_TEXT = readFileSync(new URL('../../src/pages/study/noteText.ts', import.meta.url), 'utf8')
const INTRO = [...NOTE_TEXT.matchAll(/^ {2}'([^']+)',$/gm)].map((m) => m[1])

// 第1章の単語はぜんぶ、第2章は2語だけ覚えたところ（第3章から先は0語）
const ch1 = learnWords(1)
const ch2 = learnWords(2).slice(0, 2)
const T = '2026-12-01T10:00:00.000Z'
const words = Object.fromEntries([...ch1.map((id) => [id, { learnedAt: T, chapter: 1 }]), ...ch2.map((id) => [id, { learnedAt: T, chapter: 2 }])])
const SAVE = saveAtHome({ progress: { completedEvents: events.filter((e) => e.chapter === 1).map((e) => e.id) }, learning: { words }, stats: { xp: 500, levelShown: 0 } })
const LEARNED = ch1.length + ch2.length

// 偽の読み上げ（韓国語の声がある端末のふり）。localStorage の e2e:fakeSpeech が '1' のときだけ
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
// 韓国語の声がない端末のふり（e2e:noSpeech が '1' のとき）。この PC の Edge には、通信で使う韓国語の声があるため
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    if (localStorage.getItem('e2e:noSpeech') !== '1') return
    const real = window.speechSynthesis
    const synth = { speaking: false, pending: false, paused: false, getVoices: () => real.getVoices().filter((v) => !v.lang.toLowerCase().startsWith('ko')), speak() {}, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
  })()`,
})

/** localStorage を入れ直して読み込み直す（偽の読み上げのオン・オフも） */
async function start({ speech = true, save = SAVE, settings = FAST_SETTINGS } = {}) {
  await load()
  const items = [
    ['seoul-life:settings', JSON.stringify(settings)],
    ['seoul-life:save', JSON.stringify(save)],
    speech ? ['e2e:fakeSpeech', '1'] : ['e2e:noSpeech', '1'],
  ]
  await evaluate(`localStorage.clear(); ${items.map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('; ')}`)
  await reload()
  await continueToHome()
  // 読み上げの確かめ（韓国語の声がなければ2秒待って「使えない」にする）が終わるまで待つ
  await sleep(speech ? 300 : 2300)
}

const waitFor = async (cond, ms = 3000) => {
  for (let t = 0; t < ms; t += 100) {
    if (await evaluate(cond)) return true
    await sleep(100)
  }
  return false
}
const buttons = () => evaluate(`[...document.querySelectorAll('main button')].map((b) => ({ t: b.textContent.replace(/▼/g, '').trim(), d: b.disabled }))`)
const text = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText.split('\\n').map((l) => l.trim()).filter((l) => l !== '').join('\\n') ?? null`)
const lines = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 0; const r = document.createRange(); r.selectNodeContents(el); const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); return tops.size })()`)
const settingsOf = () => evaluate(`JSON.parse(localStorage.getItem('seoul-life:settings'))`)
const today = () => evaluate(`(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') })()`)

async function openNote() {
  await click('勉強する（復習・練習・ハングル）')
  await sleep(200)
  await click('ノートに書く')
  await sleep(300)
}

/** 問題を1つ書く：聞く（読み上げがあれば）→ 答えを見る → 印。出た単語（韓国語）を返す */
async function writeOne(mark, { W, P, first = false, hint = true, speech = true }) {
  const q = { heading: await stepHeading(), lead: await text('.note-paper__lead'), meaning: await text('.note-paper__meaning'), listen: (await buttons()).some((x) => x.t === '▶ 聞く') }
  let spoken = null
  if (speech) {
    await click('▶ 聞く')
    await sleep(150)
    spoken = await evaluate(`window.__spokenLog?.at(-1) ?? null`)
  }
  if (first) await shot(`note-${W}-${P}-question`)
  await click('答えを見る')
  await sleep(150)
  const answer = { korean: await text('.note-answer__korean'), reading: await text('.note-answer__reading'), meaning: await text('.note-paper__meaning'), marks: (await buttons()).filter((x) => /^[○△×] /.test(x.t)).map((x) => x.t) }
  if (first) {
    await shot(`note-${W}-${P}-answer`)
    await layoutCheck(`${W} ノートの答え（${P}）`)
    check(`${W} 答えを見る：大きなハングル・カタカナの読み・日本語の意味と、○ 書けた・△ 少し違った・× 書けなかった`, answer.korean !== null && answer.reading !== null && answer.meaning !== null && answer.marks.join() === '○ 書けた,△ 少し違った,× 書けなかった', JSON.stringify(answer))
    const size = await evaluate(`parseFloat(getComputedStyle(document.querySelector('.note-answer__korean')).fontSize)`)
    check(`${W} 答えのハングルは大きく出す（40px 以上）`, size >= 40, String(size))
    if (speech) check(`${W} 「▶ 聞く」で問題の言葉を読み上げ、答えと同じ`, spoken === answer.korean, `${spoken} / ${answer.korean}`)
    check(
      `${W} 問題（${P}）：一言・聞くボタン・日本語のヒントの出し方`,
      q.lead === (speech ? '聞こえた言葉を、ノートに書きましょう。' : '日本語の意味を見て、ノートに書きましょう。') && q.listen === speech && (q.meaning !== null) === (hint || !speech),
      JSON.stringify(q),
    )
  }
  await click(mark)
  await sleep(150)
  return { heading: q.heading, korean: answer.korean }
}

const MARK = { good: '○ 書けた', close: '△ 少し違った', miss: '× 書けなかった' }
const idOf = (korean) => [...vocab.values()].find((v) => v.korean === korean && words[v.id] !== undefined)?.id

for (const [W, h, m] of [
  [320, 700, true],
  [375, 760, true],
  [1280, 800, false],
]) {
  await viewport(W, h, m)
  await start()

  // --- 入口 ---
  await click('勉強する（復習・練習・ハングル）')
  await sleep(200)
  const entry = await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.trim() === 'ノートに書く'); return b ? { next: b.nextElementSibling?.textContent.trim(), disabled: b.disabled } : null })()`)
  check(`${W} 学習の画面に「ノートに書く」と説明`, entry?.disabled === false && entry.next === `聞こえた言葉を、紙のノートに書く練習です（${balance.noteQuestions}問）`, JSON.stringify(entry))
  await click('ノートに書く')
  await sleep(300)

  // --- 先生の説明（初めてのとき） ---
  const bubbles = await evaluate(`[...document.querySelectorAll('.teacher-says__bubble')].map((p) => p.textContent.trim())`)
  check(`${W} 初めて開くと先生の説明（ビデオ通話の枠・3つの吹き出し）`, (await heading()) === 'ノートに書く' && (await evaluate(`!!document.querySelector('.teacher-says .call-frame')`)) && JSON.stringify(bubbles) === JSON.stringify(INTRO) && bubbles[1]?.includes('『脳と』'), JSON.stringify(bubbles))
  await shot(`note-${W}-intro`)
  await layoutCheck(`${W} 先生の説明`)
  await click('はじめる')
  await sleep(200)
  check(`${W} 「はじめる」で説明を見たことを記録`, (await saved())?.note.introSeen === true)

  // --- 範囲を選ぶ ---
  const range = await buttons()
  const btn = (t) => range.find((x) => x.t === t)
  check(`${W} 範囲：見出し「どの言葉を書きますか？」、リストが空なので「もう一度書く」は出さない`, (await stepHeading()) === 'どの言葉を書きますか？' && !range.some((x) => x.t.startsWith('もう一度書く')), JSON.stringify(range.map((x) => x.t)))
  check(
    `${W} 範囲：覚えた単語ぜんぶ（${LEARNED}語）・第1章（${ch1.length}語）・第2章（2語）は押せ、第3章（0語）は押せない`,
    btn(`覚えた単語ぜんぶ（${LEARNED}語）`)?.d === false && btn(`第1章の単語（${ch1.length}語）`)?.d === false && btn('第2章の単語（2語）')?.d === false && btn('第3章の単語（0語）')?.d === true,
    JSON.stringify(range),
  )
  check(`${W} 範囲：日本語のヒントは「出す」から`, await evaluate(`document.querySelector('input[name=noteHint]:checked')?.parentElement.textContent.trim() === '出す'`))
  await shot(`note-${W}-range`)
  await layoutCheck(`${W} 範囲を選ぶ`)
  await click('先生の説明をもう一度読む')
  await sleep(200)
  check(`${W} 「先生の説明をもう一度読む」で説明に戻る`, (await evaluate(`document.querySelectorAll('.teacher-says__bubble').length`)) === 3)
  await click('はじめる')
  await sleep(200)

  // --- 1回目（第1章・ヒントあり）：×・△・○・○・○ ---
  const before = await saved()
  await click(`第1章の単語（${ch1.length}語）`)
  await sleep(300)
  const first = []
  const plan = ['miss', 'close', 'good', 'good', 'good']
  for (let i = 0; i < plan.length; i++) {
    const r = await writeOne(MARK[plan[i]], { W, P: 'hint', first: i === 0 })
    if (i === 0) check(`${W} 問題の見出し「ノート（1 / ${balance.noteQuestions}）」（1行）`, r.heading === `ノート（1 / ${balance.noteQuestions}）`, r.heading)
    first.push(r.korean)
  }
  const missedIds = [idOf(first[0]), idOf(first[1])]
  check(`${W} 1回目：第1章の覚えた単語から、違う単語を5つ`, new Set(first).size === 5 && first.every((k) => ch1.includes(idOf(k))), JSON.stringify(first))
  check(`${W} 終わり（△×あり）：おつかれさまでした。・○ 3・△ 1・× 1・△ と × の言葉は、次の回にまた出ます。`, (await text('.note-result')) === `おつかれさまでした。\n○ 3・△ 1・× 1\n△ と × の言葉は、次の回にまた出ます。\nもう1回書く\n学習の画面にもどる`, await text('.note-result'))
  check(`${W} 終わり：○△× の数は1行`, (await lines('.note-result__counts')) === 1)
  check(`${W} 終わり：ごほうびの知らせ（経験値・実績・スタンプ）を出す`, /経験値/.test(await evaluate(`document.querySelector('.toast')?.textContent ?? ''`)))
  await waitFor(`!document.querySelector('.toast')`, 8000)
  await shot(`note-${W}-result-miss`)
  await layoutCheck(`${W} 終わり（△×あり）`)
  const after1 = await saved()
  const day = await today()
  check(
    `${W} 記録：書いた回数1・△×の単語をリストに（入った順）・経験値 +${balance.xp.note}・今日のスタンプ・実績「はじめてのノート」`,
    after1.note.sessions === 1 && JSON.stringify(after1.note.retry) === JSON.stringify(missedIds) && after1.stats.xp - before.stats.xp === balance.xp.note && after1.daily.stamps.includes(day) && after1.achievements.achievement_023 !== undefined,
    JSON.stringify({ note: after1.note, xp: [before.stats.xp, after1.stats.xp], stamps: after1.daily.stamps }),
  )
  check(`${W} 記録：今日の復習・図鑑には入れない`, JSON.stringify(after1.learning.review) === JSON.stringify(before.learning.review) && JSON.stringify(after1.learning.words) === JSON.stringify(before.learning.words))

  // --- 2回目（もう1回書く・同じ範囲）：リストの単語が先に出る。1つ目の単語は △、ほかは ○ ---
  await click('もう1回書く')
  await sleep(300)
  const second = []
  for (let i = 0; i < 5; i++) {
    const heading2 = await stepHeading()
    const korean = await evaluate(`(async () => { document.querySelector('.listen-buttons button')?.click(); await new Promise((r) => setTimeout(r, 120)); return window.__spokenLog.at(-1) })()`)
    second.push(korean)
    const keep = idOf(korean) === missedIds[0]
    if (i === 0) check(`${W} もう1回書く：同じ範囲で、また ノート（1 / 5）から`, heading2 === 'ノート（1 / 5）', heading2)
    await writeOne(keep ? MARK.close : MARK.good, { W, P: 'again' })
  }
  check(`${W} 2回目：前の回の △× の単語が出る`, missedIds.every((id) => second.some((k) => idOf(k) === id)), JSON.stringify({ second, missedIds }))
  const after2 = await saved()
  check(`${W} ○ を付けた単語はリストから外れ、△ はリストに残る`, JSON.stringify(after2.note.retry) === JSON.stringify([missedIds[0]]) && after2.note.sessions === 2, JSON.stringify(after2.note))

  // --- 3回目（もう一度書く・ヒントなし）：○ で終わり（△×なし） ---
  await click('学習の画面にもどる')
  await sleep(200)
  check(`${W} 「学習の画面にもどる」で学習の画面`, (await heading()) === '勉強する')
  await click('ノートに書く')
  await sleep(300)
  check(`${W} 2回目からは先生の説明を出さず、範囲を選ぶ画面から`, (await stepHeading()) === 'どの言葉を書きますか？' && (await evaluate(`document.querySelectorAll('.teacher-says__bubble').length`)) === 0)
  check(`${W} リストに単語があると「もう一度書く（1語）」を出す`, (await buttons()).some((x) => x.t === 'もう一度書く（1語）' && !x.d))
  await evaluate(`[...document.querySelectorAll('input[name=noteHint]')].find((i) => i.parentElement.textContent.trim() === '出さない').click()`)
  await sleep(150)
  check(`${W} 範囲の画面でヒントを「出さない」にすると、設定（v9 の noteHint）に保存する`, (await settingsOf()).version === 9 && (await settingsOf()).noteHint === false)
  await shot(`note-${W}-range-retry`)
  await click('もう一度書く（1語）')
  await sleep(300)
  const third = await writeOne(MARK.good, { W, P: 'nohint', first: true, hint: false })
  check(`${W} もう一度書く：リストの単語だけ（ノート（1 / 1））`, third.heading === 'ノート（1 / 1）' && idOf(third.korean) === missedIds[0], JSON.stringify(third))
  check(`${W} 終わり（△×なし）：全部書けました！ すばらしいです。`, (await text('.note-result')) === `おつかれさまでした。\n○ 1・△ 0・× 0\n全部書けました！ すばらしいです。\nもう1回書く\n学習の画面にもどる`, await text('.note-result'))
  await waitFor(`!document.querySelector('.toast')`, 8000)
  await shot(`note-${W}-result-good`)
  await layoutCheck(`${W} 終わり（△×なし）`)
  const after3 = await saved()
  check(`${W} リストが空になり、経験値は3回目まで付く（1日${balance.noteXpPerDay}回まで）`, after3.note.retry.length === 0 && after3.note.sessions === 3 && after3.stats.xp - before.stats.xp === 3 * balance.xp.note, JSON.stringify({ note: after3.note, xp: after3.stats.xp - before.stats.xp }))
  await click('もう1回書く')
  await sleep(300)
  check(`${W} リストが空になったあとの「もう1回書く」は、範囲を選ぶ画面に戻る`, (await stepHeading()) === 'どの言葉を書きますか？' && !(await buttons()).some((x) => x.t.startsWith('もう一度書く')))

  // --- 設定の画面のヒント ---
  await click('戻る')
  await sleep(200)
  await click('戻る')
  await sleep(200)
  await click('設定')
  await sleep(300)
  const hintSetting = await evaluate(`(() => { const r = document.querySelector('input[name=noteHint]:checked'); const fs = r?.closest('fieldset'); return r ? { checked: r.parentElement.textContent.trim(), legend: fs.querySelector('legend').textContent.trim(), help: fs.querySelector('.muted')?.textContent.trim() } : null })()`)
  check(
    `${W} 設定の画面に「日本語のヒント（ノートに書く）：出す／出さない」と説明。範囲の画面で変えた値（出さない）`,
    hintSetting?.checked === '出さない' && hintSetting.legend === '日本語のヒント（ノートに書く）' && hintSetting.help === 'ノートに書く練習で、問題に日本語の意味を出します。読み上げが使えない端末では、いつも出します。',
    JSON.stringify(hintSetting),
  )
  await evaluate(`document.querySelector('input[name=noteHint]').closest('fieldset').scrollIntoView({ block: 'center' })`)
  await sleep(150)
  await b.view(`note-${W}-settings-hint`)
  await evaluate(`[...document.querySelectorAll('input[name=noteHint]')].find((i) => i.parentElement.textContent.trim() === '出す').click()`)
  await sleep(150)
  check(`${W} 設定の画面で「出す」に戻すと保存する`, (await settingsOf()).noteHint === true)

  if (W !== 375) continue

  // --- 4回目：経験値は1日3回まで（回数・実績は数える） ---
  await click('戻る')
  await sleep(200)
  await openNote()
  await click(`第2章の単語（2語）`)
  await sleep(300)
  check(`${W} 範囲が5語より少ないときは、その数だけ（ノート（1 / 2））`, (await stepHeading()) === 'ノート（1 / 2）', await stepHeading())
  for (let i = 0; i < 2; i++) await writeOne(MARK.good, { W, P: 'ch2' })
  const after4 = await saved()
  check(`${W} 4回目：書いた回数は数え、経験値は付けない（1日${balance.noteXpPerDay}回まで）`, after4.note.sessions === 4 && after4.stats.xp === after3.stats.xp && after4.note.xpDay.count === balance.noteXpPerDay, JSON.stringify({ note: after4.note, xp: [after3.stats.xp, after4.stats.xp] }))

  // --- 途中で読み直すと、何も残さない ---
  await click('もう1回書く')
  await sleep(300)
  await writeOne(MARK.miss, { W, P: 'reload' })
  check(`${W} 途中（2問目）で新しい版に切り替えない（やりかけの画面）`, (await stepHeading()) === 'ノート（2 / 2）')
  await reload()
  await continueToHome()
  const afterReload = await saved()
  check(`${W} 途中で読み直すと、その回は記録しない`, afterReload.note.sessions === 4 && afterReload.note.retry.length === 0, JSON.stringify(afterReload.note))

  // --- 読み上げが使えない端末：日本語の意味を見て書く ---
  await start({ speech: false, settings: { ...FAST_SETTINGS, noteHint: false }, save: { ...SAVE, note: { ...SAVE.note, introSeen: true } } })
  await click('勉強する（復習・練習・ハングル）')
  await sleep(200)
  const entry2 = await evaluate(`(() => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.trim() === 'ノートに書く'); return b?.nextElementSibling?.textContent.trim() })()`)
  check(`${W} 読み上げなし：入口の説明「日本語の意味を見て、紙のノートに書く練習です（5問）」`, entry2 === `日本語の意味を見て、紙のノートに書く練習です（${balance.noteQuestions}問）`, entry2)
  await click('ノートに書く')
  await sleep(300)
  check(`${W} 読み上げなし：範囲の画面に「日本語の意味をいつも出します」`, (await mainText()).includes('この端末では読み上げが使えないので、日本語の意味をいつも出します。'))
  await click(`覚えた単語ぜんぶ（${LEARNED}語）`)
  await sleep(300)
  // writeOne の中で、一言（日本語の意味を見て…）・聞くボタンなし・日本語の意味あり（ヒントは「出さない」でも）を確かめる
  await writeOne(MARK.good, { W, P: 'nospeech', first: true, hint: false, speech: false })
}

b.finish()
