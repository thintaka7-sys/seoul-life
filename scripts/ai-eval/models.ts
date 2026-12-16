// 評価するモデル（Phase 7 区切り0 の Q1）。名前は 2026-12-17 に models.list で確かめた。
// 試しの画面でも、この4つから選ぶ。

export interface EvalModel {
  id: string
  label: string
  family: 'Flash' | 'Flash-Lite' | 'Gemma'
}

export const EVAL_MODELS: readonly EvalModel[] = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', family: 'Flash' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', family: 'Flash-Lite' },
  { id: 'gemma-4-31b-it', label: 'Gemma 4 31B', family: 'Gemma' },
  { id: 'gemma-4-26b-a4b-it', label: 'Gemma 4 26B A4B', family: 'Gemma' },
]

/** 返事のばらつき。ゲームで使う値に近いものに固定する */
export const TEMPERATURE = 0.4

/**
 * 送り方の段（上から試し、400（受け付けない設定）が返ったら次の段へ）。
 * - 考える機能はいちばん少なくする（会話として待てる速さに近づける）。指定のしかたはモデルの世代で違うので順に試す
 * - Gemma などは system の欄や JSON の形の指定を受け付けないことがあるので、最後は指示を本文に入れ、JSON は指示だけで頼む
 */
export interface SendMode {
  name: string
  systemField: boolean
  schema: boolean
  thinkingConfig?: Record<string, unknown>
}

export const SEND_MODES: readonly SendMode[] = [
  { name: 'system+schema+thinking:minimal', systemField: true, schema: true, thinkingConfig: { thinkingLevel: 'minimal' } },
  { name: 'system+schema+thinking:low', systemField: true, schema: true, thinkingConfig: { thinkingLevel: 'low' } },
  { name: 'system+schema+thinkingBudget:0', systemField: true, schema: true, thinkingConfig: { thinkingBudget: 0 } },
  { name: 'system+schema', systemField: true, schema: true },
  { name: 'system+json-in-prompt', systemField: true, schema: false },
  { name: 'all-in-prompt', systemField: false, schema: false },
]

/** 1分あたりの上限を超えないための、送る間隔（Flash の無料枠は 1分に5回という報告があるので、それに合わせる） */
export const DEFAULT_INTERVAL_MS = 13_000

/** 無料枠の1日の回数は、太平洋時間の0時に戻る。記録はその日付で数える */
export function pacificDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}
