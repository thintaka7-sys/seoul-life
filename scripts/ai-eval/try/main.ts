// AI会話の試しの画面（Phase 7 区切り0 の Q4）。評価と同じ指示（scripts/ai-eval/prompt.ts）で、台本の3場面から自由に話す。
// - キーは入力欄にあるだけで、保存しない。話した内容も保存しない（ページを閉じると消える）
// - その場で使った回数と、返事にかかった秒数を出す（1日に何回会話できるかの感覚をつかむため）
// - 直しは、区切り1 の案と同じ出し方（キャラクターが正しい形で聞き返す＋吹き出しの下に「こう言うと自然：〜」）
// - AI の返事は文字として出す（textContent。HTML として解釈しない。AI_CONVERSATION.md「表示」）

import { parseTestCases, type Scenario } from '../cases.ts'
import { generate, type ChatTurn } from '../gemini.ts'
import { buildMaterials, type DataFile } from '../materials.ts'
import { EVAL_MODELS, SEND_MODES, TEMPERATURE } from '../models.ts'
import { buildSystemPrompt, replySchema } from '../prompt.ts'
import { parseReply, type AiReply } from '../reply.ts'
import { isRealCorrection } from '../score.ts'
import testCasesJson from '../../../docs/ai-eval/test-cases.json'
import charactersJson from '../../../src/data/characters/characters.json'
import styleMarkdown from '../../../docs/CONTENT_STYLE.md?raw'

const vocabFiles = import.meta.glob('../../../src/data/vocabulary/*.json', { eager: true, import: 'default' })
const grammarFiles = import.meta.glob('../../../src/data/grammar/*.json', { eager: true, import: 'default' })
const toFiles = (folder: string, rec: Record<string, unknown>): DataFile[] =>
  Object.entries(rec).map(([path, json]) => ({ folder, file: path.split('/').pop() ?? path, json }))
const materials = buildMaterials([...toFiles('vocabulary', vocabFiles), ...toFiles('grammar', grammarFiles)], charactersJson, styleMarkdown)
const tc = parseTestCases(testCasesJson)

/** 1回に送る長さの上限（長すぎる文は送らない。区切り1 の案） */
const MAX_LENGTH = 80

const $ = <T extends HTMLElement>(id: string) => {
  const el = document.getElementById(id)
  if (el === null) throw new Error(`#${id} がない`)
  return el as T
}
const keyInput = $<HTMLInputElement>('key')
const modelSelect = $<HTMLSelectElement>('model')
const sceneSelect = $<HTMLSelectElement>('scene')
const startButton = $<HTMLButtonElement>('start')
const stats = $<HTMLDivElement>('stats')
const goalBox = $<HTMLDivElement>('goal')
const log = $<HTMLDivElement>('log')
const text = $<HTMLTextAreaElement>('text')
const sendButton = $<HTMLButtonElement>('send')
const micButton = $<HTMLButtonElement>('mic')

for (const m of EVAL_MODELS) modelSelect.append(new Option(`${m.label}（${m.id}）`, m.id))
for (const s of tc.scenarios) sceneSelect.append(new Option(`${s.titleJa}（第${s.scene.chapter}章）`, s.id))

// ── その場の回数と秒数（モデルごと。ページを閉じると消える） ──
const usage = new Map<string, { sent: number; ok: number; ms: number[] }>()
function showStats(lastMs?: number): void {
  const model = modelSelect.value
  const u = usage.get(model) ?? { sent: 0, ok: 0, ms: [] }
  const avg = u.ms.length > 0 ? u.ms.reduce((a, b) => a + b, 0) / u.ms.length : null
  const total = [...usage.values()].reduce((a, b) => a + b.sent, 0)
  stats.textContent =
    `このモデルで使った回数：${u.sent}回（成功 ${u.ok}）／ 全モデルで ${total}回` +
    `　最後の返事：${lastMs === undefined ? '—' : `${(lastMs / 1000).toFixed(1)}秒`}` +
    `　平均：${avg === null ? '—' : `${(avg / 1000).toFixed(1)}秒`}` +
    '\n回数は評価と同じキーから減ります（モデルごと・プロジェクトごと。太平洋時間の0時＝日本時間の17時に戻る）。'
  stats.style.whiteSpace = 'pre-wrap'
}

