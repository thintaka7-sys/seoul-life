// AI会話の評価（Phase 7 区切り0）。使い方は docs/ai-eval/README.md。
//   npm run ai:eval                      4つのモデルに、まだ終わっていない分を送る（続きから）
//   npm run ai:eval -- --models gemma-4-31b-it   モデルを選ぶ（カンマ区切り）
//   npm run ai:eval -- --max 5           1モデルあたり送る件数の上限（試しに流すとき）
//   npm run ai:eval -- --models gemini-3.5-flash-lite --run 2   同じモデルをもう1回（記録は runs/<モデル>.run2.jsonl）
//   npm run ai:report                    記録から docs/ai-eval/results.md を作り直す（送らない）
// キーは .env.local の GEMINI_API_KEY（git に入らない）。キーは表示・記録しない。

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTestCases } from './cases.ts'
import { prepareItem } from './conversation.ts'
import { generate } from './gemini.ts'
import { buildMaterials, knownTextsUpTo, type DataFile } from './materials.ts'
import { DEFAULT_INTERVAL_MS, EVAL_MODELS, SEND_MODES, TEMPERATURE, pacificDate } from './models.ts'
import { replySchema } from './prompt.ts'
import { lastSuccess, parseRecords, pendingItems, type RunRecord } from './records.ts'
import { renderReport, type LimitsNote } from './report.ts'
import type { ScoreOverride } from './score.ts'
import { KnownWords } from './unknownWords.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const DATA_DIR = join(ROOT, 'src', 'data')
const EVAL_DIR = join(ROOT, 'docs', 'ai-eval')
const RUNS_DIR = join(EVAL_DIR, 'runs')

/** 混雑（5xx）・時間切れのときに、同じ文を送り直す回数 */
const MAX_RETRIES = 5

const write = (text: string) => process.stdout.write(Buffer.from(`${text}\n`, 'utf8'))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function readDataFiles(): DataFile[] {
  const files: DataFile[] = []
  for (const folder of readdirSync(DATA_DIR).sort()) {
    const dir = join(DATA_DIR, folder)
    if (!statSync(dir).isDirectory()) continue
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      files.push({ folder, file, json: JSON.parse(readFileSync(join(dir, file), 'utf8')) as unknown })
    }
  }
  return files
}

/** 1回目は runs/<モデル>.jsonl、2回目からは runs/<モデル>.run2.jsonl（同じモデルをもう1回流して、ぶれと混雑を見る） */
function runsFile(model: string, run = 1): string {
  return join(RUNS_DIR, run > 1 ? `${model}.run${run}.jsonl` : `${model}.jsonl`)
}

function readRuns(model: string, run = 1): RunRecord[] {
  const f = runsFile(model, run)
  return existsSync(f) ? parseRecords(readFileSync(f, 'utf8')) : []
}

