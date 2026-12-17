// 記録から docs/ai-eval/results.md を作る（ファイルは読まない。中身だけ）。
// 表は docs/AI_CONVERSATION.md「評価方法」の評価項目1〜5。20文と台本は分けて数える。

import type { EvalCase, Scenario, TestCases } from './cases.ts'
import type { EvalModel } from './models.ts'
import { parseReply, sentenceCount, type AiReply } from './reply.ts'
import { lastSuccess, retryStats, usageByDate, usageByJstHour, type RunRecord } from './records.ts'
import { applyOverride, isRealCorrection, scoreCorrect, scoreError, type CorrectVerdict, type ErrorVerdict, type ScoreOverride } from './score.ts'
import type { KnownWords } from './unknownWords.ts'

/** AI Studio の「Rate Limits」の画面で見た数字（開発者が見て、docs/ai-eval/limits.json に書く） */
export type LimitsNote = Record<string, { rpm?: number | string; rpd?: number | string; tpm?: number | string; checkedAt?: string; noteJa?: string }>

export interface ReportInput {
  testCases: TestCases
  /** run：同じモデルを2回目以降に流した記録（runs/<モデル>.run2.jsonl）。1回目は省く */
  models: Array<{ model: EvalModel; records: RunRecord[]; run?: number }>
  known: (chapter: number) => KnownWords
  limits?: LimitsNote
  /** 読んだ所見（キーは「モデル|送り先」。評価を途中で止めたモデルは「モデル|_status」に理由を書く。例「gemini-3.8-flash|eval_s01#1」、台本全体は「モデル|eval_s01」。2回目は「モデル@2|送り先」） */
  notes: Record<string, string>
  /** 採点の手直し（docs/ai-eval/scoring-overrides.json） */
  overrides?: readonly ScoreOverride[]
  temperature: number
  partnerName: (partnerId: string) => string
}

export interface ItemResult {
  key: string
  record?: RunRecord
  reply?: AiReply
  /** 本文をそのまま JSON として読めたか（評価項目3） */
  strict: boolean
  parseError?: string
  verdict?: CorrectVerdict | ErrorVerdict
  sentences?: number
  unknown: string[]
}

