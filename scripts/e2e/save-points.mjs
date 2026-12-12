// Antigravity の検証（Phase 5 区切り8。QA_PHASE5.md）で使う、始める場所のセーブデータ（qa/phase5-saves/）の決まり。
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
  ...[4, 5, 6, 7, 8, 9, 10].map((c) => ({ file: `ch${String(c).padStart(2, '0')}-start`, before: firstOf(c), ja: `第${c}章の始まりの手前（第${c - 1}章までを終えた所）` })),
  { file: 'ch05-tameguchi', at: { event: 'event_019', step: stepOf('event_019', (s) => s.type === 'conversation' && s.id === 'park_003') }, ja: '第5章 event_019 の、ハナとのタメ口の会話（park_003）の手前' },
  { file: 'ch06-book', at: { event: 'event_022', step: stepOf('event_022', (s) => s.type === 'book') }, ja: '第6章 event_022 の、絵本（book_001）を読む段階の手前' },
  { file: 'ch08-clock', at: { event: 'event_030', step: stepOf('event_030', (s) => s.type === 'learn' && (s.grammar ?? []).includes('grammar_016')) }, ja: '第8章 event_030 の、時計の図がある文法カード（grammar_016）の手前' },
  { file: 'ch09-pharmacy', before: 'event_035', ja: '第9章 event_035（薬局で薬剤師と話す）の前' },
  // 訪問はファイルの順に遊ぶ（--order forward）：event_038（カフェ）・039（コンビニ）を終え、残りは 040（自宅）・041（市場）
  { file: 'ch10-visits-2', before: 'event_040', ja: '第10章の訪問を2つ（カフェ・コンビニ）終えた所。残りは自宅・市場（HUD は「残り2」）' },
  { file: 'ch10-before-pocha', before: 'event_042', ja: '第10章の訪問を4つとも終え、お祝い（event_042。ポジャンマチャ）の前' },
  { file: 'all-clear', end: true, ja: 'すべてのイベント（第1〜10章）を終えた所' },
]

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
