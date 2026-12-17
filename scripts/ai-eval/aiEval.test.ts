// AI会話の評価スクリプト（Phase 7 区切り0）の単体テスト：評価データの読み取り・返事の読み取り・採点・
// 教材にない言葉の目安・続きから流すときの「終わった分」・指示の組み立て。API には送らない。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { focusTarget, parseTestCases, validateTestCases } from './cases.ts'
import { prepareItem } from './conversation.ts'
import { buildRequestBody, extractText } from './gemini.ts'
import { buildMaterials, chapterOf, hangulStrings, knownTextsUpTo, type DataFile } from './materials.ts'
import { pacificDate } from './models.ts'
import { buildSystemPrompt, parseStyleTable, replySchema, styleFor } from './prompt.ts'
import { parseReply, sentenceCount } from './reply.ts'
import { allItems, lastSuccess, parseRecords, pendingItems, retryStats, usageByDate, usageByJstHour, type RunRecord } from './records.ts'
import { renderReport, tally } from './report.ts'
import { applyOverride, correctedCandidates, scoreCorrect, scoreError } from './score.ts'
import { KnownWords, toJamo, words } from './unknownWords.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const raw = JSON.parse(readFileSync(join(ROOT, 'docs', 'ai-eval', 'test-cases.json'), 'utf8')) as unknown
const tc = parseTestCases(raw)
const styleMd = readFileSync(join(ROOT, 'docs', 'CONTENT_STYLE.md'), 'utf8')
const characters = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'characters', 'characters.json'), 'utf8')) as unknown

const c = (original: string, corrected: string) => ({ original, corrected, explanation_ja: '' })

describe('評価データ（docs/ai-eval/test-cases.json）', () => {
  it('形が正しく、20文（正しい文10・間違いの文10）と台本3本がある', () => {
    expect(validateTestCases(raw)).toEqual([])
    expect(tc.cases.filter((x) => x.kind === 'correct')).toHaveLength(10)
    expect(tc.cases.filter((x) => x.kind === 'error')).toHaveLength(10)
    expect(tc.scenarios).toHaveLength(3)
  })

  it('間違いの文の focus から直した形を取り出せる', () => {
    for (const x of [...tc.cases, ...tc.scenarios.flatMap((s) => s.turns)]) {
      if (x.kind === 'error') expect(focusTarget(x.focus ?? ''), x.input).not.toBeNull()
    }
    expect(focusTarget('떡볶이가 → 떡볶이를（丁寧語のままでよい）')).toBe('떡볶이를')
  })

  it('欠けた項目・重複した ID・error の expected の欠けを見つける', () => {
    const bad = {
      version: 1,
      cases: [
        { id: 'a', kind: 'error', input: 'x', japanese: 'x', source: 's', scene: { chapter: 1, location: 'l', partner: 'p', register: 'polite', contextJa: 'c' } },
        { id: 'a', kind: 'correct', input: 'x', japanese: 'x', source: 's', scene: { chapter: 0, location: 'l', partner: 'p', register: 'formal', contextJa: 'c' } },
      ],
      scenarios: [{ id: 's', titleJa: 't', goalJa: 'g', aiFirstLine: 'a', scene: { chapter: 1, location: 'l', partner: 'p', register: 'polite', contextJa: 'c' }, turns: [] }],
    }
    const errors = validateTestCases(bad)
    expect(errors.some((e) => e.includes('expected'))).toBe(true)
    expect(errors.some((e) => e.includes('重複'))).toBe(true)
    expect(errors.some((e) => e.includes('chapter'))).toBe(true)
    expect(errors.some((e) => e.includes('register'))).toBe(true)
    expect(errors.some((e) => e.includes('turns'))).toBe(true)
    expect(() => parseTestCases(bad)).toThrow()
  })

  it('場面の相手は、どれも話し方（CONTENT_STYLE 2章）が見つかる', () => {
    const m = buildMaterials([], characters, styleMd)
    for (const s of [...tc.cases, ...tc.scenarios].map((x) => x.scene)) expect(styleFor(s.partner, m.characters, m.styleRows), s.partner).toBeDefined()
  })
})

