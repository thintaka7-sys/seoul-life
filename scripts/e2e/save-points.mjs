// Antigravity の検証（Phase 5 区切り8。docs/archive/QA_PHASE5.md、Phase 6 区切り6。docs/archive/QA_PHASE6.md、Phase 8。docs/archive/QA_PHASE8.md、Phase 9。docs/archive/QA_PHASE9.md）で使う、始める場所のセーブデータの決まり。
// Phase 9 の検証は qa/phase9-saves/（セーブデータ v9・設定 v9。Phase 6・8 の場所も、今の中身で書き出し直す。Phase 9 区切り5 の Q4 の A）。
// qa/phase5-saves/・qa/phase6-saves/・qa/phase8-saves/ は、それぞれの検証の記録として残す（作り直さない）。
// playthrough.mjs --from 1 --save-points <フォルダ> が、第1章から遊び通す途中でこの場所に来るたびに、
// ゲームの「ファイルに書き出す」と同じ形（format: seoul-life-export）でセーブデータを書き出す。
// 本当に遊んで着いた状態なので、覚えた単語・コイン・家具・読んだ絵本の記録がそろう。ゲームの動きは変えない（裏口は作らない）。
// qa-saves.mjs は、このファイルを設定の画面の「ファイルから読み込む」で読み込み、各項目の始まりの画面まで行けることを確かめる。

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const events = readdirSync(new URL('../../src/data/events/', import.meta.url))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(new URL(`../../src/data/events/${f}`, import.meta.url), 'utf8')))
const ev = (id) => {
  const e = events.find((x) => x.id === id)
  if (e === undefined) throw new Error(`save-points：イベント ${id} が教材にありません`)
  return e
}
/** イベントの中で、条件に合う最初の段階の番号 */
const stepOf = (id, pred) => {
  const i = ev(id).steps.findIndex(pred)
  if (i < 0) throw new Error(`save-points：${id} に目当ての段階がありません`)
  return i
}
/** 章の最初のイベント */
const firstOf = (chapter) => events.find((e) => e.chapter === chapter).id

/**
 * 書き出す場所。
 * - before：そのイベントを始める前（前提を満たし、まだ始めていない。施設は前のイベントを終えた所）
 * - at：そのイベントの途中（その段階の手前。読み込んで「つづきから」→ 施設の画面の「…（つづきから）」で、その段階から始まる）
 * - end：すべてのイベントを終えたあと
 * - extra：end のデータに、レベル・コインだけを足したもの（家具を買える確かめ用。ゲームの中には裏口を作らず、ファイルを作る側で足す）
 */
