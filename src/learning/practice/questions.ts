// 復習・練習・ドリル・章末テストの問題を、教材から作る（GAME_SPEC 4-2・4-3・4-4・4-9）。
// 1つの問題のもと（単語・文法・会話の往復・ドリルの問題）から、使える問題の形を集め、1つを選ぶ。
// 乱数は引数で受け取る（テストで同じ問題を作れるように）。

import type { Conversation, ConversationLine, ConversationTurn, DrillItem, EarItem, EarSet, Grammar, GrammarExample, Vocab } from '../../data/types'
import { formQuestions, parseFormId } from '../forms/forms'
import { shuffle, type Random } from '../hangul/quiz'
import { normalizeAnswer } from '../judge/judgeAnswer'
import { parseReviewKey } from '../review/review'
import { avoids, NO_AVOID, overlaps, type AvoidPairs } from './confusables'
import { sortByCloseness, type ClosenessBy } from './closeness'

/** 問題に出す韓国語（読みと意味つき） */
export interface Phrase {
  korean: string
  /** 読み（カタカナ。ない場合は null） */
  pronunciation: string | null
  japanese: string
}

/** 問題で見せるもの */
export type Prompt =
  /** 韓国語を見せる（読み上げボタンつき） */
  | { kind: 'korean'; phrase: Phrase }
  /** 日本語を見せる。hint は添えるひとこと（例：固有数詞で） */
  | { kind: 'japanese'; text: string; hint: string | null }
  /** 聞かせる（答えた後に文字を見せる） */
  | { kind: 'audio'; phrase: Phrase }
  /** 穴のあいた韓国語の文と、その日本語 */
  | { kind: 'blank'; before: string; after: string; japanese: string }
  /** 会話の場面：相手の台詞と「言うこと」 */
  | { kind: 'conversation'; character: string; lines: ConversationLine[]; task: string | null }
  /** 部品（가＋아요）と、くっついた形の意味（形が変わる言葉。GAME_SPEC 4-3） */
  | { kind: 'formation'; parts: string[]; japanese: string }

export interface ChoiceOption {
  text: string
  /** 読み（韓国語の選択肢だけ。ない場合は null） */
  reading: string | null
  lang: 'ko' | 'ja'
  /** 答える前から添える意味（聞き分けの選択肢。불（火）のように） */
  meaning?: string
}

/** 答え方 */
export type QuestionBody =
  /** 選ぶ。answers のどれかを選べば正解 */
  | { type: 'choose'; options: ChoiceOption[]; answers: string[] }
  /**
   * 札を並べ替える。joiner で札をつなげたものが accepted のどれかになれば正解。
   * answer は例文の並び（間違えたときに見せる。accepted の先頭）。
   * accepted には、例文の別表記のうち、同じ札を並べ替えただけのものも入る（語順を変えても正しい文）
   */
  | { type: 'arrange'; tiles: string[]; joiner: '' | ' '; answer: string; accepted: string[] }
  /** 韓国語を書く。rejectDigits なら、数字で書いた答えを正解にしない（数字の読み方を書く問題） */
  | { type: 'write'; answers: string[]; rejectDigits: boolean }
  /** 数字（算用数字）を書く */
  | { type: 'number'; digits: string }

/** 問題の形（同じ回で形がかたよらないようにするため・テストのため） */
export type QuestionForm =
  | 'koJa'
  | 'jaKo'
  | 'listen'
  | 'arrange'
  | 'blank'
  | 'write'
  | 'number'
  | 'numberListen'
  | 'turnChoose'
  | 'turnWrite'
  | 'grammarBlank'
  | 'grammarArrange'
  | 'grammarWrite'
  /** 聞き分け：組の1つを聞いて、同じ組の中から選ぶ（GAME_SPEC 4-10） */
  | 'ear'
  /** 形が変わる言葉：くっついた形から元の形を選ぶ（GAME_SPEC 4-3） */
  | 'formBase'
  /** 形が変わる言葉：部品からくっついた形を選ぶ */
  | 'formBuild'