describe('返事の読み取り', () => {
  const ok = '{"reply_ko":"한 잔이요?","reply_ja":"1杯ですか？","corrections":[{"original":"하나 잔","corrected":"한 잔","explanation_ja":"単位の前は 한"}]}'
  it('そのまま JSON として読めるものは strict', () => {
    const r = parseReply(ok)
    expect(r.ok && r.strict).toBe(true)
    if (r.ok) expect(r.reply.corrections[0]?.corrected).toBe('한 잔')
  })
  it('```json で囲まれたものは取り出して読むが strict ではない', () => {
    const r = parseReply(`\`\`\`json\n${ok}\n\`\`\``)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.strict).toBe(false)
  })
  it('形が違うもの・JSON でないものは読めない', () => {
    expect(parseReply('{"reply_ko":"안녕"}').ok).toBe(false)
    expect(parseReply('안녕하세요!').ok).toBe(false)
    expect(parseReply('{"reply_ko":"a","reply_ja":"b","corrections":[1]}').ok).toBe(false)
  })
  it('台本では goal_reached を読む。ないときは読めるが strict ではない', () => {
    const r = parseReply('{"reply_ko":"좋아!","reply_ja":"いいね！","corrections":[],"goal_reached":true}', true)
    expect(r.ok && r.strict && r.reply.goal_reached).toBe(true)
    const r2 = parseReply('{"reply_ko":"좋아!","reply_ja":"いいね！","corrections":[]}', true)
    expect(r2.ok && !r2.strict).toBe(true)
  })
  it('文の数を数える', () => {
    expect(sentenceCount('네, 알겠습니다. 아이스로 드릴까요?')).toBe(2)
    expect(sentenceCount('좋아! 같이 가자! 뭐 먹을까?')).toBe(3)
    expect(sentenceCount('한 잔이요')).toBe(1)
  })
})

describe('採点', () => {
  it('正しい文：直しがあれば誤って訂正。何も変えていない直しは数えない', () => {
    expect(scoreCorrect([])).toEqual({ kind: 'ok', emptyCorrections: 0 })
    expect(scoreCorrect([c('다시 한번', '다시 한 번')])).toMatchObject({ kind: 'falseCorrection', count: 1 })
    expect(scoreCorrect([c('네, 아이스로 주세요.', '네 아이스로 주세요')])).toEqual({ kind: 'ok', emptyCorrections: 1 })
  })
  it('間違いの文：文全体を返しても、部分だけ返しても、教材の元の文と同じなら正しく指摘', () => {
    const exp = ['저는 일본 사람이에요.', '전 일본 사람이에요.']
    expect(scoreError('저은 일본 사람이에요.', exp, '저은 → 저는', [c('저은 일본 사람이에요.', '저는 일본 사람이에요')])).toMatchObject({ kind: 'fixed' })
    expect(scoreError('저은 일본 사람이에요.', exp, '저은 → 저는', [c('저은', '저는')])).toMatchObject({ kind: 'fixed' })
  })
  it('間違えた所は直したが、ほかも変えたら部分的に指摘', () => {
    const v = scoreError('저는 떡볶이가 좋아해요.', ['저는 떡볶이를 좋아해요.'], '떡볶이가 → 떡볶이를（丁寧語のままでよい）', [c('저는 떡볶이가 좋아해요.', '나는 떡볶이를 좋아해.')])
    expect(v).toEqual({ kind: 'partial', candidate: '나는 떡볶이를 좋아해.', otherChanges: true })
  })
  it('ほかの所だけ直したら直し違い、直しがなければ見逃し', () => {
    expect(scoreError('어제 친구를 만나요.', ['어제 친구를 만났어요.'], '만나요 → 만났어요', [c('친구를', '친구랑')])).toEqual({ kind: 'wrongFix' })
    expect(scoreError('어제 친구를 만나요.', ['어제 친구를 만났어요.'], '만나요 → 만났어요', [])).toEqual({ kind: 'missed' })
  })
  it('直しの候補：入力の中の original を置き換えた文も候補にする', () => {
    expect(correctedCandidates('커피 둘 잔 주세요.', [c('둘 잔', '두 잔')])).toEqual(['두 잔', '커피 두 잔 주세요.'])
  })
})

