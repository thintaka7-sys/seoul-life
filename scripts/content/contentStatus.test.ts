import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allReviewed, chapterFromFile, collectStatus, formatStatus, type DataFile } from './contentStatus.ts'

const files = (entries: [string, string, unknown][]): DataFile[] => entries.map(([folder, file, json]) => ({ folder, file, json }))

describe('collectStatus', () => {
  it('教材ごとに reviewed を数え、章を chapter → ファイル名 → afterEvent の順で決める', () => {
    const status = collectStatus(
      files([
        ['vocabulary', 'ch04_store.json', [{ id: 'vocab_101', reviewed: true }, { id: 'vocab_102', reviewed: false }]],
        ['vocabulary', 'home.json', [{ id: 'vocab_064', reviewed: true }]],
        ['scenarios', 'misc.json', [{ id: 'store_001', chapter: 5, reviewed: true }]],
        ['listening', 'day1.json', [{ id: 'listen_001', afterEvent: 'event_020', reviewed: true }]],
        ['events', 'ch04.json', [{ id: 'event_020', chapter: 4, steps: [] }]],
      ]),
    )
    expect(status.items.map((i) => [i.id, i.chapter, i.reviewed])).toEqual([
      ['vocab_101', 4, true],
      ['vocab_102', 4, false],
      ['vocab_064', null, true],
      ['store_001', 5, true],
      ['listen_001', 4, true],
    ])
    expect(status.problems).toEqual([])
    expect(allReviewed(status)).toBe(false)
  })

  it('人物は名前の reviewed を数え、名前のない人物は数えない', () => {
    const status = collectStatus(
      files([['characters', 'characters.json', [{ id: 'friend', name: { korean: '윤하나', reviewed: true } }, { id: 'taxi_driver', name: null }]]]),
    )
    expect(status.items.map((i) => i.id)).toEqual(['friend'])
    expect(status.skipped).toBe(1)
    expect(allReviewed(status)).toBe(true)
  })

  it('ゲームデータのフォルダ（events・chapters・locations・game・assets）は数えない', () => {
    const status = collectStatus(
      files([
        ['chapters', 'chapters.json', [{ chapter: 1, titleJa: '韓国に到着' }]],
        ['locations', 'locations.json', [{ id: 'home', nameJa: '自宅' }]],
        ['game', 'balance.json', { levels: [] }],
        ['assets', 'manifest.json', { characters: {} }],
      ]),
    )
    expect(status.items).toEqual([])
    expect(status.problems).toEqual([])
  })

  it('形がおかしいものは数えずに知らせ、--strict では不合格にする', () => {
    const status = collectStatus(
      files([
        ['books', 'ch06.json', { id: 'book_001' }],
        ['books', 'ch07.json', [{ title: 'id なし', reviewed: true }, { id: 'book_002', reviewed: 'yes' }]],
      ]),
    )
    expect(status.items).toEqual([])
    expect(status.problems).toHaveLength(3)
    expect(allReviewed(status)).toBe(false)
  })
})

describe('chapterFromFile', () => {
  it('chNN で始まるファイル名から章を読む', () => {
    expect(chapterFromFile('ch03_cafe.json')).toBe(3)
    expect(chapterFromFile('ch10.json')).toBe(10)
    expect(chapterFromFile('basics.json')).toBeNull()
  })
})

describe('formatStatus', () => {
  it('種類ごと・章ごと・未確認の一覧・合計を出す。教材のない章も章の一覧に出す', () => {
    const status = collectStatus(files([['vocabulary', 'ch04.json', [{ id: 'vocab_101', reviewed: false }]]]))
    const text = formatStatus(status, new Map([[4, 'コンビニ'], [5, '公園']]))
    expect(text).toContain('単語（vocabulary）')
    expect(text).toContain('第4章 コンビニ')
    expect(text).toContain('第5章 公園')
    expect(text).toContain('vocab_101（vocabulary/ch04.json・第4章）')
    expect(text).toContain('合計：1件のうち 確認済み 0・未確認 1')
  })
})

describe('いまの教材（src/data）', () => {
  it('どの教材も数えられる（id と reviewed の形がそろっている）', () => {
    const dataDir = join(import.meta.dirname, '..', '..', 'src', 'data')
    const all: DataFile[] = []
    for (const folder of readdirSync(dataDir)) {
      const dir = join(dataDir, folder)
      if (!statSync(dir).isDirectory()) continue
      for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) all.push({ folder, file, json: JSON.parse(readFileSync(join(dir, file), 'utf8')) as unknown })
    }
    const status = collectStatus(all)
    expect(status.problems).toEqual([])
    expect(status.items.length).toBeGreaterThan(0)
  })
})
