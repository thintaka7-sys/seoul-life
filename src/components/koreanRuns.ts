/** ハングル（音節・字母） */
const HANGUL = '\\u1100-\\u11FF\\u3130-\\u318F\\uA960-\\uA97F\\uAC00-\\uD7AF\\uD7B0-\\uD7FF'
/** ハングルと、その前後・間の半角の文字（空白・かっこ・/・-・? など）のかたまり */
const KOREAN_RUN = new RegExp(`[\\x20-\\x7E]*[${HANGUL}](?:[\\x20-\\x7E]*[${HANGUL}])*[\\x20-\\x7E]*`, 'g')

export interface TextRun {
  text: string
  korean: boolean
}

/**
 * 韓国語と日本語がまざった文（文法カードの題など）を、韓国語のかたまりとそれ以外に分ける。
 * 韓国語のかたまりは、ハングルと、その前後・間の半角の文字（「(으)ㄹ 거예요」の かっこ・空白 など）。
 * かたまりの前後の空白は、外（日本語の側）に出す。
 */
export function splitKoreanRuns(text: string): TextRun[] {
  const runs: TextRun[] = []
  const push = (t: string, korean: boolean) => {
    if (t === '') return
    const last = runs[runs.length - 1]
    if (last !== undefined && last.korean === korean) last.text += t
    else runs.push({ text: t, korean })
  }
  let at = 0
  for (const m of text.matchAll(KOREAN_RUN)) {
    const start = m.index
    const raw = m[0]
    const lead = raw.length - raw.trimStart().length
    const core = raw.trim()
    push(text.slice(at, start + lead), false)
    push(core, true)
    at = start + lead + core.length
  }
  push(text.slice(at), false)
  return runs
}