export interface PracticeQuestion {
  /** 復習のキー（word:vocab_001 など） */
  key: string
  form: QuestionForm
  /** フリガナの表示を決める章 */
  chapter: number
  /** 問題文（例：この言葉の意味を選んでください） */
  heading: string
  prompt: Prompt
  body: QuestionBody
  /** 答えた後に見せる正解 */
  model: Phrase
  /** 正解の下に添える短い説明（なぜその答えか。GAME_SPEC 4-0） */
  note?: string
}

export interface QuestionOptions {
  /** 読み上げが使えるか（聞く問題を作るか） */
  audio: boolean
  random: Random
  /** フリガナの表示を決める章（省略したら教材の章、それもなければ1） */
  chapter?: number
  /**
   * 覚えた単語のID（セーブデータの learning.words）。単語のまちがいの選択肢を、覚えた単語から先に選ぶ（足りなければ、ほかの単語からも）。
   * 省略したら、すべての単語を同じに扱う（Phase 9 の前の見直し）
   */
  learnedWords?: ReadonlySet<string>
}

/** 選択肢の数（正解を含む） */
const OPTION_COUNT = 3
/** 文字の並べ替えに使う言葉の長さ（音節） */
const ARRANGE_SYLLABLES = { min: 2, max: 6 }
/** 語の並べ替えに使う例文の長さ（語） */
const ARRANGE_WORDS = { min: 3, max: 8 }
/** 1回の中で、作れるならいちばん先に出す形（並べ替えは作れる問題が限られるため。BUG-009） */
const PRIORITY_FORMS: readonly QuestionForm[] = ['arrange', 'grammarArrange']
/** 会話の場面で見せる相手の台詞の数（最後から） */
const CONTEXT_LINES = 2

const HANGUL_SYLLABLE = /^[가-힣]$/

// ---------- 部品 ----------

/** 正解と重ならない選択肢を、preferred → others の順に選ぶ */
function pickDistractors<T>(answer: T, key: (t: T) => string, preferred: readonly T[], others: readonly T[], random: Random, count = OPTION_COUNT - 1): T[] {
  const used = new Set([key(answer)])
  const result: T[] = []
  for (const pool of [preferred, others]) {
    for (const c of shuffle(pool, random)) {
      if (result.length >= count) return result
      if (used.has(key(c))) continue
      used.add(key(c))
      result.push(c)
    }
  }
  return result
}

function koOption(p: { korean: string; pronunciation: string | null }): ChoiceOption {
  return { text: p.korean, reading: p.pronunciation, lang: 'ko' }
}

function jaOption(text: string): ChoiceOption {
  return { text, reading: null, lang: 'ja' }
}

/**
 * 並べ替えた札が、正解の並び（accepted。札の配列。省略すると元の順だけ）のどれにもならないようにする
 * （はじめから解けた状態で出さないため。並べ替えても正解の並びにしかならなければ null）
 */
function shuffledTiles(tiles: readonly string[], random: Random, accepted: readonly (readonly string[])[] = [tiles]): string[] | null {
  const solved = new Set(accepted.map((a) => a.join('\u0000')))
  for (let i = 0; i < 6; i++) {
    const t = shuffle(tiles, random)
    if (!solved.has(t.join('\u0000'))) return t
  }
  return null
}

/**
 * 語の並べ替えで正解にする並び：例文の札の並びと、例文の別表記のうち、同じ札（同じ語を同じ数だけ）を並べ替えただけのもの。
 * 韓国語は語順がわりと自由なため（토요일에 시장역에서 만나요 と 시장역에서 토요일에 만나요）。
 * 中身が違う別表記（持っていない札がいるもの）は入れない（書く問題の正解にだけなる）
 */
export function acceptedWordOrders(tiles: readonly string[], alternatives: readonly string[]): string[][] {
  const bag = (words: readonly string[]) => [...words].sort().join('\u0000')
  const same = bag(tiles)
  const orders: string[][] = [[...tiles]]
  for (const alt of alternatives) {
    const words = normalizeAnswer(alt).split(' ')
    if (bag(words) !== same) continue
    if (orders.some((o) => o.join('\u0000') === words.join('\u0000'))) continue
    orders.push(words)
  }
  return orders
}