export const SAVE_POINTS = [
  // Phase 6：単語の小テスト（初めの設定でオン）を、第1章の最初の「覚えよう」から確かめる
  { file: 'ch01-first-learn', at: { event: 'event_004', step: stepOf('event_004', (s) => s.type === 'learn' && (s.vocabulary ?? []).length > 0) }, ja: '第1章 event_004 の、最初の「覚えよう」（単語カードと小テスト）の手前' },
  ...[4, 5, 6, 7, 8, 9, 10].map((c) => ({ file: `ch${String(c).padStart(2, '0')}-start`, before: firstOf(c), ja: `第${c}章の始まりの手前（第${c - 1}章までを終えた所）` })),
  { file: 'ch05-tameguchi', at: { event: 'event_019', step: stepOf('event_019', (s) => s.type === 'conversation' && s.id === 'park_003') }, ja: '第5章 event_019 の、ハナとのタメ口の会話（park_003）の手前' },
  { file: 'ch06-book', at: { event: 'event_022', step: stepOf('event_022', (s) => s.type === 'book') }, ja: '第6章 event_022 の、絵本（book_001）を読む段階の手前' },
  { file: 'ch08-clock', at: { event: 'event_030', step: stepOf('event_030', (s) => s.type === 'learn' && (s.grammar ?? []).includes('grammar_016')) }, ja: '第8章 event_030 の、時計の図がある文法カード（grammar_016）の手前' },
  { file: 'ch09-pharmacy', before: 'event_035', ja: '第9章 event_035（薬局で薬剤師と話す）の前' },
  // 訪問はファイルの順に遊ぶ（--order forward）：event_038（カフェ）・039（コンビニ）を終え、残りは 040（自宅）・041（市場）
  { file: 'ch10-visits-2', before: 'event_040', ja: '第10章の訪問を2つ（カフェ・コンビニ）終えた所。残りは自宅・市場（HUD は「残り2」）' },
  { file: 'ch10-before-pocha', before: 'event_042', ja: '第10章の訪問を4つとも終え、お祝い（event_042。ポジャンマチャ）の前' },
  // Phase 8：第11〜15章の始まりと、(B) の項目の始まり（docs/archive/QA_PHASE8.md 4章）
  ...[11, 12, 13, 14, 15].map((c) => ({ file: `ch${c}-start`, before: firstOf(c), ja: `第${c}章の始まりの手前（第${c - 1}章までを終えた所）` })),
  { file: 'ch11-clothes-shop', before: 'event_046', ja: '第11章 event_046（服屋に入る）の前。駅' },
  { file: 'ch11-clothes-order', at: { event: 'event_047', step: stepOf('event_047', (s) => s.type === 'order' && s.id === 'order_004') }, ja: '第11章 event_047 の、服の買い物（order_004）の手前' },
  { file: 'ch12-big-cafe', before: 'event_051', ja: '第12章 event_051（大きなカフェで注文する）の前。大きなカフェが開いた所' },
  { file: 'ch13-hospital-lobby', before: 'event_056', ja: '第13章 event_056（病院へ行く。受付と話す）の前' },
  { file: 'ch13-hospital', before: 'event_057', ja: '第13章 event_057（診察を受ける）の前。病院が開いた所' },
  { file: 'ch14-snow-park', before: 'event_062', ja: '第14章 event_062（公園でハナと会う。雪の公園）の前' },
  { file: 'ch15-seoul-station', before: 'event_069', ja: '第15章 event_069（ソウル駅で切符を買う）の前' },
  { file: 'ch15-ktx', before: 'event_072', ja: '第15章 event_072（KTX に乗る）の前' },
  // Phase 9：第16〜20章の始まりと、(B) の項目の始まり（docs/archive/QA_PHASE9.md 4章）
  ...[16, 17, 18, 19, 20].map((c) => ({ file: `ch${c}-start`, before: firstOf(c), ja: `第${c}章の始まりの手前（第${c - 1}章までを終えた所）` })),
  { file: 'ch16-busan-visits', before: 'event_076', ja: '第16章 event_075（お正月の朝）を終え、魚市場・海辺を好きな順に回る前（釜山のマップ）' },
  { file: 'ch17-cinema', before: 'event_080', ja: '第17章 event_080（映画館でチケットとおやつを買う）の前。映画館が開いた所' },
  { file: 'ch17-cinema-order', at: { event: 'event_080', step: stepOf('event_080', (s) => s.type === 'order' && s.id === 'order_006') }, ja: '第17章 event_080 の、映画館の売店の注文（order_006）の手前' },
  { file: 'ch18-store-order', at: { event: 'event_086', step: stepOf('event_086', (s) => s.type === 'order' && s.id === 'order_007') }, ja: '第18章 event_086 の、コンビニの引っ越し祝いの買い物（order_007）の手前' },
  { file: 'ch18-party', before: 'event_088', ja: '第18章 event_088（友だちを迎えて引っ越し祝い）の前' },
  { file: 'ch19-book', at: { event: 'event_091', step: stepOf('event_091', (s) => s.type === 'book' && s.id === 'book_002') }, ja: '第19章 event_091 の、2冊目の絵本（book_002「흥부와 놀부」）を読む段階の手前' },
  { file: 'ch19-cafe-teacher', before: 'event_092', ja: '第19章 event_092（カフェで先生と話す）の前。カフェに先生が立つ' },
  // 訪問はファイルの順に遊ぶ（--order forward）：event_095（カフェ）を終え、残りは 096（家の前）・097（市場）
  { file: 'ch20-visits-1', before: 'event_096', ja: '第20章の花見の誘いを1つ（カフェ）終えた所。残りは家の前・市場（HUD は「残り2」）' },
  { file: 'ch20-market-order', at: { event: 'event_097', step: stepOf('event_097', (s) => s.type === 'order' && s.id === 'order_008') }, ja: '第20章 event_097 の、市場の花見の買い物（order_008。イベントの中だけ）の手前' },
  { file: 'ch20-cherry-park', before: 'event_098', ja: '第20章の誘いを3つとも終え、桜の公園の花見（event_098）の前' },
  { file: 'ch20-last', before: 'event_099', ja: '第20章 event_099（先生と半年をふり返る。第2部の最後のイベント）の前' },
  { file: 'all-clear', end: true, ja: 'すべてのイベント（第1〜20章）を終えた所' },
  // Phase 6：ノートの「もう一度書く」リストに単語がある所。all-clear から、ノートを1回（覚えた単語ぜんぶ・5問）本当に書き、
  // 1問目に △、2問目に × を付けた（リストに2語。書いた回数1・経験値とスタンプも、書いたとおりに付く）
  { file: 'note-retry', noteRetry: true, ja: 'all-clear から、ノートを1回書き、△ と × を1つずつ付けた所（「もう一度書く」リストに2語）' },
]