/** 流した回（1回目と、ファイルがある2回目以降） */
function runsOf(model: string): number[] {
  const runs = [1]
  for (let n = 2; n <= 9; n++) if (existsSync(runsFile(model, n))) runs.push(n)
  return runs
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const testCases = parseTestCases(JSON.parse(readFileSync(join(EVAL_DIR, 'test-cases.json'), 'utf8')) as unknown)
const dataFiles = readDataFiles()
const materials = buildMaterials(dataFiles, JSON.parse(readFileSync(join(DATA_DIR, 'characters', 'characters.json'), 'utf8')) as unknown, readFileSync(join(ROOT, 'docs', 'CONTENT_STYLE.md'), 'utf8'))

function report(): void {
  const knownCache = new Map<number, KnownWords>()
  const known = (chapter: number) => {
    let k = knownCache.get(chapter)
    if (k === undefined) {
      k = new KnownWords(knownTextsUpTo(dataFiles, chapter))
      knownCache.set(chapter, k)
    }
    return k
  }
  const limitsPath = join(EVAL_DIR, 'limits.json')
  const limits = existsSync(limitsPath) ? (JSON.parse(readFileSync(limitsPath, 'utf8')) as LimitsNote) : undefined
  const notesPath = join(EVAL_DIR, 'notes.json')
  const notes = existsSync(notesPath) ? (JSON.parse(readFileSync(notesPath, 'utf8')) as Record<string, string>) : {}
  const overridesPath = join(EVAL_DIR, 'scoring-overrides.json')
  const overrides = existsSync(overridesPath) ? (JSON.parse(readFileSync(overridesPath, 'utf8')) as { overrides: ScoreOverride[] }).overrides : []
  const md = renderReport({
    testCases,
    models: EVAL_MODELS.flatMap((m) => runsOf(m.id).map((run) => ({ model: m, records: readRuns(m.id, run), run }))),
    overrides,
    known,
    limits,
    notes,
    temperature: TEMPERATURE,
    partnerName: (id) => {
      const c = materials.characters.find((x) => x.id === id)
      return c?.name?.korean ?? c?.roleJa ?? id
    },
  })
  writeFileSync(join(EVAL_DIR, 'results.md'), md, 'utf8')
  write(`docs/ai-eval/results.md を書きました`)
}

async function runModel(modelId: string, run: number, apiKey: string, max: number, interval: number): Promise<'done' | 'rateLimited' | 'stopped'> {
  mkdirSync(RUNS_DIR, { recursive: true })
  const records = readRuns(modelId, run)
  // 前に通った送り方の段から始める（400 で落ちた段を毎回試さない）
  const lastMode = [...records].reverse().find((r) => r.ok)?.mode
  let modeIndex = Math.max(0, SEND_MODES.findIndex((m) => m.name === lastMode))
  let sent = 0
  let lastStart = 0
  for (;;) {
    const all = readRuns(modelId, run)
    const pending = pendingItems(testCases, all)
    if (pending.length === 0) return 'done'
    if (sent >= max) return 'stopped'
    const done = lastSuccess(all)
    const item = pending.find((i) => prepareItem(testCases, i, materials, done) !== null)
    if (item === undefined) return 'stopped'
    const prepared = prepareItem(testCases, item, materials, done)
    if (prepared === null) return 'stopped'

    let attempts = 0
    for (;;) {
      const mode = SEND_MODES[modeIndex]
      if (mode === undefined) {
        write(`  ${modelId}: どの送り方も受け付けられませんでした。止めます`)
        return 'stopped'
      }
      const wait = lastStart + interval - Date.now()
      if (wait > 0) await sleep(wait)
      lastStart = Date.now()
      const result = await generate({
        apiKey,
        model: modelId,
        system: prepared.system,
        turns: prepared.turns,
        temperature: TEMPERATURE,
        responseSchema: mode.schema ? replySchema(prepared.withGoal) : undefined,
        systemField: mode.systemField,
        thinkingConfig: mode.thinkingConfig,
        signal: AbortSignal.timeout(120_000),
      })
      sent++
      const now = new Date()
      const rec: RunRecord = { key: item.key, model: modelId, mode: mode.name, at: now.toISOString(), ptDate: pacificDate(now), ms: result.ms, ok: result.ok }
      if (result.ok) rec.raw = result.text
      else {
        rec.status = result.status
        rec.error = result.message
      }
      appendFileSync(runsFile(modelId, run), `${JSON.stringify(rec)}\n`, 'utf8')
      if (result.ok) {
        write(`  ${modelId} ${item.key} OK ${(result.ms / 1000).toFixed(1)}秒（${mode.name}）`)
        break
      }
      write(`  ${modelId} ${item.key} NG ${result.message}`)
      if (result.status === 429) return 'rateLimited'
      if (result.status === 400) {
        // 受け付けない設定 → 次の段で送り直す（同じ文）
        modeIndex++
        continue
      }
      if (result.status === 401 || result.status === 403 || result.status === 404) return 'stopped'
      // 混雑（5xx）・時間切れ → 30秒・60秒…と間をのばして5回まで送り直す（2026-12-17、503 が多かったため）
      attempts++
      if (attempts > MAX_RETRIES) return 'stopped'
      await sleep(30_000 * attempts)
    }
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--report-only')) {
    report()
    return
  }
  const apiKey = process.env.GEMINI_API_KEY ?? ''
  if (apiKey === '') {
    write('GEMINI_API_KEY がありません。リポジトリの一番上の .env.local に GEMINI_API_KEY=… を書いてください（docs/ai-eval/README.md）。')
    process.exitCode = 1
    return
  }
  const selected = arg('--models')?.split(',') ?? EVAL_MODELS.map((m) => m.id)
  const max = Number(arg('--max') ?? Infinity)
  const interval = Number(arg('--interval') ?? DEFAULT_INTERVAL_MS)
  const run = Number(arg('--run') ?? 1)
  for (const id of selected) {
    const runText = run > 1 ? `${run}回目・` : ''
    write(`${id}：${runText}始めます（まだの分 ${pendingItems(testCases, readRuns(id, run)).length} 件）`)
    const r = await runModel(id, run, apiKey, max, interval)
    const left = pendingItems(testCases, readRuns(id, run)).length
    const msg = { done: '全部終わりました', rateLimited: '回数の上限（429）に当たったので止めました。次の日（太平洋時間の0時を過ぎてから）に同じコマンドで続きから流せます', stopped: '止めました' }[r]
    write(`${id}：${msg}（残り ${left} 件）`)
  }
  report()
}

await main()