function pick<T>(items: readonly T[], random: Random): T | undefined {
  return items[Math.floor(random() * items.length)]
}

/** 文字の並べ替えの札（空白・句読点のない2〜6音節の言葉だけ） */
function syllableTiles(korean: string): string[] | null {
  const chars = [...normalizeAnswer(korean)]
  if (chars.length < ARRANGE_SYLLABLES.min || chars.length > ARRANGE_SYLLABLES.max) return null
  return chars.every((c) => HANGUL_SYLLABLE.test(c)) ? chars : null
}

/** 語の並べ替えの札（句読点を除いた3〜8語の文だけ） */
function wordTiles(korean: string): string[] | null {
  const words = normalizeAnswer(korean).split(' ')
  return words.length >= ARRANGE_WORDS.min && words.length <= ARRANGE_WORDS.max ? words : null
}

/** text の中で part がちょうど1回だけ出てくるなら、前後に分ける */
function splitOnce(text: string, part: string): { before: string; after: string } | null {
  const at = text.indexOf(part)
  if (part === '' || at < 0 || text.indexOf(part, at + 1) >= 0 || part === text) return null
  return { before: text.slice(0, at), after: text.slice(at + part.length) }
}

// ---------- 単語 ----------

function vocabPhrase(v: Vocab): Phrase {
  return { korean: v.korean, pronunciation: v.pronunciation, japanese: v.japanese }
}

/**
 * 単語のまちがいの選択肢を、選ぶ順に並べてから重ならないように取る（Phase 9 の前の見直し）。
 * 覚えた単語が先（learned）。その中では正解に近いもの（closeness.ts：空白の有無・長さ・音）が先、近さが同じなら同じジャンルが先、それも同じならランダム
 */
function pickWordDistractors(v: Vocab, others: readonly Vocab[], by: ClosenessBy, learned: ReadonlySet<string> | undefined, random: Random, avoid: AvoidPairs, count = OPTION_COUNT - 1): Vocab[] {
  const key = by === 'korean' ? (o: Vocab) => o.korean : (o: Vocab) => o.japanese
  const known = (o: Vocab) => learned === undefined || learned.has(o.id)
  const mixed = [...shuffle(others.filter((o) => o.genre === v.genre), random), ...shuffle(others.filter((o) => o.genre !== v.genre), random)]
  const result: Vocab[] = []
  for (const o of sortByCloseness(v, mixed, by, (o) => (known(o) ? 0 : 1))) {
    if (result.length >= count) break
    if (key(o) === key(v)) continue
    // まちがいの選択肢どうしも重ねない（韓国語・かっこを除いた意味・選択肢にしない組。区切り2）
    if (result.some((r) => overlaps(avoid, r, o))) continue
    result.push(o)
  }
  return result
}

