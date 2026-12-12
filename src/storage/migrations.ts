// セーブデータのバージョン移行。
// MIGRATIONS[n] は「バージョン n のデータ」を「バージョン n+1 のデータ」に変換する。
// 形式を変えるたびに1つずつ追加し、古いものは消さない（何世代前のデータからでも順に移行できるようにする）。

import { addDays, localDate } from '../learning/review/dates'

export type SaveObject = Record<string, unknown>
export type Migration = (data: SaveObject) => SaveObject
export type MigrationTable = Readonly<Record<number, Migration>>

function isObj(v: unknown): v is SaveObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 本番の移行表 */
export const MIGRATIONS: MigrationTable = {
  // v1（Phase 0）→ v2（Phase 1）：いた場所だけを引き継ぎ、進行・学習記録・経験値は空から始める
  1: (d) => {
    const progress = isObj(d['progress']) ? d['progress'] : {}
    return {
      version: 2,
      createdAt: d['createdAt'],
      updatedAt: d['updatedAt'],
      progress: {
        currentLocationId: progress['currentLocationId'] ?? null,
        completedEvents: [],
        activeEvent: null,
      },
      learning: { words: {}, grammar: {}, conversations: {} },
      stats: { xp: 0 },
    }
  },
  // v2（Phase 1）→ v3（Phase 1.5）：会話の記録を往復ごとにする。
  // Phase 1 の会話はすべて1往復なので、「会話ID」の記録を「会話ID#0」に移す。ほかはそのまま
  2: (d) => {
    const learning = isObj(d['learning']) ? d['learning'] : {}
    const old = isObj(learning['conversations']) ? learning['conversations'] : {}
    const conversations: SaveObject = {}
    for (const [key, record] of Object.entries(old)) conversations[key.includes('#') ? key : `${key}#0`] = record
    return { ...d, version: 3, learning: { ...learning, conversations } }
  },
  // v3（Phase 1.5）→ v4（Phase 2）：ハングルのレッスンとリスニングの記録を空で足す。ほかはそのまま
  3: (d) => {
    const learning = isObj(d['learning']) ? d['learning'] : {}
    return { ...d, version: 4, learning: { ...learning, hangul: {}, listening: {} } }
  },
  // v4（Phase 2）→ v5（Phase 2.5）：復習・ドリル・章末テストの記録と、スタンプを足す。
  // それまでに覚えた単語・文法と、正解した会話の往復を、覚えた日の翌日から復習に出す（計画 Q4）。
  // 往復の記録には日時がないので、最後に保存した日の翌日にする。1日の上限があるので、一度に出すぎることはない
  4: (d) => {
    const learning = isObj(d['learning']) ? d['learning'] : {}
    const review: SaveObject = {}
    const fresh = (learnedAt: unknown) => ({ stage: 0, due: addDays(localDate(typeof learnedAt === 'string' ? learnedAt : String(d['updatedAt'])), 1), correct: 0, wrong: 0, lastAt: null })
    for (const [kind, field] of [
      ['word', 'words'],
      ['grammar', 'grammar'],
    ] as const) {
      const records = isObj(learning[field]) ? learning[field] : {}
      for (const [id, record] of Object.entries(records)) review[`${kind}:${id}`] = fresh(isObj(record) ? record['learnedAt'] : undefined)
    }
    const turns = isObj(learning['conversations']) ? learning['conversations'] : {}
    for (const [key, record] of Object.entries(turns)) {
      if (isObj(record) && (record['choice'] === true || record['write'] === true)) review[`turn:${key}`] = fresh(undefined)
    }
    return { ...d, version: 5, learning: { ...learning, review, drills: {}, tests: {} }, daily: { stamps: [] } }
  },
  // v5（Phase 2.5）→ v6（Phase 3）：物語を「1日目」から章立てに組み直したので、物語の進み具合（終えたイベント・途中のイベント・いた場所）だけを
  // 最初からにする。覚えた単語・復習・スタンプ・経験値はそのまま（計画 Q5）。物語を進めていたときは、一度だけお知らせを出す。
  // おはなし・見かけた単語・読み物・注文・形が変わる言葉の記録を空で足す
  5: (d) => {
    const progress = isObj(d['progress']) ? d['progress'] : {}
    const learning = isObj(d['learning']) ? d['learning'] : {}
    const completed = progress['completedEvents']
    const loc = progress['currentLocationId']
    const added = { storiesSeen: {}, notices: [] }
    // 形の崩れた進み具合は直さずに残す（読み込みの検証で「壊れたデータ」として扱い、元のデータを退避するため）
    if (!Array.isArray(completed) || !(loc === null || typeof loc === 'string')) {
      return { ...d, version: 6, progress: { ...progress, ...added }, learning: { ...learning, seen: {}, readings: {}, orders: {}, forms: {} } }
    }
    const played = completed.length > 0 || isObj(progress['activeEvent'])
    return {
      ...d,
      version: 6,
      progress: { currentLocationId: null, completedEvents: [], activeEvent: null, ...added, notices: played ? ['storyRestructured'] : [] },
      learning: { ...learning, seen: {}, readings: {}, orders: {}, forms: {} },
    }
  },
  // v6（Phase 3）→ v7（Phase 4）：コイン・実績・自宅の家具・スタンプの節目のごほうびを空で足す。
  // これまでの学習の分（終えたイベント・章・章末テスト・実績・節目）のコインは、読み込んだ後にゲームが教材を見て数えて付ける
  // （levelShown を 0 にして印にする。game/progression/growth.ts）。遊んでいたデータには、一度だけお知らせを出す
  6: (d) => {
    const stats = isObj(d['stats']) ? d['stats'] : {}
    const daily = isObj(d['daily']) ? d['daily'] : {}
    const progress = isObj(d['progress']) ? d['progress'] : {}
    const completed = progress['completedEvents']
    const notices = progress['notices']
    const played = (Array.isArray(completed) && completed.length > 0) || (typeof stats['xp'] === 'number' && stats['xp'] > 0)
    const nextNotices = Array.isArray(notices) && played ? [...notices, 'progressionIntroduced'] : notices
    return {
      ...d,
      version: 7,
      progress: { ...progress, notices: nextNotices },
      stats: { ...stats, coins: 0, levelShown: 0 },
      achievements: {},
      home: { owned: {}, placement: {} },
      daily: { ...daily, rewards: {} },
    }
  },
  // v7（Phase 4）→ v8（Phase 5 の第6章）：読んだ絵本の記録を空で足す。ほかはそのまま
  7: (d) => {
    const progress = isObj(d['progress']) ? d['progress'] : {}
    return { ...d, version: 8, progress: { ...progress, booksRead: {} } }
  },
  // v8（Phase 5）→ v9（Phase 6）：ノートの書き取りの記録を空で足す。ほかはそのまま
  8: (d) => ({ ...d, version: 9, note: { introSeen: false, sessions: 0, retry: [], xpDay: null } }),
}

