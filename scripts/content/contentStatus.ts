// 教材の確認状況（reviewed）を数える（npm run content:status。Phase 5 区切り0）。
// src/data/ の各フォルダの JSON を読み、教材ごとに「確認済み（reviewed: true）」「未確認（reviewed: false）」を数える。
// 新しい教材の種類（フォルダ）も、各項目に id と reviewed があれば自動で数える。
// 人物は名前（name.reviewed）を数える（名前のない人物は韓国語を持たないので数えない）。
// 章は、項目の chapter → ファイル名の chNN → 聞き取りの afterEvent のイベントの章、の順で決める。どれもなければ「共通」。

/** 数えないフォルダ（韓国語を含まないゲームデータ・加工した素材の一覧） */
export const SKIPPED_FOLDERS = ['assets', 'chapters', 'events', 'game', 'locations'] as const

/** フォルダの日本語の名前（ないフォルダは、フォルダ名のまま出す） */
export const FOLDER_LABELS: Record<string, string> = {
  vocabulary: '単語',
  grammar: '文法',
  scenarios: '会話',
  columns: 'コラム',
  stories: 'おはなし',
  readings: '読み物',
  menus: 'メニュー',
  orders: '注文',
  listening: '聞き取りの文',
  tests: '章末テスト',
  drills: '基礎ドリル',
  hangul: 'ハングルのレッスン',
  ear: '聞き分けの組',
  characters: '人物の名前',
  furniture: '家具',
  achievements: '実績',
  books: '絵本',
}

/** 読み込んだ JSON ファイル1つ */
export interface DataFile {
  /** src/data からのフォルダ名（例：vocabulary） */
  folder: string
  /** ファイル名（例：ch03_cafe.json） */
  file: string
  json: unknown
}

export interface StatusItem {
  id: string
  folder: string
  file: string
  /** 章の番号。null は「共通」 */
  chapter: number | null
  reviewed: boolean
}

