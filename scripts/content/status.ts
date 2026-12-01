// 教材の確認状況（reviewed）の一覧を出す。
// 使い方：
//   npm run content:status            一覧を出す
//   npm run content:status -- --strict 未確認・数えられないものがあれば終了コード 1（Phase 5 の完了条件の確認）
//   npm run content:status -- --json   一覧を JSON で出す

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { allReviewed, collectStatus, formatStatus, type DataFile } from './contentStatus.ts'

const DATA_DIR = join(import.meta.dirname, '..', '..', 'src', 'data')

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

function chapterTitles(): Map<number, string> {
  const raw = JSON.parse(readFileSync(join(DATA_DIR, 'chapters', 'chapters.json'), 'utf8')) as unknown
  const map = new Map<number, string>()
  if (Array.isArray(raw)) {
    for (const c of raw as unknown[]) {
      if (typeof c === 'object' && c !== null && 'chapter' in c && 'titleJa' in c && typeof c.chapter === 'number' && typeof c.titleJa === 'string') map.set(c.chapter, c.titleJa)
    }
  }
  return map
}

const args = process.argv.slice(2)
const status = collectStatus(readDataFiles())
// Windows の端末（cp932）でも崩れないよう、UTF-8 のバイトで書き出す
const write = (text: string) => process.stdout.write(Buffer.from(`${text}\n`, 'utf8'))
if (args.includes('--json')) write(JSON.stringify(status, null, 2))
else write(formatStatus(status, chapterTitles()))
if (args.includes('--strict') && !allReviewed(status)) process.exitCode = 1
