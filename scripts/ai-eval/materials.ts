// 教材のファイルから、AI への指示に入れる材料と「教材にない言葉」の目安に使う文を作る。
// ファイルの読み方（Node の fs・Vite の import.meta.glob）は呼ぶ側に任せ、ここは中身だけを扱う。
// 章はファイル名の先頭（ch03_cafe.json → 3）で決める。vocabulary/home.json（家具の名前）は章がないので使わない。

import { parseStyleTable, type CharacterInfo, type GrammarItem, type PromptMaterials, type VocabItem } from './prompt.ts'

export interface DataFile {
  /** src/data の下のフォルダ名（vocabulary など） */
  folder: string
  file: string
  json: unknown
}

/** 「教材にない言葉」の目安で、知っている言葉として集めるフォルダ */
export const KNOWN_TEXT_FOLDERS = ['vocabulary', 'grammar', 'scenarios', 'events', 'stories'] as const

export function chapterOf(file: string): number | null {
  const m = /^ch(\d+)/.exec(file)
  return m === null ? null : Number(m[1])
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function arrayOf(json: unknown): Record<string, unknown>[] {
  return Array.isArray(json) ? json.filter(isObj) : []
}

export function buildMaterials(files: readonly DataFile[], charactersJson: unknown, styleMarkdown: string): PromptMaterials {
  const vocab: VocabItem[] = []
  const grammar: GrammarItem[] = []
  for (const f of files) {
    const chapter = chapterOf(f.file)
    if (chapter === null) continue
    if (f.folder === 'vocabulary') {
      for (const v of arrayOf(f.json)) {
        if (typeof v.korean === 'string' && typeof v.japanese === 'string') vocab.push({ chapter, korean: v.korean, japanese: v.japanese })
      }
    }
    if (f.folder === 'grammar') {
      for (const g of arrayOf(f.json)) {
        if (typeof g.title !== 'string') continue
        const first = Array.isArray(g.examples) ? g.examples.find(isObj) : undefined
        const example = first !== undefined && typeof first.korean === 'string' ? first.korean : undefined
        grammar.push(example === undefined ? { chapter, title: g.title } : { chapter, title: g.title, example })
      }
    }
  }
  const byChapter = <T extends { chapter: number }>(a: T, b: T) => a.chapter - b.chapter
  const characters: CharacterInfo[] = arrayOf(charactersJson)
    .filter((c) => typeof c.id === 'string' && typeof c.roleJa === 'string')
    .map((c) => {
      const info: CharacterInfo = { id: c.id as string, roleJa: c.roleJa as string }
      if (isObj(c.name) && typeof c.name.korean === 'string') info.name = { korean: c.name.korean }
      if (typeof c.profileJa === 'string') info.profileJa = c.profileJa
      return info
    })
  return { characters, styleRows: parseStyleTable(styleMarkdown), vocab: vocab.sort(byChapter), grammar: grammar.sort(byChapter) }
}

/** 値の中の、ハングルを含む文字列をすべて集める */
export function hangulStrings(json: unknown, out: string[] = []): string[] {
  if (typeof json === 'string') {
    if (/[가-힣]/.test(json)) out.push(json)
  } else if (Array.isArray(json)) {
    for (const v of json) hangulStrings(v, out)
  } else if (isObj(json)) {
    for (const v of Object.values(json)) hangulStrings(v, out)
  }
  return out
}

/** その章までの教材の韓国語の文（「教材にない言葉」の目安に使う） */
export function knownTextsUpTo(files: readonly DataFile[], chapter: number): string[] {
  const out: string[] = []
  for (const f of files) {
    const c = chapterOf(f.file)
    if (c === null || c > chapter) continue
    if (!(KNOWN_TEXT_FOLDERS as readonly string[]).includes(f.folder)) continue
    hangulStrings(f.json, out)
  }
  return out
}
