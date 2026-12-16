// AI の返事（JSON）の読み取り。docs/AI_CONVERSATION.md「AIの出力形式」。
// 評価項目3「指定の形式（JSON）で返せなかった件数」は、本文をそのまま JSON.parse して形が合うか（strict）で数える。
// 本文が ```json で囲まれているなど、取り出せば読めるものは「取り出して読めた」として別に記録する。

export interface Correction {
  original: string
  corrected: string
  explanation_ja: string
}

export interface AiReply {
  reply_ko: string
  reply_ja: string
  corrections: Correction[]
  /** 台本のときだけ頼む（Phase 7 区切り0 の Q2）。返ってこなければ undefined */
  goal_reached?: boolean
}

export type ParsedReply =
  /** strict: 本文がそのまま JSON として読め、形も合った */
  | { ok: true; strict: boolean; reply: AiReply }
  | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function shape(v: unknown, needGoal: boolean): AiReply | string {
  if (!isObj(v)) return 'オブジェクトではない'
  if (typeof v.reply_ko !== 'string' || v.reply_ko.trim() === '') return 'reply_ko がない'
  if (typeof v.reply_ja !== 'string') return 'reply_ja がない'
  if (!Array.isArray(v.corrections)) return 'corrections が配列ではない'
  const corrections: Correction[] = []
  for (const c of v.corrections) {
    if (!isObj(c) || typeof c.original !== 'string' || typeof c.corrected !== 'string') return 'corrections の中身の形が違う'
    corrections.push({ original: c.original, corrected: c.corrected, explanation_ja: typeof c.explanation_ja === 'string' ? c.explanation_ja : '' })
  }
  const reply: AiReply = { reply_ko: v.reply_ko, reply_ja: v.reply_ja, corrections }
  if (typeof v.goal_reached === 'boolean') reply.goal_reached = v.goal_reached
  else if (needGoal) return 'goal_reached がない'
  return reply
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

export function parseReply(text: string, needGoal = false): ParsedReply {
  const direct = tryParse(text.trim())
  if (direct !== undefined) {
    const r = shape(direct, needGoal)
    if (typeof r !== 'string') return { ok: true, strict: true, reply: r }
    // 形が違う JSON（goal_reached だけない、など）は、ゆるく読めるか下で試す
    if (needGoal) {
      const loose = shape(direct, false)
      if (typeof loose !== 'string') return { ok: true, strict: false, reply: loose }
    }
    return { ok: false, error: r }
  }
  // ```json … ``` や前後の文を取り除いて、最初の { から最後の } までを読む
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) {
    const inner = tryParse(text.slice(start, end + 1))
    if (inner !== undefined) {
      const r = shape(inner, false)
      if (typeof r !== 'string') return { ok: true, strict: false, reply: r }
      return { ok: false, error: r }
    }
  }
  return { ok: false, error: 'JSON として読めない' }
}

/** 返事の文の数（. ? ! 。 で区切る）。評価項目5「2文以内」 */
export function sentenceCount(ko: string): number {
  return ko
    .split(/[.?!。？！]+/)
    .map((s) => s.trim())
    .filter((s) => /[가-힣A-Za-z0-9]/.test(s)).length
}