/** 単語の問題の候補（使える形すべて） */
export function wordQuestions(v: Vocab, pool: readonly Vocab[], options: QuestionOptions, avoid: AvoidPairs = NO_AVOID): PracticeQuestion[] {
  const { random, audio } = options
  const chapter = options.chapter ?? 1
  const key = `word:${v.id}`
  const model = vocabPhrase(v)
  // 同じ意味の言葉（감사합니다 と 고맙습니다 など）は、まぎらわしい選択肢に使わず、書く問題では正解にする
  const synonyms = pool.filter((o) => o.id !== v.id && o.japanese === v.japanese)
  // 選択肢にしない組（미안해요 と 죄송합니다 など。src/data/confusables/）は、まちがいの選択肢に使わない
  const others = pool.filter((o) => o.id !== v.id && o.japanese !== v.japanese && !avoids(avoid, v.id, o.id))
  const base = { key, chapter, model }
  const questions: PracticeQuestion[] = []

  const wrongMeanings = pickWordDistractors(v, others, 'japanese', options.learnedWords, random, avoid)
  if (wrongMeanings.length > 0) {
    questions.push({
      ...base,
      form: 'koJa',
      heading: 'この言葉の意味を選んでください',
      prompt: { kind: 'korean', phrase: model },
      body: { type: 'choose', options: shuffle([v, ...wrongMeanings], random).map((o) => jaOption(o.japanese)), answers: [v.japanese] },
    })
  }
  const wrongWords = pickWordDistractors(v, others, 'korean', options.learnedWords, random, avoid)
  if (wrongWords.length > 0) {
    const koOptions = shuffle([v, ...wrongWords], random).map((o) => koOption(o))
    questions.push({ ...base, form: 'jaKo', heading: '韓国語で何と言いますか', prompt: { kind: 'japanese', text: v.japanese, hint: null }, body: { type: 'choose', options: koOptions, answers: [v.korean] } })
    if (audio) {
      questions.push({ ...base, form: 'listen', heading: '聞こえた言葉を選んでください', prompt: { kind: 'audio', phrase: model }, body: { type: 'choose', options: koOptions, answers: [v.korean] } })
    }
  }
  const tiles = syllableTiles(v.korean)
  const shuffled = tiles === null ? null : shuffledTiles(tiles, random)
  if (tiles !== null && shuffled !== null) {
    questions.push({ ...base, form: 'arrange', heading: '文字を並べて、言葉を作ってください', prompt: { kind: 'japanese', text: v.japanese, hint: null }, body: { type: 'arrange', tiles: shuffled, joiner: '', answer: tiles.join(''), accepted: [tiles.join('')] } })
  }
  const split = v.example === undefined ? null : splitOnce(v.example, v.korean)
  if (split !== null && wrongWords.length > 0) {
    const blankOptions = shuffle([v, ...wrongWords], random).map((o) => koOption({ korean: o.korean, pronunciation: null }))
    questions.push({
      ...base,
      form: 'blank',
      heading: '（　）に入る言葉を選んでください',
      prompt: { kind: 'blank', ...split, japanese: v.exampleJapanese ?? v.japanese },
      body: { type: 'choose', options: blankOptions, answers: [v.korean] },
    })
  }
  const answers = [v, ...synonyms].flatMap((o) => [o.korean, ...(o.alternatives ?? [])])
  questions.push({ ...base, form: 'write', heading: '韓国語で書いてみましょう', prompt: { kind: 'japanese', text: v.japanese, hint: null }, body: { type: 'write', answers, rejectDigits: false } })
  return questions
}

// ---------- 文法 ----------

/**
 * 「覚えよう」のあとの小テスト（GAME_SPEC 4-2）の1問。形とまちがいの選択肢は呼び出し側で決める（wordQuiz.ts）。
 * 問題文・答え方は、練習の「意味を選ぶ」（koJa）・「聞いて選ぶ」（listen）と同じ
 */
export function wordQuizQuestion(v: Vocab, form: 'koJa' | 'listen', distractors: readonly Vocab[], options: { random: Random; chapter: number }): PracticeQuestion {
  const model = vocabPhrase(v)
  const base = { key: `word:${v.id}`, chapter: options.chapter, model }
  const choices = shuffle([v, ...distractors], options.random)
  if (form === 'koJa') {
    return { ...base, form, heading: 'この言葉の意味を選んでください', prompt: { kind: 'korean', phrase: model }, body: { type: 'choose', options: choices.map((o) => jaOption(o.japanese)), answers: [v.japanese] } }
  }
  return { ...base, form, heading: '聞こえた言葉を選んでください', prompt: { kind: 'audio', phrase: model }, body: { type: 'choose', options: choices.map((o) => koOption(o)), answers: [v.korean] } }
}

function examplePhrase(ex: GrammarExample): Phrase {
  return { korean: ex.korean, pronunciation: ex.pronunciation, japanese: ex.japanese }
}

