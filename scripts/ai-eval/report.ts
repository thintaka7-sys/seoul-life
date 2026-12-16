// 記録から docs/ai-eval/results.md を作る（ファイルは読まない。中身だけ）。
// 表は docs/AI_CONVERSATION.md「評価方法」の評価項目1〜5。20文と台本は分けて数える。

import type { EvalCase, Scenario, TestCases } from './cases.ts'
import type { EvalModel } from './models.ts'
import { parseReply, sentenceCount, type AiReply } from './reply.ts'
import { lastSuccess, usageByDate, type RunRecord } from './records.ts'
import { isRealCorrection, scoreCorrect, scoreError, type CorrectVerdict, type ErrorVerdict } from './score.ts'
import type { KnownWords } from './unknownWords.ts'

/** AI Studio の「Rate Limits」の画面で見た数字（開発者が見て、docs/ai-eval/limits.json に書く） */
export type LimitsNote = Record<string, { rpm?: number | string; rpd?: number | string; tpm?: number | string; checkedAt?: string; noteJa?: string }>

export interface ReportInput {
  testCases: TestCases
  models: Array<{ model: EvalModel; records: RunRecord[] }>
  known: (chapter: number) => KnownWords
  limits?: LimitsNote
  /** 読んだ所見（キーは「モデル|送り先」。例「gemini-3.8-flash|eval_s01#1」、台本全体は「モデル|eval_s01」） */
  notes: Record<string, string>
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

function analyze(input: string, kind: 'correct' | 'error', expected: readonly string[] | undefined, focus: string | undefined, rec: RunRecord | undefined, withGoal: boolean, known: KnownWords): ItemResult {
  if (rec?.raw === undefined) return { key: '', strict: false, unknown: [] }
  const parsed = parseReply(rec.raw, withGoal)
  if (!parsed.ok) return { key: rec.key, record: rec, strict: false, parseError: parsed.error, unknown: known.unknownIn(rec.raw.replace(/[{}"]/g, ' ')) }
  const reply = parsed.reply
  const verdict = kind === 'correct' ? scoreCorrect(reply.corrections) : scoreError(input, expected ?? [], focus ?? '', reply.corrections)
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

function caseResult(c: EvalCase, rec: RunRecord | undefined, known: KnownWords): ItemResult {
  return analyze(c.input, c.kind, c.expected, c.focus, rec, false, known)
}

function scenarioResults(s: Scenario, done: ReadonlyMap<string, RunRecord>, known: KnownWords): Array<{ kind: 'correct' | 'error'; r: ItemResult }> {
  return s.turns.map((t, i) => ({ kind: t.kind, r: analyze(t.input, t.kind, t.expected, t.focus, done.get(`${s.id}#${i}`), true, known) }))
}

export function renderReport(input: ReportInput): string {
  const { testCases: tc, known } = input
  const L: string[] = []
  const perModel = input.models.map(({ model, records }) => {
    const done = lastSuccess(records)
    const cases = tc.cases.map((c) => ({ c, kind: c.kind, r: caseResult(c, done.get(c.id), known(c.scene.chapter)) }))
    const scen = tc.scenarios.map((s) => ({ s, results: scenarioResults(s, done, known(s.scene.chapter)) }))
    const modes = [...new Set(records.filter((r) => r.ok).map((r) => r.mode))]
    return { model, records, cases, scen, modes, caseTally: tally(cases), scenTally: tally(scen.flatMap((x) => x.results)) }
  })

  L.push('# AI会話の評価の結果（Phase 7 区切り0）', '')
  L.push('このファイルは `npm run ai:report` で作り直す（手で書き換えない）。流し方は docs/ai-eval/README.md、評価のしかたは docs/AI_CONVERSATION.md「評価方法」、採点は docs/ai-eval/test-cases.json の scoringJa。', '')
  L.push(`- 送った内容：評価の20文と台本3本、AIへの指示（場面・人物・習った単語と文法）だけ。温度 ${input.temperature}。各文は1回ずつ送った`)
  L.push('- 「部分的に指摘」：間違えた所（focus）は直したが、文全体は教材の元の文と同じではない')
  L.push('- 「形式」：返事の本文をそのまま JSON として読めなかった件数（前後の文を取り除けば読めたものを含む。その数をかっこに書く）')
  L.push('- 「教材にない言葉」：その章までの教材にない語節の数の平均（1回の返事あたり）。字母の先頭5つで比べる粗い目安（scripts/ai-eval/unknownWords.ts）')
  L.push('')

  L.push('## 1. 20文の表（評価項目1〜5）', '')
  L.push('| モデル | 終わった件数 | 1. 正しい文を誤って訂正 | 2. 誤りを正しく指摘 | 部分的に指摘 | 直し違い・見逃し | 3. 形式（JSON）で返せなかった | 4. 平均応答時間（最大） | 5. 2文以内 | 教材にない言葉 | 送り方 |')
  L.push('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    const t = m.caseTally
    L.push(`| ${m.model.label}（\`${m.model.id}\`） | ${t.done}/${t.total} | ${t.falseCorrections}/${t.correctTotal} | ${t.fixed}/${t.errorTotal} | ${t.partial} | ${t.wrongFix}・${t.missed} | ${t.formatFail}（${t.extracted}） | ${sec(t.avgMs)}（${sec(t.maxMs)}） | ${t.short}/${t.replies} | ${t.unknownAvg === null ? '—' : t.unknownAvg.toFixed(1)} | ${m.modes.join('、') || '—'} |`)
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
    L.push(`| ${m.model.label} | ${t.done}/${t.total} | ${t.falseCorrections}/${t.correctTotal} | ${t.fixed}/${t.errorTotal} | ${t.partial} | ${t.wrongFix}・${t.missed} | ${t.formatFail}（${t.extracted}） | ${sec(t.avgMs)}（${sec(t.maxMs)}） | ${t.short}/${t.replies} | ${t.unknownAvg === null ? '—' : t.unknownAvg.toFixed(1)} | ${goals.join(' ')} |`)
  }
  L.push('')

  L.push('## 3. 使った回数（無料枠の1日の数え方：太平洋時間の0時に戻る）', '')
  L.push('| モデル | 日付（太平洋時間） | 送った回数 | 成功 | 429（上限） | 503 など（混雑） | AI Studio の表示（1分・1日） |')
  L.push('|---|---|---|---|---|---|---|')
  for (const m of perModel) {
    const lim = input.limits?.[m.model.id]
    const limText = lim ? `${lim.rpm ?? '?'}回/分・${lim.rpd ?? '?'}回/日${lim.checkedAt ? `（${lim.checkedAt} に確認）` : ''}${lim.noteJa ? ` ${lim.noteJa}` : ''}` : '未確認'
    const usage = usageByDate(m.records)
    if (usage.length === 0) L.push(`| ${m.model.label} | — | 0 | 0 | 0 | 0 | ${limText} |`)
    for (const u of usage) L.push(`| ${m.model.label} | ${u.ptDate} | ${u.sent} | ${u.ok} | ${u.rateLimited} | ${u.unavailable} | ${limText} |`)
  }
  L.push('', '429 に当たらなかった日は、その日に使えた回数の上限ではなく「使った回数」。503 など（混雑）・時間切れは、間をあけて送り直した（はじめは2回まで、2026-12-17 から5回まで）。送った回数には、失敗した分と、送り方の設定を受け付けなかった分（400）も入る。', '')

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
        const note = input.notes[`${m.model.id}|${c.id}`]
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
      const overall = input.notes[`${m.model.id}|${s.id}`]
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
        const note = input.notes[`${m.model.id}|${s.id}#${i}`]
        if (note) L.push(`> 　〔所見：${cell(note)}〕`)
        L.push('>')
      })
      if (L[L.length - 1] === '>') L.pop()
      L.push('')
    }
  }
  return `${L.join('\n').trimEnd()}\n`
}