// ── 読み上げ（ko-KR）。韓国語の声がなければボタンを押せなくする ──
function koreanVoice(): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined
  return speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko'))
}
function speak(ko: string): void {
  const voice = koreanVoice()
  if (voice === undefined) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(ko)
  u.lang = 'ko-KR'
  u.voice = voice
  speechSynthesis.speak(u)
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => undefined)

// ── 吹き出し ──
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, content?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (content !== undefined) e.textContent = content
  return e
}
function addSystem(msg: string): void {
  log.append(el('div', 'sys', msg))
  scrollToEnd()
}
function scrollToEnd(): void {
  window.scrollTo({ top: document.body.scrollHeight })
}
function addMine(s: string): void {
  const row = el('div', 'row me')
  row.append(el('div', 'who', 'わたし'), el('div', 'bubble', s))
  log.append(row)
  scrollToEnd()
}
function addAi(name: string, reply: Pick<AiReply, 'reply_ko' | 'reply_ja' | 'corrections'>): void {
  const row = el('div', 'row')
  const ja = el('div', 'ja', reply.reply_ja)
  ja.hidden = true
  const tools = el('div', 'tools')
  const say = el('button', '', '▶ 読み上げ')
  const voice = koreanVoice()
  if (voice === undefined) {
    say.disabled = true
    say.title = 'この端末には韓国語の読み上げの声がありません'
  }
  say.addEventListener('click', () => speak(reply.reply_ko))
  const tr = el('button', '', '訳')
  tr.addEventListener('click', () => (ja.hidden = !ja.hidden))
  tools.append(say, tr)
  row.append(el('div', 'who', name), el('div', 'bubble', reply.reply_ko), tools, ja)
  for (const c of reply.corrections.filter(isRealCorrection)) {
    const fix = el('div', 'fix', `こう言うと自然：${c.corrected}`)
    if (c.explanation_ja) fix.append(el('small', '', c.explanation_ja))
    fix.append(el('small', '', 'AIによる提案です。誤りを含むことがあります'))
    row.append(fix)
  }
  log.append(row)
  scrollToEnd()
}

// ── 会話 ──
interface Session {
  scenario: Scenario
  model: string
  name: string
  system: string
  history: ChatTurn[]
}
let session: Session | null = null
/** モデルごとに、通った送り方の段（400 なら次の段へ） */
const modeIndex = new Map<string, number>()
let busy = false

function setBusy(b: boolean): void {
  busy = b
  sendButton.disabled = b || session === null
  text.disabled = session === null
  sendButton.textContent = b ? '考え中…' : '送る'
}

startButton.addEventListener('click', () => {
  const scenario = tc.scenarios.find((s) => s.id === sceneSelect.value)
  if (scenario === undefined) return
  if (keyInput.value.trim() === '') {
    addSystem('APIキーを入れてください')
    return
  }
  const ch = materials.characters.find((c) => c.id === scenario.scene.partner)
  const name = ch?.name?.korean ?? ch?.roleJa ?? scenario.scene.partner
  session = {
    scenario,
    model: modelSelect.value,
    name,
    system: buildSystemPrompt({ scene: scenario.scene, materials, goalJa: scenario.goalJa, aiFirstLine: scenario.aiFirstLine }),
    history: [],
  }
  log.replaceChildren()
  goalBox.textContent = `場面：${scenario.scene.contextJa}　ゴール：${scenario.goalJa}　モデル：${session.model}`
  addAi(name, { reply_ko: scenario.aiFirstLine, reply_ja: '（台本の最初のひとこと）', corrections: [] })
  setBusy(false)
  showStats()
  text.focus()
})
modelSelect.addEventListener('change', () => showStats())