/** 文法の問題の候補（例文ごと、使える形すべて） */
export function grammarQuestions(g: Grammar, options: QuestionOptions): PracticeQuestion[] {
  const { random } = options
  const chapter = options.chapter ?? 1
  const key = `grammar:${g.id}`
  const hint = g.title
  return g.examples.flatMap((ex): PracticeQuestion[] => {
    // 答えた後に、文法の名前と決まりを添える（GAME_SPEC 4-0）。
    // 決まりは、答えたあとの1文（answerNoteJa。吹き出しの形のカード）→ 接続ルール（connectionJa。第1部の形）の順。どちらもなければ名前だけ
    const rule = g.answerNoteJa ?? g.connectionJa
    const note = rule === undefined ? `文法：${g.title}` : `${g.title}：${rule}`
    const base = { key, chapter, model: examplePhrase(ex), note }
    const result: PracticeQuestion[] = []
    const split = ex.blank === undefined ? null : splitOnce(ex.korean, ex.blank)
    if (split !== null && ex.blank !== undefined && ex.blankWrong !== undefined && ex.blankWrong.length > 0) {
      const opts = shuffle([ex.blank, ...ex.blankWrong], random).map((t) => koOption({ korean: t, pronunciation: null }))
      result.push({ ...base, form: 'grammarBlank', heading: '（　）に入るものを選んでください', prompt: { kind: 'blank', ...split, japanese: ex.japanese }, body: { type: 'choose', options: opts, answers: [ex.blank] } })
    }
    const tiles = wordTiles(ex.korean)
    const orders = tiles === null ? [] : acceptedWordOrders(tiles, ex.alternatives ?? [])
    const shuffled = tiles === null ? null : shuffledTiles(tiles, random, orders)
    if (tiles !== null && shuffled !== null) {
      const accepted = orders.map((o) => o.join(' '))
      result.push({ ...base, form: 'grammarArrange', heading: '語を並べて、文を作ってください', prompt: { kind: 'japanese', text: ex.japanese, hint }, body: { type: 'arrange', tiles: shuffled, joiner: ' ', answer: tiles.join(' '), accepted } })
    }
    result.push({ ...base, form: 'grammarWrite', heading: '韓国語で書いてみましょう', prompt: { kind: 'japanese', text: ex.japanese, hint }, body: { type: 'write', answers: [ex.korean, ...(ex.alternatives ?? [])], rejectDigits: false } })
    return result
  })
}

// ---------- 会話の往復 ----------

/** 問題の往復か（選択肢があり、選択の往復でない） */
export function isQuestionTurn(turn: ConversationTurn | undefined): turn is ConversationTurn & { choices: NonNullable<ConversationTurn['choices']> } {
  return turn?.choices !== undefined && turn.kind !== 'decision'
}

/** 往復の前に見せる相手の台詞（台詞を省略した往復では、前の往復の反応） */
function turnContext(conversation: Conversation, index: number): ConversationLine[] {
  const turn = conversation.turns[index]
  if (turn === undefined) return []
  if (turn.lines.length > 0) return turn.lines.slice(-CONTEXT_LINES)
  const prev = conversation.turns[index - 1]
  const prevChoice = prev?.choices?.find((c) => c.correct) ?? prev?.choices?.[0]
  return (prevChoice?.reply ?? []).slice(-CONTEXT_LINES)
}

/** 会話の往復の問題の候補（選ぶ・書く） */
export function turnQuestions(conversation: Conversation, index: number, options: QuestionOptions): PracticeQuestion[] {
  const turn = conversation.turns[index]
  if (!isQuestionTurn(turn)) return []
  const correct = turn.choices.filter((c) => c.correct)
  const first = correct[0]
  if (first === undefined) return []
  const chapter = options.chapter ?? conversation.chapter
  const task = turn.task ?? null
  const prompt: Prompt = { kind: 'conversation', character: conversation.character, lines: turnContext(conversation, index), task }
  const base = { key: `turn:${conversation.id}#${index}`, chapter, prompt }
  const questions: PracticeQuestion[] = [
    {
      ...base,
      form: 'turnChoose',
      heading: task === null ? '返事を選んでください' : '何と言いますか。選んでください',
      body: { type: 'choose', options: shuffle(turn.choices, options.random).map((c) => koOption(c)), answers: correct.map((c) => c.korean) },
      model: { korean: first.korean, pronunciation: first.pronunciation, japanese: first.japanese },
    },
  ]
  const free = turn.freeAnswer
  const model = free?.answers[0]
  if (free !== undefined && model !== undefined) {
    const same = turn.choices.find((c) => normalizeAnswer(c.korean) === normalizeAnswer(model))
    questions.push({
      ...base,
      form: 'turnWrite',
      heading: `「${free.prompt}」を韓国語で書いてみましょう`,
      body: { type: 'write', answers: free.answers, rejectDigits: false },
      model: { korean: model, pronunciation: same?.pronunciation ?? null, japanese: free.prompt },
    })
  }
  return questions
}

