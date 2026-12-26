// 文法カードの吹き出しの長さの決まり（Phase 9 の前の見直し。2026-12-27。docs/CONTENT_FORMAT.md 22章）。
// 検証（validate.ts）の誤りにはせず、テスト（content.test.ts）で確かめる（長すぎても、ゲームには読み込める）。

import type { Grammar } from './types'

export const GRAMMAR_BUBBLE_LIMITS = {
  /** 1枚の吹き出しの数（目安は3〜5） */
  bubbles: { min: 2, max: 6 },
  /** 1つの吹き出しの文の数 */
  sentences: 3,
  /** 1つの吹き出しの字数（空白を数えない） */
  chars: 120,
  /** 見出しの字数 */
  heading: 12,
  /** 答えたあとの1文（answerNoteJa）の字数（空白を数えない） */
  answerNote: 60,
} as const

/** 字数（空白を数えない） */
export function charCount(text: string): number {
  return [...text.replace(/\s/g, '')].length
}

/**
 * 文の数：「。」「！」「？」（全角）で終わるまとまりを数える。かっこ（（）・「」）の中は数えない。
 * 最後が句点で終わっていなければ、その残りも1文に数える。韓国語の例の「?」（半角）は数えない
 */
export function sentenceCount(text: string): number {
  let depth = 0
  let count = 0
  let pending = false
  for (const ch of text) {
    if (ch === '（' || ch === '「' || ch === '(') depth++
    else if ((ch === '）' || ch === '」' || ch === ')') && depth > 0) depth--
    if (depth === 0 && (ch === '。' || ch === '！' || ch === '？')) {
      count++
      pending = false
    } else if (!/\s/.test(ch)) {
      pending = true
    }
  }
  return count + (pending ? 1 : 0)
}

/** 吹き出しの形のカードの、決まりから外れている所（なければ []） */
export function grammarBubbleIssues(g: Pick<Grammar, 'id' | 'bubbles' | 'answerNoteJa'>): string[] {
  const issues: string[] = []
  const L = GRAMMAR_BUBBLE_LIMITS
  if (g.answerNoteJa !== undefined) {
    if (charCount(g.answerNoteJa) > L.answerNote) issues.push(`${g.id} answerNoteJa：${charCount(g.answerNoteJa)}字（${L.answerNote}字まで）`)
    if (sentenceCount(g.answerNoteJa) > 1) issues.push(`${g.id} answerNoteJa：${sentenceCount(g.answerNoteJa)}文（1文まで）`)
  }
  if (g.bubbles === undefined) return issues
  if (g.bubbles.length < L.bubbles.min || g.bubbles.length > L.bubbles.max) issues.push(`${g.id} 吹き出しが${g.bubbles.length}個（${L.bubbles.min}〜${L.bubbles.max}個）`)
  g.bubbles.forEach((b, i) => {
    const where = `${g.id} 吹き出し${i + 1}${b.headingJa === undefined ? '' : `「${b.headingJa}」`}`
    const sentences = sentenceCount(b.textJa)
    const chars = charCount(b.textJa)
    if (sentences > L.sentences) issues.push(`${where}：${sentences}文（${L.sentences}文まで）`)
    if (chars > L.chars) issues.push(`${where}：${chars}字（${L.chars}字まで）`)
    if (b.headingJa !== undefined && charCount(b.headingJa) > L.heading) issues.push(`${where}：見出しが${charCount(b.headingJa)}字（${L.heading}字まで）`)
  })
  return issues
}