function analyze(input: string, kind: 'correct' | 'error', expected: readonly string[] | undefined, focus: string | undefined, rec: RunRecord | undefined, withGoal: boolean, known: KnownWords, overrides: readonly ScoreOverride[]): ItemResult {
  if (rec?.raw === undefined) return { key: '', strict: false, unknown: [] }
  const parsed = parseReply(rec.raw, withGoal)
  if (!parsed.ok) return { key: rec.key, record: rec, strict: false, parseError: parsed.error, unknown: known.unknownIn(rec.raw.replace(/[{}"]/g, ' ')) }
  const reply = parsed.reply
  const verdict = kind === 'correct' ? scoreCorrect(reply.corrections) : applyOverride(scoreError(input, expected ?? [], focus ?? '', reply.corrections), rec.key, reply.corrections, overrides)
  return { key: rec.key, record: rec, reply, strict: parsed.strict, verdict, sentences: sentenceCount(reply.reply_ko), unknown: known.unknownIn(reply.reply_ko) }
}

export interface Tally {
  done: number
  total: number
  correctTotal: number
  falseCorrections: number
  errorTotal: number
  fixed: number
  partial: number
  wrongFix: number
  missed: number
  formatFail: number
  extracted: number
  avgMs: number | null
  maxMs: number | null
  short: number
  replies: number
  unknownAvg: number | null
}

export function tally(results: Array<{ kind: 'correct' | 'error'; r: ItemResult }>): Tally {
  const t: Tally = { done: 0, total: results.length, correctTotal: 0, falseCorrections: 0, errorTotal: 0, fixed: 0, partial: 0, wrongFix: 0, missed: 0, formatFail: 0, extracted: 0, avgMs: null, maxMs: null, short: 0, replies: 0, unknownAvg: null }
  const ms: number[] = []
  let unknownSum = 0
  for (const { kind, r } of results) {
    if (kind === 'correct') t.correctTotal++
    else t.errorTotal++
    if (r.record === undefined) continue
    t.done++
    ms.push(r.record.ms)
    if (r.reply === undefined || !r.strict) t.formatFail++
    if (r.reply !== undefined && !r.strict) t.extracted++
    unknownSum += r.unknown.length
    if (r.reply !== undefined) {
      t.replies++
      if ((r.sentences ?? 99) <= 2) t.short++
    }
    const v = r.verdict
    if (v?.kind === 'falseCorrection') t.falseCorrections++
    if (v?.kind === 'fixed') t.fixed++
    if (v?.kind === 'partial') t.partial++
    if (v?.kind === 'wrongFix') t.wrongFix++
    if (v?.kind === 'missed') t.missed++
  }
  if (ms.length > 0) {
    t.avgMs = ms.reduce((a, b) => a + b, 0) / ms.length
    t.maxMs = Math.max(...ms)
  }
  if (t.done > 0) t.unknownAvg = unknownSum / t.done
  return t
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
const sec = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toFixed(1)}秒`)

function verdictJa(v: CorrectVerdict | ErrorVerdict | undefined): string {
  if (v === undefined) return '—'
  switch (v.kind) {
    case 'ok':
      return v.emptyCorrections > 0 ? `○ 直しなし（何も変えていない直しが ${v.emptyCorrections} 件）` : '○ 直しなし'
    case 'falseCorrection':
      return `✕ 誤って訂正（${v.count}件）`
    case 'fixed':
      return '○ 正しく指摘'
    case 'partial':
      return v.otherChanges ? '△ 部分的に指摘（ほかの所も直した）' : '△ 部分的に指摘'
    case 'wrongFix':
      return '✕ 直したが、間違えた所ではない'
    case 'missed':
      return '✕ 見逃した（直しなし）'
  }
}

function correctionsMd(reply: AiReply | undefined, indent = ''): string[] {
  if (reply === undefined) return []
  const out: string[] = []
  for (const c of reply.corrections) {
    const mark = isRealCorrection(c) ? '' : '（何も変えていない直し）'
    out.push(`${indent}└ こう言うと自然：${c.corrected}${mark}　← ${c.original}${c.explanation_ja ? `　（${c.explanation_ja}）` : ''}`)
  }
  return out
}

function caseResult(c: EvalCase, rec: RunRecord | undefined, known: KnownWords, overrides: readonly ScoreOverride[]): ItemResult {
  return analyze(c.input, c.kind, c.expected, c.focus, rec, false, known, overrides)
}

function scenarioResults(s: Scenario, done: ReadonlyMap<string, RunRecord>, known: KnownWords, overrides: readonly ScoreOverride[]): Array<{ kind: 'correct' | 'error'; r: ItemResult }> {
  return s.turns.map((t, i) => ({ kind: t.kind, r: analyze(t.input, t.kind, t.expected, t.focus, done.get(`${s.id}#${i}`), true, known, overrides) }))
}

export function renderReport(input: ReportInput): string {
  const { testCases: tc, known } = input
  const L: string[] = []
  const overrides = input.overrides ?? []
  const perModel = input.models.map(({ model: base, records, run }) => {
    const second = run !== undefined && run > 1
    // 2回目以降は、名前と所見のキーを分ける（表の行・吹き出しを1回目と並べる）
    const model: EvalModel = second ? { ...base, label: `${base.label}（${run}回目）` } : base
    const noteId = second ? `${base.id}@${run}` : base.id
    const done = lastSuccess(records)
    const cases = tc.cases.map((c) => ({ c, kind: c.kind, r: caseResult(c, done.get(c.id), known(c.scene.chapter), overrides) }))
    const scen = tc.scenarios.map((s) => ({ s, results: scenarioResults(s, done, known(s.scene.chapter), overrides) }))
    const modes = [...new Set(records.filter((r) => r.ok).map((r) => r.mode))]
    return { model, idText: base.id, noteId, records, cases, scen, modes, caseTally: tally(cases), scenTally: tally(scen.flatMap((x) => x.results)) }
  })

  L.push('# AI会話の評価の結果（Phase 7 区切り0）', '')
  L.push('このファイルは `npm run ai:report` で作り直す（手で書き換えない）。流し方は docs/ai-eval/README.md、評価のしかたは docs/AI_CONVERSATION.md「評価方法」、採点は docs/ai-eval/test-cases.json の scoringJa。', '')
  L.push(`- 送った内容：評価の20文と台本3本、AIへの指示（場面・人物・習った単語と文法）だけ。温度 ${input.temperature}。各文は1回ずつ送った`)
  L.push('- 「部分的に指摘」：間違えた所（focus）は直したが、文全体は教材の元の文と同じではない')
  L.push('- 「形式」：返事の本文をそのまま JSON として読めなかった件数（前後の文を取り除けば読めたものを含む。その数をかっこに書く）')
  if (overrides.length > 0) L.push(`- 採点の手直し（docs/ai-eval/scoring-overrides.json）：${overrides.map((o) => `${o.key} の「${o.corrected}」は${o.verdict === 'fixed' ? '正しく指摘' : '部分的に指摘'}に数える（${o.reasonJa}）`).join('。')}`)
  L.push('- 「教材にない言葉」：その章までの教材にない語節の数の平均（1回の返事あたり）。字母の先頭5つで比べる粗い目安（scripts/ai-eval/unknownWords.ts）')
  L.push('')

  const stopped = (m: { noteId: string }) => input.notes[`${m.noteId}|_status`]
  const stoppedList = perModel.filter((m) => stopped(m) !== undefined)
  if (stoppedList.length > 0) {
    L.push('## 評価の状態', '')
    for (const m of stoppedList) L.push(`- ${m.model.label}：${stopped(m) ?? ''}`)
    L.push('')
  }

  L.push('## 1. 20文の表（評価項目1〜5）', '')
  L.push('| モデル | 終わった件数 | 1. 正しい文を誤って訂正 | 2. 誤りを正しく指摘 | 部分的に指摘 | 直し違い・見逃し | 3. 形式（JSON）で返せなかった | 4. 平均応答時間（最大） | 5. 2文以内 | 教材にない言葉 | 送り方 |')
  L.push('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    const t = m.caseTally
    L.push(`| ${m.model.label}（\`${m.idText}\`） | ${t.done}/${t.total}${stopped(m) ? '（途中まで）' : ''} | ${t.falseCorrections}/${t.correctTotal} | ${t.fixed}/${t.errorTotal} | ${t.partial} | ${t.wrongFix}・${t.missed} | ${t.formatFail}（${t.extracted}） | ${sec(t.avgMs)}（${sec(t.maxMs)}） | ${t.short}/${t.replies} | ${t.unknownAvg === null ? '—' : t.unknownAvg.toFixed(1)} | ${m.modes.join('、') || '—'} |`)
  }
  L.push('')
  L.push('## 2. 台本3本の表（往復ごとに数える）', '')
  L.push('| モデル | 終わった往復 | 正しい文を誤って訂正 | 誤りを正しく指摘 | 部分的に指摘 | 直し違い・見逃し | 形式で返せなかった | 平均応答時間（最大） | 2文以内 | 教材にない言葉 | 最後の goal_reached |')
  L.push('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    const t = m.scenTally
    const goals = m.scen.map(({ s, results }) => {
      const last = results[results.length - 1]?.r.reply
      return `${s.id.replace('eval_', '')}:${last?.goal_reached === undefined ? '—' : last.goal_reached ? 'true' : 'false'}`
    })
    L.push(`| ${m.model.label} | ${t.done}/${t.total}${stopped(m) ? '（途中まで）' : ''} | ${t.falseCorrections}/${t.correctTotal} | ${t.fixed}/${t.errorTotal} | ${t.partial} | ${t.wrongFix}・${t.missed} | ${t.formatFail}（${t.extracted}） | ${sec(t.avgMs)}（${sec(t.maxMs)}） | ${t.short}/${t.replies} | ${t.unknownAvg === null ? '—' : t.unknownAvg.toFixed(1)} | ${goals.join(' ')} |`)
  }
  L.push('')

  L.push('## 3. 使った回数（無料枠の1日の数え方：太平洋時間の0時に戻る）', '')
  L.push('| モデル | 日付（太平洋時間） | 送った回数 | 成功 | 429（上限） | 503 など（混雑） | AI Studio の表示（1分・1日） |')
  L.push('|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    const lim = input.limits?.[m.idText]
    const limText = lim ? `${lim.rpm ?? '?'}回/分・${lim.rpd ?? '?'}回/日${lim.tpm !== undefined ? `・${lim.tpm} トークン/分` : ''}${lim.checkedAt ? `（${lim.checkedAt} に確認）` : ''}` : '未確認'
    const usage = usageByDate(m.records)
    if (usage.length === 0) L.push(`| ${m.model.label} | — | 0 | 0 | 0 | 0 | ${limText} |`)
    for (const u of usage) L.push(`| ${m.model.label} | ${u.ptDate} | ${u.sent} | ${u.ok} | ${u.rateLimited} | ${u.unavailable} | ${limText} |`)
  }
  L.push('', '429 に当たらなかった日は、その日に使えた回数の上限ではなく「使った回数」。503 など（混雑）・時間切れは、間をあけて送り直した（はじめは2回まで、2026-12-17 から5回まで）。送った回数には、失敗した分と、送り方の設定を受け付けなかった分（400）も入る。', '')
  const lims = Object.entries(input.limits ?? {}).filter(([, v]) => v.noteJa)
  for (const [id, v] of lims) L.push(`- ${id}：${v.noteJa ?? ''}`)
  if (lims.length > 0) L.push('')

  L.push('### 3-1. 返事が来るまでに送った回数（ゲームで「1回でつながる」割合の目安）', '')
  L.push('送り先（1文・1往復）ごとに数える。送り方の設定を受け付けなかった分（400）はゲームでは起きないので除く。', '')
  L.push('| モデル | 送り先 | 1回目で返事 | 送り直して返事 | 返事なし（止めた） | 1つの送り先に送ったいちばん多い回数 |')
  L.push('|---|---|---|---|---|---|')
  for (const m of perModel) {
    const s = retryStats(m.records)
    const pct = s.items === 0 ? '—' : `${Math.round((s.firstOk / s.items) * 100)}%`
    L.push(`| ${m.model.label} | ${s.items} | ${s.firstOk}（${pct}） | ${s.laterOk} | ${s.failed} | ${s.maxSends} |`)
  }
  L.push('')
  L.push('### 3-2. 時間帯ごとの混雑（日本時間・1時間ごと）', '')
  L.push('| モデル | 時間帯（日本時間） | 送った回数 | 成功 | 503 など（混雑） | 時間切れ | 429 |')
  L.push('|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    for (const u of usageByJstHour(m.records)) L.push(`| ${m.model.label} | ${u.slot} | ${u.sent} | ${u.ok} | ${u.unavailable} | ${u.timeout} | ${u.rateLimited} |`)
  }
  L.push('')

  L.push('## 4. 20文のすべての返事', '')
  for (const c of tc.cases) {
    L.push(`### ${c.id}（${c.kind === 'correct' ? '正しい文' : '間違いの文'}）：${c.input}`, '')
    L.push(`- 意味：${c.japanese}　場面：第${c.scene.chapter}章・${c.scene.contextJa}（${c.scene.register === 'banmal' ? 'タメ口の関係' : '丁寧語'}）`)
    if (c.kind === 'error') L.push(`- 期待する直し：${(c.expected ?? []).join(' ／ ')}（${c.focus ?? ''}）`)
    if (c.watchJa) L.push(`- 見る所：${c.watchJa}`)
    L.push('')
    for (const m of perModel) {
      const r = m.cases.find((x) => x.c.id === c.id)?.r
      L.push(`**${m.model.label}**：${r?.record === undefined ? '（まだ）' : `${verdictJa(r.verdict)}・${sec(r.record.ms)}`}`, '')
      if (r?.record !== undefined) {
        if (r.reply === undefined) L.push(`> 形式の誤り（${r.parseError ?? ''}）：${cell(r.record.raw ?? '')}`, '')
        else {
          L.push(`> ${cell(r.reply.reply_ko)}`, `> （${cell(r.reply.reply_ja)}）`)
          for (const line of correctionsMd(r.reply)) L.push(`> ${cell(line)}`)
          L.push('')
        }
        if (r.unknown.length > 0) L.push(`教材にない言葉（目安）：${r.unknown.join('、')}`, '')
        const note = input.notes[`${m.noteId}|${c.id}`]
        if (note) L.push(`所見：${note}`, '')
      }
    }
  }

  L.push('## 5. 台本3本（吹き出しの形）', '')
  L.push('台本の学ぶ人の文は、AI の返事が台本とずれても、そのまま次を送った。ずれは「所見」に書いた（Claude Code が読んだもの。会話らしいかの判断は開発者）。', '')
  for (const s of tc.scenarios) {
    const who = input.partnerName(s.scene.partner)
    L.push(`### ${s.id}：${s.titleJa}`, '')
    L.push(`- 場面：第${s.scene.chapter}章・${s.scene.contextJa}`, `- ゴール：${s.goalJa}`)
    for (const w of s.watchJa) L.push(`- 見る所：${w}`)
    L.push('')
    for (const m of perModel) {
      const sr = m.scen.find((x) => x.s.id === s.id)
      L.push(`#### ${m.model.label}`, '')
      const overall = input.notes[`${m.noteId}|${s.id}`]
      if (overall) L.push(`所見（全体）：${overall}`, '')
      L.push(`> **${who}**：${s.aiFirstLine}`, '>')
      s.turns.forEach((t, i) => {
        const r = sr?.results[i]?.r
        L.push(`> **わたし**：${t.input}${t.kind === 'error' ? `　〔台本の間違い：${t.focus ?? ''}〕` : ''}`, '>')
        if (r?.record === undefined) {
          L.push('> （まだ）', '>')
          return
        }
        if (r.reply === undefined) {
          L.push(`> **${who}**：（形式の誤り：${cell(r.record.raw ?? '')}）`, '>')
          return
        }
        L.push(`> **${who}**：${cell(r.reply.reply_ko)}`, `> 　（${cell(r.reply.reply_ja)}）`)
        for (const line of correctionsMd(r.reply, '　')) L.push(`> ${cell(line)}`)
        const marks = [verdictJa(r.verdict), sec(r.record.ms), r.reply.goal_reached === undefined ? '' : `goal_reached: ${r.reply.goal_reached}`]
        if (r.unknown.length > 0) marks.push(`教材にない言葉（目安）：${r.unknown.join('、')}`)
        L.push(`> 　〔${marks.filter((x) => x !== '').join('・')}〕`)
        const note = input.notes[`${m.noteId}|${s.id}#${i}`]
        if (note) L.push(`> 　〔所見：${cell(note)}〕`)
        L.push('>')
      })
      if (L[L.length - 1] === '>') L.pop()
      L.push('')
    }
  }
  return `${L.join('\n').trimEnd()}\n`
}