// ---------- ドリル・章末テストの問題 ----------

function drillPhrase(item: DrillItem): Phrase {
  return { korean: item.korean, pronunciation: item.pronunciation, japanese: item.japanese }
}

/** ドリルの問題の候補。siblings は同じドリル（テスト）の問題（選択肢に使う） */
export function drillQuestions(item: DrillItem, siblings: readonly DrillItem[], options: QuestionOptions): PracticeQuestion[] {
  const { random, audio } = options
  const chapter = options.chapter ?? 1
  const model = drillPhrase(item)
  const base = { key: `drill:${item.id}`, chapter, model }
  const hint = item.hintJa ?? null
  // 日本語を見て韓国語を書く。数字の問題では、数字で書いた答えを正解にしない（読み方を書く練習のため）
  const write: PracticeQuestion = {
    ...base,
    form: 'write',
    heading: '韓国語で書いてみましょう',
    prompt: { kind: 'japanese', text: item.japanese, hint },
    body: { type: 'write', answers: [item.korean, ...(item.alternatives ?? [])], rejectDigits: item.digits !== undefined },
  }
  if (item.digits !== undefined) {
    // 数字の問題は選択肢を出さない（選択肢がヒントになるため。GAME_SPEC 4-2）
    const questions: PracticeQuestion[] = [{ ...base, form: 'number', heading: '数字で書いてください', prompt: { kind: 'korean', phrase: model }, body: { type: 'number', digits: item.digits } }, write]
    if (audio) questions.push({ ...base, form: 'numberListen', heading: '聞いて、数字で書いてください', prompt: { kind: 'audio', phrase: model }, body: { type: 'number', digits: item.digits } })
    return questions
  }
  // 同じ意味の問題は、まぎらわしい選択肢に使わない
  const others = siblings.filter((s) => s.id !== item.id && s.japanese !== item.japanese)
  const questions: PracticeQuestion[] = [write]
  const wrongMeanings = pickDistractors(item, (o) => o.japanese, others, [], random)
  if (wrongMeanings.length > 0) {
    questions.push({
      ...base,
      form: 'koJa',
      heading: 'この言葉の意味を選んでください',
      prompt: { kind: 'korean', phrase: model },
      body: { type: 'choose', options: shuffle([item, ...wrongMeanings], random).map((o) => jaOption(o.japanese)), answers: [item.japanese] },
    })
  }
  const wrongWords = pickDistractors(item, (o) => o.korean, others, [], random)
  if (wrongWords.length > 0) {
    const koOptions = shuffle([item, ...wrongWords], random).map((o) => koOption(o))
    const answers = [item.korean]
    questions.push({ ...base, form: 'jaKo', heading: '韓国語で何と言いますか', prompt: { kind: 'japanese', text: item.japanese, hint }, body: { type: 'choose', options: koOptions, answers } })
    if (audio) questions.push({ ...base, form: 'listen', heading: '聞こえた言葉を選んでください', prompt: { kind: 'audio', phrase: model }, body: { type: 'choose', options: koOptions, answers } })
  }
  return questions
}

// ---------- 聞き分け（GAME_SPEC 4-10） ----------

/**
 * 聞き分けの問題：target を読み上げ、組の音をすべて選択肢にする（ほかの組の音は混ぜない）。
 * 選択肢には答える前から意味を添え、答えた後に組のこつ（tipJa）を添える
 */
export function earQuestion(set: EarSet, target: EarItem, options: Pick<QuestionOptions, 'random' | 'chapter'>): PracticeQuestion {
  return {
    key: `ear:${set.id}`,
    form: 'ear',
    chapter: options.chapter ?? 1,
    heading: 'どれが聞こえましたか',
    prompt: { kind: 'audio', phrase: target },
    body: {
      type: 'choose',
      options: shuffle(set.items, options.random).map((i) => ({ text: i.korean, reading: i.pronunciation, lang: 'ko' as const, meaning: i.japanese })),
      answers: [target.korean],
    },
    model: target,
    note: set.tipJa,
  }
}