/** 送る前の確かめ（AI の回数を使わない）。問題があれば日本語の知らせを返す */
export function precheck(s: string): string | null {
  const t = s.trim()
  if (t === '') return '何か書いてから送ってください'
  if (!/[가-힣ㄱ-ㅣ]/.test(t)) return '韓国語（ハングル）で書いてください'
  if (t.length > MAX_LENGTH) return `長すぎます（${MAX_LENGTH}文字まで）。短く分けて送ってください`
  return null
}

async function send(): Promise<void> {
  if (session === null || busy) return
  const input = text.value.trim()
  const problem = precheck(input)
  if (problem !== null) {
    addSystem(problem)
    return
  }
  const s = session
  text.value = ''
  addMine(input)
  setBusy(true)
  const turns: ChatTurn[] = [...s.history, { role: 'user', text: input }]
  const u = usage.get(s.model) ?? { sent: 0, ok: 0, ms: [] }
  usage.set(s.model, u)
  for (;;) {
    const i = modeIndex.get(s.model) ?? 0
    const mode = SEND_MODES[i]
    if (mode === undefined) {
      addSystem('このモデルは、どの送り方も受け付けませんでした')
      break
    }
    const result = await generate({
      apiKey: keyInput.value.trim(),
      model: s.model,
      system: s.system,
      turns,
      temperature: TEMPERATURE,
      responseSchema: mode.schema ? replySchema(true) : undefined,
      systemField: mode.systemField,
      thinkingConfig: mode.thinkingConfig,
      signal: AbortSignal.timeout(60_000),
    })
    u.sent++
    if (result.ok) {
      u.ok++
      u.ms.push(result.ms)
      const parsed = parseReply(result.text, true)
      if (parsed.ok) {
        addAi(s.name, parsed.reply)
        if (parsed.reply.goal_reached === true) addSystem('ゴールに着きました（goal_reached: true）。続けて話すこともできます')
      } else {
        // JSON として読めないときは、返事だけを出し、直しは出さない（AI_CONVERSATION.md「AIの出力形式」）
        addAi(s.name, { reply_ko: result.text, reply_ja: '（形式の誤りのため訳なし）', corrections: [] })
      }
      s.history = [...turns, { role: 'model', text: result.text }]
      showStats(result.ms)
      break
    }
    showStats()
    if (result.status === 400 && mode !== undefined) {
      modeIndex.set(s.model, i + 1)
      continue
    }
    if (result.status === 429) addSystem('このモデルで今日使える回数を使い切ったか、1分あたりの上限に当たりました（429）。少し待つか、ほかのモデルを選んでください。1日の回数は日本時間の17時に戻ります')
    else if (result.status === 400 || result.status === 401 || result.status === 403) addSystem(`キーかモデルの設定が受け付けられませんでした（${result.status}）`)
    else if (result.status === 0) addSystem('通信できませんでした（ネットにつながっているか確かめてください）')
    else addSystem(`うまく返事が来ませんでした（${result.status}）。もう一度送ってください`)
    break
  }
  setBusy(false)
  text.focus()
}

sendButton.addEventListener('click', () => void send())
text.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    void send()
  }
})

// ── 話す（使える環境だけボタンを出す） ──
interface RecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
}
type RecognitionCtor = new () => RecognitionLike
const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition
if (Recognition !== undefined) {
  micButton.hidden = false
  micButton.addEventListener('click', () => {
    if (session === null || busy) return
    const r = new Recognition()
    r.lang = 'ko-KR'
    r.interimResults = false
    r.maxAlternatives = 1
    micButton.disabled = true
    micButton.textContent = '🎤 聞いています…'
    r.onresult = (e) => {
      const heard = e.results[0]?.[0]?.transcript ?? ''
      text.value = heard
      text.focus()
    }
    r.onerror = (e) => addSystem(e.error === 'not-allowed' ? 'マイクが許可されていません' : `聞き取れませんでした（${e.error}）`)
    r.onend = () => {
      micButton.disabled = false
      micButton.textContent = '🎤 話す'
    }
    r.start()
  })
}

showStats()