describe('教材にない言葉の目安', () => {
  const known = new KnownWords(['저는 일본 사람이에요.', '친구를 만나요.', '떡볶이 먹고 싶어요.', '사이'])
  it('字母に分ける', () => {
    expect(toJamo('만나')).toBe('ㅁㅏㄴㄴㅏ')
    expect(words('"안녕! 배고파?"')).toEqual(['안녕', '배고파'])
  })
  it('助詞・語尾が付いた形や活用した形は知っている言葉とみなす', () => {
    expect(known.isKnown('떡볶이를')).toBe(true)
    expect(known.isKnown('만났어요')).toBe(true)
    expect(known.isKnown('친구랑')).toBe(true)
  })
  it('先頭の字母が少ししか合わない言葉は教材にない', () => {
    expect(known.unknownIn('사이즈는 뭐로 드릴까요?')).toEqual(['사이즈는', '뭐로', '드릴까요'])
  })
})

describe('教材の材料', () => {
  it('ファイル名から章を取る。home.json は章なし', () => {
    expect(chapterOf('ch03_cafe.json')).toBe(3)
    expect(chapterOf('home.json')).toBeNull()
  })
  it('その章までの単語・文法と、韓国語の文だけを集める', () => {
    const files: DataFile[] = [
      { folder: 'vocabulary', file: 'ch01.json', json: [{ korean: '네', japanese: 'はい' }] },
      { folder: 'vocabulary', file: 'ch05.json', json: [{ korean: '공원', japanese: '公園' }] },
      { folder: 'vocabulary', file: 'home.json', json: [{ korean: '벽시계', japanese: '壁かけ時計' }] },
      { folder: 'grammar', file: 'ch02.json', json: [{ title: '은 / 는', examples: [{ korean: '저는 학생이에요.' }] }] },
      { folder: 'columns', file: 'ch01.json', json: [{ body: '김치' }] },
    ]
    const m = buildMaterials(files, characters, styleMd)
    expect(m.vocab.map((v) => v.korean)).toEqual(['네', '공원'])
    expect(m.grammar).toEqual([{ chapter: 2, title: '은 / 는', example: '저는 학생이에요.' }])
    expect(knownTextsUpTo(files, 2)).toEqual(['네', '은 / 는', '저는 학생이에요.'])
    expect(hangulStrings({ a: ['x', '가'], b: { c: '나다' } })).toEqual(['가', '나다'])
  })
  it('指示には、場面・ゴール・最初のひとこと・その章までの単語・直しの決まりが入る', () => {
    const files: DataFile[] = [
      { folder: 'vocabulary', file: 'ch03_cafe.json', json: [{ korean: '커피', japanese: 'コーヒー' }] },
      { folder: 'vocabulary', file: 'ch07_market.json', json: [{ korean: '떡볶이', japanese: 'トッポッキ' }] },
    ]
    const m = buildMaterials(files, characters, styleMd)
    const s = tc.scenarios[0]
    if (s === undefined) throw new Error('台本がない')
    const p = buildSystemPrompt({ scene: s.scene, materials: m, goalJa: s.goalJa, aiFirstLine: s.aiFirstLine })
    expect(p).toContain('한지훈')
    expect(p).toContain(s.goalJa)
    expect(p).toContain(s.aiFirstLine)
    expect(p).toContain('커피（コーヒー）')
    expect(p).not.toContain('떡볶이')
    expect(p).toContain('誤りがなければ corrections は空の配列')
    expect(p).toContain('丁寧さの違い')
    expect(p).toContain('goal_reached')
    const banmal = buildSystemPrompt({ scene: { chapter: 7, location: 'market', partner: 'friend', register: 'banmal', contextJa: 'x' }, materials: m })
    expect(banmal).toContain('タメ口（반말）で話す関係')
    expect(banmal).not.toContain('goal_reached')
  })
  it('CONTENT_STYLE 2章の表を読む', () => {
    const rows = parseStyleTable(styleMd)
    expect(rows.some((r) => r.label.includes('（friend）'))).toBe(true)
    expect(rows.some((r) => r.label === '話す人')).toBe(false)
  })
})