// ---------- 復習のキーから問題を作る ----------

export interface PracticeSources {
  vocabulary: readonly Vocab[]
  grammar: readonly Grammar[]
  conversations: readonly Conversation[]
  /** ドリル・章末テストの問題（グループごと。同じグループの問題を選択肢に使う） */
  drillGroups: readonly (readonly DrillItem[])[]
  /** 聞き分けの組 */
  earSets?: readonly EarSet[]
  /** まちがいの選択肢にしない単語の組 */
  avoid?: AvoidPairs
}

export interface PracticeIndex {
  /** 問題を作れるか（教材が今もあるか） */
  exists: (key: string) => boolean
  /** 使える形の問題をすべて作る（作れなければ []） */
  candidates: (key: string, options: QuestionOptions) => PracticeQuestion[]
  /** 問題を1つ作る（形はランダム。avoid の形はなるべく避ける） */
  question: (key: string, options: QuestionOptions, avoid?: ReadonlySet<QuestionForm>) => PracticeQuestion | null
}

export function createPracticeIndex(sources: PracticeSources): PracticeIndex {
  const vocab = new Map(sources.vocabulary.map((v) => [v.id, v]))
  const grammar = new Map(sources.grammar.map((g) => [g.id, g]))
  const conversations = new Map(sources.conversations.map((c) => [c.id, c]))
  const drillItems = new Map<string, { item: DrillItem; group: readonly DrillItem[] }>()
  for (const group of sources.drillGroups) for (const item of group) drillItems.set(item.id, { item, group })
  const earSets = new Map((sources.earSets ?? []).map((e) => [e.id, e]))
  /** 形が変わる言葉の問題に使う単語（forms のあるもの） */
  const withForms = sources.vocabulary.filter((v) => (v.forms?.length ?? 0) > 0)

  function formOf(id: string): { v: Vocab; form: NonNullable<Vocab['forms']>[number] } | null {
    const parsed = parseFormId(id)
    const v = parsed === null ? undefined : vocab.get(parsed.vocabId)
    const form = v?.forms?.find((f) => f.korean === parsed?.korean)
    return v === undefined || form === undefined ? null : { v, form }
  }

  function turnOf(id: string): { conversation: Conversation; index: number } | null {
    const hash = id.lastIndexOf('#')
    const conversation = conversations.get(id.slice(0, hash))
    const index = Number(id.slice(hash + 1))
    if (hash < 0 || conversation === undefined || !Number.isInteger(index)) return null
    return isQuestionTurn(conversation.turns[index]) ? { conversation, index } : null
  }

  function candidates(key: string, options: QuestionOptions): PracticeQuestion[] {
    const parsed = parseReviewKey(key)
    if (parsed === null) return []
    switch (parsed.kind) {
      case 'word': {
        const v = vocab.get(parsed.id)
        return v === undefined ? [] : wordQuestions(v, sources.vocabulary, options, sources.avoid)
      }
      case 'grammar': {
        const g = grammar.get(parsed.id)
        return g === undefined ? [] : grammarQuestions(g, options)
      }
      case 'turn': {
        const t = turnOf(parsed.id)
        return t === null ? [] : turnQuestions(t.conversation, t.index, options)
      }
      case 'drill': {
        const d = drillItems.get(parsed.id)
        return d === undefined ? [] : drillQuestions(d.item, d.group, options)
      }
      case 'ear': {
        // 聞き分けは聞く問題だけなので、読み上げが使えなければ作らない（復習では期限を残す）
        const set = earSets.get(parsed.id)
        const target = set === undefined ? undefined : pick(set.items, options.random)
        return set === undefined || target === undefined || !options.audio ? [] : [earQuestion(set, target, options)]
      }
      case 'form': {
        const f = formOf(parsed.id)
        return f === null ? [] : formQuestions(f.v, f.form, withForms, options)
      }
    }
  }

  function exists(key: string): boolean {
    const parsed = parseReviewKey(key)
    if (parsed === null) return false
    switch (parsed.kind) {
      case 'word':
        return vocab.has(parsed.id)
      case 'grammar':
        return (grammar.get(parsed.id)?.examples.length ?? 0) > 0
      case 'turn':
        return turnOf(parsed.id) !== null
      case 'drill':
        return drillItems.has(parsed.id)
      case 'ear':
        return earSets.has(parsed.id)
      case 'form':
        return formOf(parsed.id) !== null
    }
  }

  return {
    exists,
    candidates,
    question(key, options, avoid) {
      const all = candidates(key, options)
      const fresh = avoid === undefined ? all : all.filter((q) => !avoid.has(q.form))
      return pick(fresh.length > 0 ? fresh : all, options.random) ?? null
    },
  }
}

