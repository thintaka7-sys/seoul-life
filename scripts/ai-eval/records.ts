// 評価の記録（docs/ai-eval/runs/<モデル>.jsonl。1行に1回の送信）と、続きから流すための「終わった分」の判定。
// 記録に APIキーは入れない（送った内容は、評価の文と台本と指示だけ）。

import type { TestCases } from './cases.ts'

/** 1つの送り先（20文の1文、または台本の1往復） */
export interface ItemRef {
  /** 'eval_c01' など（20文）、'eval_s01#2' など（台本の3番目の往復。0 から数える） */
  key: string
  type: 'case' | 'turn'
  caseId: string
  turn?: number
}

export interface RunRecord {
  key: string
  model: string
  /** 送り方の段（models.ts の SEND_MODES） */
  mode: string
  at: string
  /** 太平洋時間の日付（無料枠の1日の数え方） */
  ptDate: string
  ms: number
  ok: boolean
  status?: number
  error?: string
  /** 返事の本文（そのまま） */
  raw?: string
}

/** 送る順番：20文 → 台本（1本ずつ、往復の順） */
export function allItems(tc: TestCases): ItemRef[] {
  const items: ItemRef[] = tc.cases.map((c) => ({ key: c.id, type: 'case', caseId: c.id }))
  for (const s of tc.scenarios) s.turns.forEach((_, i) => items.push({ key: `${s.id}#${i}`, type: 'turn', caseId: s.id, turn: i }))
  return items
}

export function parseRecords(jsonl: string): RunRecord[] {
  const out: RunRecord[] = []
  for (const line of jsonl.split(/\r?\n/)) {
    if (line.trim() === '') continue
    try {
      const r = JSON.parse(line) as RunRecord
      if (typeof r.key === 'string' && typeof r.ok === 'boolean') out.push(r)
    } catch {
      // 書いている途中で止まった行は読み飛ばす
    }
  }
  return out
}

/** それぞれの送り先の、最後に成功した記録（なければ入らない） */
export function lastSuccess(records: readonly RunRecord[]): Map<string, RunRecord> {
  const m = new Map<string, RunRecord>()
  for (const r of records) if (r.ok && r.raw !== undefined) m.set(r.key, r)
  return m
}

/** まだ終わっていない送り先（記録の順番どおり）。続きから流すときに使う */
export function pendingItems(tc: TestCases, records: readonly RunRecord[]): ItemRef[] {
  const done = lastSuccess(records)
  return allItems(tc).filter((i) => !done.has(i.key))
}

export interface DailyUsage {
  ptDate: string
  sent: number
  ok: number
  /** 429（回数の上限） */
  rateLimited: number
  /** 5xx（混雑など。送り直すと通ることが多い） */
  unavailable: number
}

/** 太平洋時間の日付ごとに、送った回数・成功した回数・429 と 5xx の回数 */
export function usageByDate(records: readonly RunRecord[]): DailyUsage[] {
  const m = new Map<string, DailyUsage>()
  for (const r of records) {
    const u = m.get(r.ptDate) ?? { ptDate: r.ptDate, sent: 0, ok: 0, rateLimited: 0, unavailable: 0 }
    u.sent++
    if (r.ok) u.ok++
    if (r.status === 429) u.rateLimited++
    if (r.status !== undefined && r.status >= 500) u.unavailable++
    m.set(r.ptDate, u)
  }
  return [...m.values()].sort((a, b) => a.ptDate.localeCompare(b.ptDate))
}