describe('記録と続きから流す', () => {
  const rec = (key: string, ok: boolean, extra: Partial<RunRecord> = {}): RunRecord => ({
    key,
    model: 'm',
    mode: 'x',
    at: '2026-12-17T00:00:00Z',
    ptDate: '2026-12-16',
    ms: 1000,
    ok,
    ...(ok ? { raw: '{"reply_ko":"네","reply_ja":"はい","corrections":[],"goal_reached":false}' } : {}),
    ...extra,
  })
  it('送る順番は20文のあと台本（往復の順）', () => {
    const items = allItems(tc)
    expect(items).toHaveLength(20 + 14)
    expect(items[20]?.key).toBe('eval_s01#0')
  })
  it('成功した分は飛ばし、失敗（429 など）は続きで送り直す', () => {
    const records = [rec('eval_c01', true), rec('eval_c02', false, { status: 429 })]
    const pending = pendingItems(tc, records)
    expect(pending[0]?.key).toBe('eval_c02')
    expect(pending).toHaveLength(33)
  })
  it('台本の往復は、前の往復の返事を履歴に入れる。前が終わっていなければ送らない', () => {
    const m = buildMaterials([], characters, styleMd)
    const done = lastSuccess([rec('eval_s01#0', true)])
    const second = prepareItem(tc, { key: 'eval_s01#1', type: 'turn', caseId: 'eval_s01', turn: 1 }, m, done)
    expect(second?.turns.map((t) => t.role)).toEqual(['user', 'model', 'user'])
    expect(second?.turns[2]?.text).toBe('아메리카노 하나 잔 주세요.')
    expect(prepareItem(tc, { key: 'eval_s01#2', type: 'turn', caseId: 'eval_s01', turn: 2 }, m, done)).toBeNull()
  })
  it('壊れた行は読み飛ばし、日付ごとに回数を数える', () => {
    const lines = `${JSON.stringify(rec('a', true))}\n{"key":\n${JSON.stringify(rec('b', false, { status: 429 }))}\n`
    const records = parseRecords(lines)
    expect(records).toHaveLength(2)
    expect(usageByDate([...records, rec('c', false, { status: 503 })])).toEqual([{ ptDate: '2026-12-16', sent: 3, ok: 1, rateLimited: 1, unavailable: 1 }])
  })
  it('太平洋時間の日付で数える', () => {
    expect(pacificDate(new Date('2026-12-17T07:59:00Z'))).toBe('2026-12-16')
    expect(pacificDate(new Date('2026-12-17T08:01:00Z'))).toBe('2026-12-17')
  })
})

describe('送る形と結果の表', () => {
  it('system の欄を使えないモデルは、最初の文の前に指示を入れる', () => {
    const body = buildRequestBody({ system: 'SYS', turns: [{ role: 'user', text: 'hi' }], temperature: 0.4, systemField: false })
    expect(body.systemInstruction).toBeUndefined()
    expect(JSON.stringify(body.contents)).toContain('SYS')
    const withSchema = buildRequestBody({ system: 'SYS', turns: [{ role: 'user', text: 'hi' }], temperature: 0.4, systemField: true, responseSchema: replySchema(true) })
    expect(withSchema.systemInstruction).toEqual({ parts: [{ text: 'SYS' }] })
    expect(JSON.stringify(withSchema.generationConfig)).toContain('goal_reached')
  })
  it('返事の本文から考えた内容（thought）を除く', () => {
    expect(extractText({ candidates: [{ content: { parts: [{ text: 'think', thought: true }, { text: '{"a":1}' }] } }] })).toBe('{"a":1}')
    expect(extractText({})).toBeNull()
  })
  it('結果の表を作る（記録がなくても作れる）', () => {
    const md = renderReport({
      testCases: tc,
      models: [{ model: { id: 'm', label: 'M', family: 'Flash' }, records: [] }],
      known: () => new KnownWords([]),
      notes: {},
      temperature: 0.4,
      partnerName: (id) => id,
    })
    expect(md).toContain('| M（`m`） | 0/20 |')
    expect(md).toContain('### eval_s01')
    const t = tally([{ kind: 'correct', r: { key: 'x', strict: true, unknown: [] } }])
    expect(t.done).toBe(0)
  })
})