/**
 * キーの並びから、1回分の問題を作る。問題の形がなるべくばらけるようにする（BUG-009）。
 * 1. その回で使える形のうち、作れる問題の少ない形から順に、まだ形の決まっていない問題に1つずつ割り当てる
 *    （並べ替えなど、作れる問題が限られる形も、1回に1問以上は出る）
 * 2. 残りの問題は、その回でまだ使った回数の少ない形を選ぶ。同じなら直前と違う形、それも同じならランダム
 * chapterOf はフリガナの表示を決める章（覚えたときの章など）
 */
export function buildQuestions(index: PracticeIndex, keys: readonly string[], options: Omit<QuestionOptions, 'chapter'> & { chapterOf?: (key: string) => number | undefined }): PracticeQuestion[] {
  const { random } = options
  const candidates = keys
    .map((key) => {
      const chapter = options.chapterOf?.(key)
      return index.candidates(key, { audio: options.audio, random, ...(chapter === undefined ? {} : { chapter }), ...(options.learnedWords === undefined ? {} : { learnedWords: options.learnedWords }) })
    })
    .filter((c) => c.length > 0)
  const chosen: (PracticeQuestion | undefined)[] = candidates.map(() => undefined)
  const used = new Map<QuestionForm, number>()
  const choose = (i: number, q: PracticeQuestion) => {
    chosen[i] = q
    used.set(q.form, (used.get(q.form) ?? 0) + 1)
  }

  // 1. 形と問題の組み合わせを決める（二部マッチング）。並べ替えを最優先にし、次に作れる問題の少ない形から。
  //    すでに決めた形は外さず、問題の付け替えだけで次の形を入れる（できるだけ多くの形が1問ずつ出る）
  const offering = new Map<QuestionForm, number[]>()
  candidates.forEach((qs, i) => {
    for (const form of new Set(qs.map((q) => q.form))) offering.set(form, [...(offering.get(form) ?? []), i])
  })
  const priority = (form: QuestionForm) => (PRIORITY_FORMS.includes(form) ? 0 : 1)
  const order = shuffle([...offering.entries()], random).sort((a, b) => priority(a[0]) - priority(b[0]) || a[1].length - b[1].length)
  const formOf = new Map<number, QuestionForm>()
  const assign = (form: QuestionForm, visited: Set<number>): boolean => {
    for (const i of shuffle(offering.get(form) ?? [], random)) {
      if (visited.has(i)) continue
      visited.add(i)
      const current = formOf.get(i)
      if (current === undefined || assign(current, visited)) {
        formOf.set(i, form)
        return true
      }
    }
    return false
  }
  for (const [form] of order) assign(form, new Set())
  for (const [i, form] of formOf) {
    const q = pick(candidates[i]?.filter((c) => c.form === form) ?? [], random)
    if (q !== undefined) choose(i, q)
  }

  // 2. 残りは、使った回数の少ない形から（直前と同じ形はなるべく避ける）
  candidates.forEach((qs, i) => {
    if (chosen[i] !== undefined) return
    const fewest = Math.min(...qs.map((q) => used.get(q.form) ?? 0))
    const least = qs.filter((q) => (used.get(q.form) ?? 0) === fewest)
    const prev = chosen[i - 1]?.form
    const notPrev = least.filter((q) => q.form !== prev)
    const q = pick(notPrev.length > 0 ? notPrev : least, random)
    if (q !== undefined) choose(i, q)
  })
  return chosen.filter((q) => q !== undefined)
}
