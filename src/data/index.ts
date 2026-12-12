// data/ 以下の JSON をすべて読み込み、検証してから渡す。
// 新しい教材ファイルは、各フォルダに .json を置くだけで読み込まれる（docs/CONTENT_FORMAT.md）。

import { parseAssetManifest, parseAudioManifest } from './assets'
import { SCENE_BACKGROUNDS, type Expression } from './types'
import { formatIssue, loadContent, type LoadedContent } from './validate'

// import.meta.glob のオプションは Vite がビルド時に読むため、変数にせずその場に書く必要がある
export const content: LoadedContent = loadContent({
  vocabulary: import.meta.glob<unknown>('./vocabulary/*.json', { eager: true, import: 'default' }),
  grammar: import.meta.glob<unknown>('./grammar/*.json', { eager: true, import: 'default' }),
  conversations: import.meta.glob<unknown>('./scenarios/*.json', { eager: true, import: 'default' }),
  columns: import.meta.glob<unknown>('./columns/*.json', { eager: true, import: 'default' }),
  events: import.meta.glob<unknown>('./events/*.json', { eager: true, import: 'default' }),
  locations: import.meta.glob<unknown>('./locations/*.json', { eager: true, import: 'default' }),
  characters: import.meta.glob<unknown>('./characters/*.json', { eager: true, import: 'default' }),
  hangulLessons: import.meta.glob<unknown>('./hangul/*.json', { eager: true, import: 'default' }),
  listening: import.meta.glob<unknown>('./listening/*.json', { eager: true, import: 'default' }),
  drills: import.meta.glob<unknown>('./drills/*.json', { eager: true, import: 'default' }),
  chapterTests: import.meta.glob<unknown>('./tests/*.json', { eager: true, import: 'default' }),
  earSets: import.meta.glob<unknown>('./ear/*.json', { eager: true, import: 'default' }),
  stories: import.meta.glob<unknown>('./stories/*.json', { eager: true, import: 'default' }),
  readings: import.meta.glob<unknown>('./readings/*.json', { eager: true, import: 'default' }),
  menus: import.meta.glob<unknown>('./menus/*.json', { eager: true, import: 'default' }),
  orders: import.meta.glob<unknown>('./orders/*.json', { eager: true, import: 'default' }),
  books: import.meta.glob<unknown>('./books/*.json', { eager: true, import: 'default' }),
  chapters: import.meta.glob<unknown>('./chapters/*.json', { eager: true, import: 'default' }),
  districts: import.meta.glob<unknown>('./districts/*.json', { eager: true, import: 'default' }),
  achievements: import.meta.glob<unknown>('./achievements/*.json', { eager: true, import: 'default' }),
  furniture: import.meta.glob<unknown>('./furniture/*.json', { eager: true, import: 'default' }),
  confusables: import.meta.glob<unknown>('./confusables/*.json', { eager: true, import: 'default' }),
  balance: import.meta.glob<unknown>('./game/balance.json', { eager: true, import: 'default' }),
})

if (content.issues.length > 0) {
  console.error(`[教材データ] ${content.issues.length}件の問題があり、該当するデータを除外しました。`)
  for (const issue of content.issues) console.error(`[教材データ] ${formatIssue(issue)}`)
}

export function findLocation(id: string | null) {
  return id === null ? undefined : content.locations.find((l) => l.id === id)
}

export function findCharacter(id: string) {
  return content.characters.find((c) => c.id === id)
}

export function conversationsAt(locationId: string) {
  return content.conversations.filter((c) => c.location === locationId)
}

export function findConversation(id: string) {
  return content.conversations.find((c) => c.id === id)
}

export function findVocab(id: string) {
  return content.vocabulary.find((v) => v.id === id)
}

export function findGrammar(id: string) {
  return content.grammar.find((g) => g.id === id)
}

export function findGameEvent(id: string) {
  return content.events.find((e) => e.id === id)
}

export function findColumn(id: string) {
  return content.columns.find((c) => c.id === id)
}

export function findHangulLesson(id: string) {
  return content.hangulLessons.find((l) => l.id === id)
}

export function findFurniture(id: string) {
  return content.furniture.find((f) => f.id === id)
}

// ---------- 加工済みの画像 ----------

const assetResult = parseAssetManifest(import.meta.glob<unknown>('./assets/manifest.json', { eager: true, import: 'default' })['./assets/manifest.json'], {
  characterIds: new Set(content.characters.map((c) => c.id)),
  backgroundIds: new Set([...content.locations.map((l) => l.id), ...SCENE_BACKGROUNDS]),
})
for (const issue of assetResult.issues) console.error(`[画像] ${formatIssue(issue)}`)

const audioResult = parseAudioManifest(import.meta.glob<unknown>('./assets/audio.json', { eager: true, import: 'default' })['./assets/audio.json'])
for (const issue of audioResult.issues) console.error(`[音] ${formatIssue(issue)}`)

/** 音の一覧（BGM・場面の効果音。ないものは鳴らさない） */
export const audioAssets = audioResult.manifest

/** 画像の一覧（画像がないものは載らない） */
export const assets = assetResult.manifest
export const assetIssues = assetResult.issues

/** 立ち絵。指定の表情の画像がなければ通常（normal）、それもなければ undefined（仮の絵を出す） */
export function characterImage(characterId: string, expression: Expression) {
  const images = assets.characters[characterId]
  return images?.[expression] ?? images?.normal
}

/** 家具の絵（カタログ・持ち物の小さな絵）。なければ undefined（仮の絵を出す） */
export function furnitureImage(key: string) {
  return assets.furniture[key]
}

/** 部屋に描き込んで切り出した家具（部屋に置いたときの絵）。なければ undefined（家具の絵を、置き方の計算で重ねる） */
export function roomFurnitureImage(key: string) {
  return assets.roomFurniture[key]
}

/** 絵本のページの絵。なければ undefined（仮の絵を出す） */
export function bookImage(key: string) {
  return assets.books[key]
}

/** おはなしの一枚絵。なければ undefined（背景だけで進む） */
export function cgImage(key: string) {
  return assets.cg[key]
}

export function findBook(id: string) {
  return content.books.find((b) => b.id === id)
}

export function findStory(id: string) {
  return content.stories.find((s) => s.id === id)
}

/** そのおはなしが入っているイベントの場所（steps に story がある最初のイベント）。どのイベントにも入っていなければ undefined */
export function storyLocation(storyId: string): string | undefined {
  return content.events.find((e) => e.steps.some((step) => step.type === 'story' && step.id === storyId))?.location
}

/** 背景（施設ID か場面の背景のID）。なければ undefined（仮の絵を出す） */
export function backgroundImage(backgroundId: string) {
  return assets.backgrounds[backgroundId]
}

/** そのキャラクターと最初に話す会話のID（イベントの順。初めて会ったときの紹介を出すのに使う） */
export function firstConversationWith(characterId: string): string | undefined {
  for (const event of content.events) {
    for (const step of event.steps) {
      if (step.type === 'conversation' && findConversation(step.id)?.character === characterId) return step.id
    }
  }
  return undefined
}