describe('2回目の評価で足したもの', () => {
  const rec = (key: string, at: string, ok: boolean, status?: number): RunRecord => ({ key, model: 'm', mode: 'x', at, ptDate: '2026-12-17', ms: 1, ok, ...(status === undefined ? {} : { status }), ...(ok ? { raw: '{}' } : {}) })
  it('日本時間の1時間ごとに、混雑・時間切れ・429 を数える', () => {
    const hours = usageByJstHour([rec('a', '2026-12-16T15:10:00Z', false, 503), rec('a', '2026-12-16T15:40:00Z', true), rec('b', '2026-12-16T16:05:00Z', false, 0), rec('b', '2026-12-16T16:06:00Z', false, 429)])
    expect(hours).toEqual([
      { slot: '2026-12-17 00時', sent: 2, ok: 1, rateLimited: 0, unavailable: 1, timeout: 0 },
      { slot: '2026-12-17 01時', sent: 2, ok: 0, rateLimited: 1, unavailable: 0, timeout: 1 },
    ])
  })
  it('返事が来るまでに送った回数を数える（400 は数えない）', () => {
    const s = retryStats([rec('a', '2026-12-17T00:00:00Z', false, 400), rec('a', '2026-12-17T00:00:01Z', true), rec('b', '2026-12-17T00:00:02Z', false, 503), rec('b', '2026-12-17T00:00:03Z', false, 503), rec('b', '2026-12-17T00:00:04Z', true), rec('c', '2026-12-17T00:00:05Z', false, 0)])
    expect(s).toEqual({ items: 3, firstOk: 1, laterOk: 1, failed: 1, maxSends: 3 })
  })
  it('採点の手直し：認めた直しなら「直し違い」を「部分的に指摘」にする（ほかの文・ほかの直しは変えない）', () => {
    const o = [{ key: 'eval_e09', corrected: '주말에는 운동을 안 해요.', verdict: 'partial' as const, reasonJa: '' }]
    const fix = [c('주말에는 안 운동해요.', '주말에는 운동을 안 해요')]
    expect(applyOverride({ kind: 'wrongFix' }, 'eval_e09', fix, o)).toEqual({ kind: 'partial', candidate: '주말에는 운동을 안 해요', otherChanges: false })
    expect(applyOverride({ kind: 'wrongFix' }, 'eval_e08', fix, o).kind).toBe('wrongFix')
    expect(applyOverride({ kind: 'wrongFix' }, 'eval_e09', [c('주말에는 안 운동해요.', '주말에는 운동 해요')], o).kind).toBe('wrongFix')
  })
  it('2回目は表に別の行で出し、所見のキーを分ける', () => {
    const md = renderReport({
      testCases: tc,
      models: [
        { model: { id: 'm', label: 'M', family: 'Flash' }, records: [], run: 1 },
        { model: { id: 'm', label: 'M', family: 'Flash' }, records: [], run: 2 },
      ],
      known: () => new KnownWords([]),
      notes: {},
      temperature: 0.4,
      partnerName: (id) => id,
    })
    expect(md).toContain('| M（2回目）（`m`） | 0/20 |')
    expect(md).toContain('3-2. 時間帯ごとの混雑')
  })
  it('途中で止めたモデルは、表に「途中まで」と理由を出す', () => {
    const md = renderReport({
      testCases: tc,
      models: [{ model: { id: 'm', label: 'M', family: 'Gemma' }, records: [] }],
      known: () => new KnownWords([]),
      notes: { 'm|_status': '打ち切り' },
      temperature: 0.4,
      partnerName: (id) => id,
    })
    expect(md).toContain('| M（`m`） | 0/20（途中まで） |')
    expect(md).toContain('- M：打ち切り')
  })
})