export type MigrateResult =
  | { ok: true; data: SaveObject; from: number }
  | { ok: false; reason: 'invalid_shape' | 'newer_version' | 'migration_failed'; detail: string }

function readVersion(data: SaveObject): number | null {
  const v = data['version']
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 ? v : null
}

/** version を見て、targetVersion まで順に移行する。例外は投げない */
export function migrate(data: SaveObject, table: MigrationTable, targetVersion: number): MigrateResult {
  const from = readVersion(data)
  if (from === null) return { ok: false, reason: 'invalid_shape', detail: 'version がないか、正しい数値ではありません' }
  if (from > targetVersion) {
    return { ok: false, reason: 'newer_version', detail: `新しいバージョン（v${from}）のセーブデータです。このゲームが読めるのは v${targetVersion} までです` }
  }

  let current = data
  for (let v = from; v < targetVersion; v++) {
    const step = table[v]
    if (step === undefined) return { ok: false, reason: 'migration_failed', detail: `v${v} から v${v + 1} への移行処理がありません` }
    try {
      current = step(current)
    } catch (e) {
      return { ok: false, reason: 'migration_failed', detail: `v${v} から v${v + 1} への移行中にエラー：${String(e)}` }
    }
    if (readVersion(current) !== v + 1) {
      return { ok: false, reason: 'migration_failed', detail: `v${v} からの移行結果のバージョンが v${v + 1} になっていません` }
    }
  }
  return { ok: true, data: current, from }
}