export interface ContentStatus {
  items: StatusItem[]
  /** id はあるが reviewed を持たない項目（名前のない人物など。数えない） */
  skipped: number
  /** 形がおかしくて数えられなかったもの（JSON が配列でない・id がない・reviewed が真偽値でない） */
  problems: string[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** ファイル名の chNN（例：ch03_cafe.json → 3） */
export function chapterFromFile(file: string): number | null {
  const m = /^ch(\d+)/.exec(file)
  return m === null ? null : Number(m[1])
}

/** イベントID → 章（聞き取りの文の afterEvent から章を決めるため） */
export function eventChapters(eventFiles: readonly DataFile[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const f of eventFiles) {
    if (!Array.isArray(f.json)) continue
    for (const e of f.json) {
      if (isRecord(e) && typeof e['id'] === 'string' && typeof e['chapter'] === 'number') map.set(e['id'], e['chapter'])
    }
  }
  return map
}

/** reviewed の値を探す。人物は name.reviewed。見つからなければ undefined、真偽値でなければ null */
function findReviewed(item: Record<string, unknown>): boolean | null | undefined {
  if ('reviewed' in item) return typeof item['reviewed'] === 'boolean' ? item['reviewed'] : null
  const name = item['name']
  if (isRecord(name) && 'reviewed' in name) return typeof name['reviewed'] === 'boolean' ? name['reviewed'] : null
  return undefined
}

/** フォルダごとの JSON から、確認状況を集める（events フォルダは章を決めるためだけに使う） */
export function collectStatus(files: readonly DataFile[]): ContentStatus {
  const skippedFolders: readonly string[] = SKIPPED_FOLDERS
  const eventChapter = eventChapters(files.filter((f) => f.folder === 'events'))
  const items: StatusItem[] = []
  const problems: string[] = []
  let skipped = 0
  for (const f of files) {
    if (skippedFolders.includes(f.folder)) continue
    const where = `${f.folder}/${f.file}`
    if (!Array.isArray(f.json)) {
      problems.push(`${where}：中身が配列ではありません`)
      continue
    }
    for (const [i, raw] of f.json.entries()) {
      if (!isRecord(raw) || typeof raw['id'] !== 'string') {
        problems.push(`${where} の ${i + 1}番目：id がありません`)
        continue
      }
      const id = raw['id']
      const reviewed = findReviewed(raw)
      if (reviewed === undefined) {
        skipped++
        continue
      }
      if (reviewed === null) {
        problems.push(`${where} の ${id}：reviewed が true／false ではありません`)
        continue
      }
      const afterEvent = raw['afterEvent']
      const chapter =
        typeof raw['chapter'] === 'number'
          ? raw['chapter']
          : (chapterFromFile(f.file) ?? (typeof afterEvent === 'string' ? (eventChapter.get(afterEvent) ?? null) : null))
      items.push({ id, folder: f.folder, file: f.file, chapter, reviewed })
    }
  }
  return { items, skipped, problems }
}

export interface Count {
  total: number
  reviewed: number
}

function countBy<K>(items: readonly StatusItem[], key: (i: StatusItem) => K): Map<K, Count> {
  const map = new Map<K, Count>()
  for (const item of items) {
    const k = key(item)
    const c = map.get(k) ?? { total: 0, reviewed: 0 }
    c.total++
    if (item.reviewed) c.reviewed++
    map.set(k, c)
  }
  return map
}

const label = (folder: string) => FOLDER_LABELS[folder] ?? folder
const chapterLabel = (chapter: number | null) => (chapter === null ? '共通' : `第${chapter}章`)
/** 端末での幅（半角1・全角2）でそろえる */
const pad = (s: string, width: number) => s + ' '.repeat(Math.max(0, width - [...s].reduce((w, ch) => w + (ch.charCodeAt(0) <= 0xff ? 1 : 2), 0)))
const line = (name: string, c: Count) => `  ${pad(name, 32)}${String(c.total).padStart(4)}件  確認済み ${String(c.reviewed).padStart(4)}  未確認 ${String(c.total - c.reviewed).padStart(3)}`

/** 画面に出す文（日本語） */
export function formatStatus(status: ContentStatus, chapterTitles: ReadonlyMap<number, string> = new Map()): string {
  const out: string[] = ['教材の確認状況（reviewed）', '']
  const folderOrder = [...new Set(status.items.map((i) => i.folder))]
  const byFolder = countBy(status.items, (i) => i.folder)
  out.push('■ 種類ごと')
  for (const folder of folderOrder) {
    const c = byFolder.get(folder)
    if (c !== undefined) out.push(line(`${label(folder)}（${folder}）`, c))
  }

  out.push('', '■ 章ごと')
  const chapters = [...new Set([...status.items.map((i) => i.chapter), ...chapterTitles.keys()])].sort((a, b) => (a ?? Infinity) - (b ?? Infinity))
  for (const chapter of chapters) {
    const inChapter = status.items.filter((i) => i.chapter === chapter)
    const c: Count = { total: inChapter.length, reviewed: inChapter.filter((i) => i.reviewed).length }
    const title = chapter === null ? undefined : chapterTitles.get(chapter)
    out.push(line(`${chapterLabel(chapter)}${title === undefined ? '' : ` ${title}`}`, c))
    if (inChapter.length === 0) continue
    const kinds = [...countBy(inChapter, (i) => i.folder)].map(([folder, k]) => `${label(folder)}${k.total}`)
    out.push(`      内訳：${kinds.join('・')}`)
  }

  const pending = status.items.filter((i) => !i.reviewed)
  out.push('', `■ 未確認（reviewed: false）${pending.length}件`)
  if (pending.length === 0) out.push('  なし')
  for (const i of pending) out.push(`  ${i.id}（${i.folder}/${i.file}・${chapterLabel(i.chapter)}）`)

  if (status.problems.length > 0) {
    out.push('', `■ 数えられなかったもの ${status.problems.length}件（npm run test の教材の検証も見てください）`)
    for (const p of status.problems) out.push(`  ${p}`)
  }

  const total = status.items.length
  out.push('', `合計：${total}件のうち 確認済み ${total - pending.length}・未確認 ${pending.length}${status.skipped > 0 ? `（reviewed を持たない ${status.skipped}件は数えていない：名前のない人物など）` : ''}`)
  return out.join('\n')
}

/** すべて確認済みで、数えられなかったものもないか（--strict で使う。Phase 5 の完了条件） */
export function allReviewed(status: ContentStatus): boolean {
  return status.problems.length === 0 && status.items.every((i) => i.reviewed)
}