/**
 * Phase 9：第16〜20章の家具10点（furniture_046〜055）をすべて持っている所。all-clear から、カタログの5点（buy）を
 * ゲームのカタログで本当に買って書き出す（もらう5点は、遊び通す途中でもらっている）。レベル・コインが足りなければ、
 * ファイルを作る側でレベル（経験値）とコインだけを足してから買う（足したことは手順書（Phase 9 は docs/archive/QA_PHASE9.md）の一覧に書く）。
 * Phase 8 の検証（docs/archive/QA_PHASE8.md）では、第11〜15章の家具11点（furniture_035〜045）だった
 */
export const FURNITURE_ALL = {
  file: 'furniture-all',
  buy: ['furniture_047', 'furniture_048', 'furniture_049', 'furniture_053', 'furniture_055'],
  all: ['furniture_046', 'furniture_047', 'furniture_048', 'furniture_049', 'furniture_050', 'furniture_051', 'furniture_052', 'furniture_053', 'furniture_054', 'furniture_055'],
  ja: 'all-clear から、第16〜20章のカタログの家具5点をゲームのカタログで買った所（第16〜20章の家具10点をすべて持っている）',
}

/** all-clear のレベル・コインで家具を買えないときに作る、家具の確かめ用のデータ（レベル・コインを足したもの） */
export const FURNITURE_EXTRA = { file: 'all-clear-furniture-plus-level-coins', ja: 'all-clear に、レベル（経験値）とコインだけを足したもの（家具の確かめ用）' }

/** ゲームの初めの設定（src/storage/settings.ts の defaultSettings()）から、端末ごとの値（slowSpeech・quietAfterVoiceInput・lastExportAt）を除いたもの */
export const PORTABLE_DEFAULT_SETTINGS = {
  version: 9,
  furigana: 'recommended',
  translation: 'always',
  speechRate: 'normal',
  textSpeed: 'normal',
  soundEffects: true,
  effects: 'normal',
  voiceInput: true,
  voiceInputNoticeSeen: false,
  bgm: true,
  bgmVolume: 60,
  sfxVolume: 80,
  wordQuiz: true,
  noteHint: true,
}

/** セーブデータを、書き出しファイルの形で書く（ゲームの serializeExport と同じ：2文字の字下げ・最後に改行） */
export function writeExport(dir, file, save) {
  const body = { format: 'seoul-life-export', exportVersion: 1, exportedAt: new Date().toISOString(), save, settings: PORTABLE_DEFAULT_SETTINGS }
  const path = join(dir, `${file}.json`)
  writeFileSync(path, `${JSON.stringify(body, null, 2)}\n`)
  return path
}
