// 評価データ（docs/ai-eval/test-cases.json）の型と読み取り。
// 教材担当が作ったデータなので、形が崩れていたら評価を始める前に止める（エラーの一覧を返す）。

export type Register = 'polite' | 'banmal'

export interface Scene {
  chapter: number
  location: string
  partner: string
  register: Register
  contextJa: string
}

export interface EvalCase {
  id: string
  kind: 'correct' | 'error'
  input: string
  japanese: string
  scene: Scene
  source: string
  /** kind: error のときだけ。教材の元の文（どれかと同じなら「正しく指摘」） */
  expected?: string[]
  /** kind: error のときだけ。「A → B」の形（B を直していれば「部分的に指摘」） */
  focus?: string
  watchJa?: string
  whyJa?: string
  stumbling?: string
}

export interface ScenarioTurn {
  input: string
  kind: 'correct' | 'error'
  source: string
  expected?: string[]
  focus?: string
}

export interface Scenario {
  id: string
  titleJa: string
  scene: Scene
  goalJa: string
  aiFirstLine: string
  aiFirstLineSource: string
  turns: ScenarioTurn[]
  watchJa: string[]
}

export interface TestCases {
  version: number
  scoringJa: string[]
  cases: EvalCase[]
  scenarios: Scenario[]
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(isStr)

function checkScene(v: unknown, where: string, errors: string[]): void {
  if (!isObj(v)) {
    errors.push(`${where}: scene がない`)
    return
  }
  if (typeof v.chapter !== 'number' || !Number.isInteger(v.chapter) || v.chapter < 1) errors.push(`${where}: scene.chapter が正しくない`)
  for (const k of ['location', 'partner', 'contextJa'] as const) if (!isStr(v[k])) errors.push(`${where}: scene.${k} がない`)
  if (v.register !== 'polite' && v.register !== 'banmal') errors.push(`${where}: scene.register は polite か banmal`)
}

/** kind: error には expected と focus（「A → B」）が要る。kind: correct には要らない */
function checkKind(v: Obj, where: string, errors: string[]): void {
  if (v.kind !== 'correct' && v.kind !== 'error') {
    errors.push(`${where}: kind は correct か error`)
    return
  }
  if (v.kind === 'error') {
    if (!isStrArr(v.expected)) errors.push(`${where}: kind: error に expected がない`)
    if (!isStr(v.focus) || !v.focus.includes('→')) errors.push(`${where}: kind: error の focus は「A → B」の形`)
  }
}

export function validateTestCases(json: unknown): string[] {
  const errors: string[] = []
  if (!isObj(json)) return ['一番上がオブジェクトではない']
  if (typeof json.version !== 'number') errors.push('version がない')
  if (!Array.isArray(json.cases)) errors.push('cases がない')
  if (!Array.isArray(json.scenarios)) errors.push('scenarios がない')
  const ids = new Set<string>()
  const addId = (id: unknown, where: string) => {
    if (!isStr(id)) errors.push(`${where}: id がない`)
    else if (ids.has(id)) errors.push(`${where}: id「${id}」が重複している`)
    else ids.add(id)
  }
  ;(Array.isArray(json.cases) ? json.cases : []).forEach((c: unknown, i: number) => {
    const where = `cases[${i}]`
    if (!isObj(c)) return void errors.push(`${where}: オブジェクトではない`)
    addId(c.id, where)
    for (const k of ['input', 'japanese', 'source'] as const) if (!isStr(c[k])) errors.push(`${where}: ${k} がない`)
    checkKind(c, where, errors)
    checkScene(c.scene, where, errors)
  })
  ;(Array.isArray(json.scenarios) ? json.scenarios : []).forEach((s: unknown, i: number) => {
    const where = `scenarios[${i}]`
    if (!isObj(s)) return void errors.push(`${where}: オブジェクトではない`)
    addId(s.id, where)
    for (const k of ['titleJa', 'goalJa', 'aiFirstLine'] as const) if (!isStr(s[k])) errors.push(`${where}: ${k} がない`)
    checkScene(s.scene, where, errors)
    if (!Array.isArray(s.turns) || s.turns.length === 0) errors.push(`${where}: turns がない`)
    else
      s.turns.forEach((t: unknown, j: number) => {
        const tw = `${where}.turns[${j}]`
        if (!isObj(t)) return void errors.push(`${tw}: オブジェクトではない`)
        if (!isStr(t.input)) errors.push(`${tw}: input がない`)
        checkKind(t, tw, errors)
      })
  })
  return errors
}

export function parseTestCases(json: unknown): TestCases {
  const errors = validateTestCases(json)
  if (errors.length > 0) throw new Error(`評価データの形が正しくありません：\n- ${errors.join('\n- ')}`)
  const j = json as Obj
  return {
    version: j.version as number,
    scoringJa: Array.isArray(j.scoringJa) ? (j.scoringJa as unknown[]).filter(isStr) : [],
    cases: j.cases as EvalCase[],
    scenarios: (j.scenarios as Scenario[]).map((s) => ({ ...s, watchJa: Array.isArray(s.watchJa) ? s.watchJa : [] })),
  }
}

/** 「A → B（注）」から B を取り出す（括弧の注は除く） */
export function focusTarget(focus: string): string | null {
  const parts = focus.split('→')
  const b = parts[1]
  if (parts.length !== 2 || b === undefined) return null
  const target = b.replace(/[（(].*?[）)]/g, '').trim()
  return target === '' ? null : target
}
