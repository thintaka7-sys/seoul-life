// Gemini API（無料枠）への接続。fetch だけで書き、Node（評価スクリプト）とブラウザ（試しの画面）の両方で使う。
// キーは引数で受け取り、ここでは記録も表示もしない（エラーの文にも入れない）。

export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta'

export interface ChatTurn {
  role: 'user' | 'model'
  text: string
}

export interface GenerateOptions {
  apiKey: string
  /** 'gemini-…' や 'gemma-…'（models/ は付けない） */
  model: string
  system: string
  turns: readonly ChatTurn[]
  temperature: number
  /** JSON の形の指定（responseSchema）。Gemma など受け付けないモデルでは undefined にする */
  responseSchema?: unknown
  /** system の欄を使えるか。使えないモデルは、最初の user の文の前に指示を入れる */
  systemField: boolean
  /** 考える機能の設定（generationConfig.thinkingConfig）。undefined なら送らない */
  thinkingConfig?: Record<string, unknown>
  signal?: AbortSignal
}

export type GenerateResult =
  | { ok: true; text: string; ms: number; usage?: unknown }
  | { ok: false; status: number; message: string; ms: number }

/** API のエラーの本文から、表示してよい短い文だけを取り出す（キーは含まれない） */
function errorMessage(status: number, body: string): string {
  try {
    const json = JSON.parse(body) as { error?: { message?: unknown; status?: unknown } }
    const msg = typeof json.error?.message === 'string' ? json.error.message : ''
    const st = typeof json.error?.status === 'string' ? json.error.status : ''
    return `${status} ${st} ${msg}`.trim().slice(0, 400)
  } catch {
    return `${status} ${body.slice(0, 200)}`
  }
}

export function buildRequestBody(o: Omit<GenerateOptions, 'apiKey' | 'model' | 'signal'>): Record<string, unknown> {
  const contents = o.turns.map((t, i) => ({
    role: t.role,
    parts: [{ text: !o.systemField && i === 0 ? `${o.system}\n\n---\n\n${t.text}` : t.text }],
  }))
  const generationConfig: Record<string, unknown> = { temperature: o.temperature }
  if (o.responseSchema !== undefined) {
    generationConfig.responseMimeType = 'application/json'
    generationConfig.responseSchema = o.responseSchema
  }
  if (o.thinkingConfig !== undefined) generationConfig.thinkingConfig = o.thinkingConfig
  const body: Record<string, unknown> = { contents, generationConfig }
  if (o.systemField) body.systemInstruction = { parts: [{ text: o.system }] }
  return body
}

/** 返事の本文（candidates[0] の text をつなげたもの）を取り出す。考えた内容（thought）は除く */
export function extractText(json: unknown): string | null {
  if (typeof json !== 'object' || json === null) return null
  const candidates = (json as { candidates?: unknown }).candidates
  if (!Array.isArray(candidates) || candidates.length === 0) return null
  const parts = (candidates[0] as { content?: { parts?: unknown } }).content?.parts
  if (!Array.isArray(parts)) return null
  const texts = parts
    .filter((p): p is { text: string; thought?: boolean } => typeof p === 'object' && p !== null && typeof (p as { text?: unknown }).text === 'string')
    .filter((p) => p.thought !== true)
    .map((p) => p.text)
  return texts.length > 0 ? texts.join('') : null
}

export async function generate(o: GenerateOptions): Promise<GenerateResult> {
  const started = Date.now()
  const { apiKey, model, signal, ...rest } = o
  let res: Response
  try {
    res = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(buildRequestBody(rest)),
      signal,
    })
  } catch (e) {
    return { ok: false, status: 0, message: `通信できません：${e instanceof Error ? e.name : 'error'}`, ms: Date.now() - started }
  }
  const body = await res.text()
  const ms = Date.now() - started
  if (!res.ok) return { ok: false, status: res.status, message: errorMessage(res.status, body), ms }
  let json: unknown
  try {
    json = JSON.parse(body)
  } catch {
    return { ok: false, status: res.status, message: '応答が JSON ではありません', ms }
  }
  const text = extractText(json)
  if (text === null) return { ok: false, status: res.status, message: `返事の本文がありません：${body.slice(0, 300)}`, ms }
  return { ok: true, text, ms, usage: (json as { usageMetadata?: unknown }).usageMetadata }
}

export interface ModelInfo {
  name: string
  displayName: string
  methods: string[]
  inputTokenLimit?: number
  thinking?: boolean
}

export async function listModels(apiKey: string): Promise<ModelInfo[]> {
  const out: ModelInfo[] = []
  let pageToken = ''
  for (let i = 0; i < 20; i++) {
    const url = `${GEMINI_BASE}/models?pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
    const res = await fetch(url, { headers: { 'x-goog-api-key': apiKey } })
    const body = await res.text()
    if (!res.ok) throw new Error(errorMessage(res.status, body))
    const json = JSON.parse(body) as { models?: Array<Record<string, unknown>>; nextPageToken?: string }
    for (const m of json.models ?? []) {
      out.push({
        name: String(m.name ?? '').replace(/^models\//, ''),
        displayName: String(m.displayName ?? ''),
        methods: Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods.map(String) : [],
        inputTokenLimit: typeof m.inputTokenLimit === 'number' ? m.inputTokenLimit : undefined,
        thinking: typeof m.thinking === 'boolean' ? m.thinking : undefined,
      })
    }
    if (!json.nextPageToken) break
    pageToken = json.nextPageToken
  }
  return out
}
