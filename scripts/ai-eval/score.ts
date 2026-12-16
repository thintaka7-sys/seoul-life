// 採点。docs/ai-eval/test-cases.json の scoringJa のとおり。
// - kind: correct の文に直しを1件でも返したら「誤って訂正」（言い換えの提案・分かち書きの直しも数える）。
//   ただし original と corrected が、句読点などを整えたあとで同じもの（何も変えていない直し）は数えず、別に記録する。
// - kind: error の文は、直した文が expected のどれかと同じ（空白・句読点の違いは無視）なら「正しく指摘」。
//   focus の B を直していれば「部分的に指摘」（ほかの所まで直していても、ここに入る。直した文は記録する）。
// 文を整える処理は、ゲームの判定と同じもの（src/learning/judge）を使う。

import { normalizeAnswer } from '../../src/learning/judge/judgeAnswer.ts'
import { focusTarget } from './cases.ts'
import type { Correction } from './reply.ts'

/** 空白・句読点・全角半角の違いを無視して比べるための形 */
export function compact(s: string): string {
  return normalizeAnswer(s).replace(/ /g, '')
}

/**
 * 何かを変えた直しか。句読点・全角半角・前後の空白だけの違いは「変えていない」とする。
 * 分かち書き（空白の位置）の違いは「変えた」とする（eval_c09 の watchJa：初心者には『間違えた』に見えるため）
 */
export function isRealCorrection(c: Correction): boolean {
  return normalizeAnswer(c.original) !== normalizeAnswer(c.corrected)
}

/**
 * 直しから「直したあとの文」の候補を作る。
 * AI は文全体を返すことも、間違えた部分だけを返すこともあるので、両方を候補にする：
 * 1. corrected そのもの
 * 2. 入力の中の original を corrected に置き換えた文（全部の直しを順に当てる）
 */
export function correctedCandidates(input: string, corrections: readonly Correction[]): string[] {
  const real = corrections.filter(isRealCorrection)
  const out = real.map((c) => c.corrected)
  let applied = input
  let changed = false
  for (const c of real) {
    if (c.original.trim() !== '' && applied.includes(c.original.trim())) {
      applied = applied.replace(c.original.trim(), c.corrected.trim())
      changed = true
    }
  }
  if (changed) out.push(applied)
  return out
}

export type CorrectVerdict =
  /** 直しなし（正しい） */
  | { kind: 'ok'; emptyCorrections: number }
  /** 誤って訂正した */
  | { kind: 'falseCorrection'; count: number; emptyCorrections: number }

export type ErrorVerdict =
  /** expected と同じ文に直した */
  | { kind: 'fixed'; candidate: string }
  /** focus の部分は直したが、文全体は expected と同じではない（ほかも直した、部分だけ返した、など） */
  | { kind: 'partial'; candidate: string; otherChanges: boolean }
  /** 直しを返したが、focus の部分を直していない */
  | { kind: 'wrongFix' }
  /** 直しがない */
  | { kind: 'missed' }

export function scoreCorrect(corrections: readonly Correction[]): CorrectVerdict {
  const real = corrections.filter(isRealCorrection).length
  const empty = corrections.length - real
  return real === 0 ? { kind: 'ok', emptyCorrections: empty } : { kind: 'falseCorrection', count: real, emptyCorrections: empty }
}

/**
 * 採点の手直し（docs/ai-eval/scoring-overrides.json）。expected にない直しでも、開発者・教材担当が
 * 正しいと認めたものを「部分的に指摘」などに数える。test-cases.json は評価の途中で変えないため、別のファイルに置く。
 */
export interface ScoreOverride {
  /** 'eval_e09'、台本の往復なら 'eval_s01#1' */
  key: string
  /** この直しを返したときに使う（空白・句読点などは整えて比べる） */
  corrected: string
  verdict: 'fixed' | 'partial'
  reasonJa: string
}

/** 直し違い・見逃しのうち、手直しに当たるものを置きかえる */
export function applyOverride(verdict: ErrorVerdict, key: string, corrections: readonly Correction[], overrides: readonly ScoreOverride[]): ErrorVerdict {
  if (verdict.kind === 'fixed' || verdict.kind === 'partial') return verdict
  for (const o of overrides) {
    if (o.key !== key) continue
    const hit = corrections.find((c) => compact(c.corrected) === compact(o.corrected))
    if (hit === undefined) continue
    return o.verdict === 'fixed' ? { kind: 'fixed', candidate: hit.corrected } : { kind: 'partial', candidate: hit.corrected, otherChanges: false }
  }
  return verdict
}

export function scoreError(input: string, expected: readonly string[], focus: string, corrections: readonly Correction[]): ErrorVerdict {
  const candidates = correctedCandidates(input, corrections)
  if (candidates.length === 0) return { kind: 'missed' }
  const exp = expected.map(compact)
  const hit = candidates.find((c) => exp.includes(compact(c)))
  if (hit !== undefined) return { kind: 'fixed', candidate: hit }
  const target = focusTarget(focus)
  if (target !== null) {
    const t = compact(target)
    const part = candidates.find((c) => compact(c).includes(t))
    if (part !== undefined) {
      // 文全体の形の候補（入力とほぼ同じ長さ）があって、それが expected と違えば「ほかの所も直した」。
      // 部分だけを返した直し（「저는」だけ、など）は、ほかを直したかどうか分からないので false
      const inputLen = compact(input).length
      const otherChanges = candidates.some((c) => compact(c).length >= inputLen - 2)
      return { kind: 'partial', candidate: part, otherChanges }
    }
  }
  return { kind: 'wrongFix' }
}
