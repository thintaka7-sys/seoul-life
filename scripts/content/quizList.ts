// 単語の小テスト（GAME_SPEC 4-2）の、教材担当の確かめ用の一覧を書き出す（Phase 6 区切り1）。
// 第1〜10章のイベントをファイルの順に遊んだとして、「覚えよう」ごとに、出る単語と、まちがいの選択肢になりうる単語（選ぶ順）を書く。
// 選び方はゲームと同じ src/learning/practice/wordQuiz.ts を使う。
// 使い方：
//   npm run quiz:list                       e2e-output/quiz-list.md に書く（git には入れない）
//   npm run quiz:list -- --out <ファイル>    書く場所を変える

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { GENRE_LABELS, type Confusable, type GameEvent, type Vocab } from '../../src/data/types.ts'
import { avoidPairs, avoids } from '../../src/learning/practice/confusables.ts'
import { WORD_QUIZ_DISTRACTORS, WORD_QUIZ_MAX, chapterLearnWords, distractorOrder, type DistractorTier } from '../../src/learning/practice/wordQuiz.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const DATA_DIR = join(ROOT, 'src', 'data')

function readFolder<T>(folder: string): T[] {
  const dir = join(DATA_DIR, folder)
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as T[])
}

/** 意味の比べ方：かっこの中・句読点・空白を除く */
function plainJa(text: string): string {
  return text.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[、。！？!?「」『』・〜~\s]/g, '')
}

/** まぎらわしいかもしれない組（意味の片方がもう片方を含む・韓国語の片方がもう片方を含む（2字以上）） */
export function confusable(a: Vocab, b: Vocab): string | null {
  const ja = [plainJa(a.japanese), plainJa(b.japanese)]
  if (ja[0] !== '' && ja[1] !== '' && (ja[0]?.includes(ja[1] ?? '') || ja[1]?.includes(ja[0] ?? ''))) return '意味が重なる'
  const ko = [a.korean.replace(/[\s.?!]/g, ''), b.korean.replace(/[\s.?!]/g, '')]
  const shorter = (ko[0]?.length ?? 0) <= (ko[1]?.length ?? 0) ? ko[0] : ko[1]
  const longer = shorter === ko[0] ? ko[1] : ko[0]
  if (shorter !== undefined && longer !== undefined && shorter.length >= 2 && longer.includes(shorter)) return '韓国語が重なる'
  return null
}

const TIER_LABELS: Record<DistractorTier, string> = {
  1: '① 覚えた単語・同じジャンル',
  2: '② 覚えた単語・ほかのジャンル',
  3: '③ 同じ「覚えよう」の単語',
  4: '④ 同じ章の「覚えよう」の単語',
}

const word = (v: Vocab) => `${v.korean}（${v.japanese}）`

function main() {
  const args = process.argv.slice(2)
  const outIndex = args.indexOf('--out')
  const out = resolve(outIndex >= 0 && args[outIndex + 1] !== undefined ? args[outIndex + 1] : join(ROOT, 'e2e-output', 'quiz-list.md'))

  const vocabulary = readFolder<Vocab>('vocabulary')
  const events = readFolder<GameEvent>('events')
  const pairs = readFolder<Confusable>('confusables')
  const avoid = avoidPairs(pairs)
  const pairOf = (a: string, b: string) => pairs.find((p) => p.words.includes(a) && p.words.includes(b))
  const byId = new Map(vocabulary.map((v) => [v.id, v]))
  const lookup = (ids: readonly string[]) => ids.flatMap((id) => byId.get(id) ?? [])

  const learned: string[] = []
  const details: string[] = []
  const warnings = new Map<string, string>()
  let learnCount = 0
  let wordCount = 0
  let chapter = 0

  for (const event of events) {
    event.steps.forEach((step, stepIndex) => {
      if (step.type !== 'learn') return
      const ids = [...new Set(step.vocabulary)]
      if (ids.length > 0) {
        if (event.chapter !== chapter) {
          chapter = event.chapter
          details.push(`## 第${chapter}章`, '')
        }
        learnCount++
        wordCount += ids.length
        const sources = { learned: lookup(learned), sameLearn: lookup(ids), chapter: lookup(chapterLearnWords(events, event.chapter)), avoid }
        const many = ids.length > WORD_QUIZ_MAX ? `。${WORD_QUIZ_MAX}語より多いので、この中からランダムに${WORD_QUIZ_MAX}語` : ''
        details.push(`### ${event.id}（${event.objectiveJa ?? ''}）の「覚えよう」（${stepIndex + 1}段目）`, '', `単語 ${ids.length}語${many}。このときに覚えている単語：${learned.length}語`, '')
        details.push('| 出る単語 | まちがいの選択肢になりうる単語（選ぶ順。2つ選ぶ） |', '|---|---|')
        for (const v of lookup(ids)) {
          const order = distractorOrder(v, sources)
          // 選択肢にしない組で外した単語（外さなければ候補だったもの）
          const removed = distractorOrder(v, { ...sources, avoid: undefined }).filter((o) => avoids(avoid, v.id, o.vocab.id))
          const cells: string[] = []
          for (const { vocab: d } of removed) {
            const pair = pairOf(v.id, d.id)
            const why = confusable(v, d)
            const key = [v.id, d.id].sort().join('|')
            if (why !== null && !warnings.has(key)) warnings.set(key, `- ⚠ ${word(v)} と ${word(d)}：${why}（${event.id}）→ **外した**（${pair?.id ?? ''}：${pair?.reasonJa ?? ''}）`)
          }
          let before = 0
          for (const tier of [1, 2, 3, 4] as const) {
            const items = order.filter((o) => o.tier === tier).map((o) => o.vocab)
            if (items.length === 0) continue
            if (before >= WORD_QUIZ_DISTRACTORS) {
              cells.push(`${TIER_LABELS[tier]}：${items.length}語（使わない）`)
              continue
            }
            const listed = items.map((d) => {
              const why = confusable(v, d)
              if (why === null) return word(d)
              const pair = [v.id, d.id].sort().join('|')
              if (!warnings.has(pair)) warnings.set(pair, `- ⚠ ${word(v)} と ${word(d)}：${why}（${event.id}）`)
              return `⚠${word(d)}`
            })
            cells.push(`${TIER_LABELS[tier]}：${listed.join('・')}`)
            before += items.length
          }
          if (removed.length > 0) cells.push(`外した：${removed.map((o) => `~~${word(o.vocab)}~~`).join('・')}（選択肢にしない組）`)
          details.push(`| ${word(v)}<br>${GENRE_LABELS[v.genre]} | ${cells.length === 0 ? '（候補なし。問題を作れない）' : cells.join('<br>')} |`)
        }
        details.push('')
      }
      for (const id of step.vocabulary) if (!learned.includes(id)) learned.push(id)
    })
  }

  const head = [
    '# 単語の小テストの一覧（教材担当の確かめ用）',
    '',
    `- 作った日時：${new Date().toISOString()}（\`npm run quiz:list\`。教材が変わったら作り直す。git には入れない）`,
    `- 決まり（GAME_SPEC 4-2）：「覚えよう」の単語から${WORD_QUIZ_MAX}語まで、1語1問。意味を選ぶ・聞いて選ぶを交互に出し、選択肢は正解を入れて3つ。`,
    '- まちがいの選択肢は、①→②→③→④の順に2つ選ぶ（同じ番号の中はランダム）。①②で2つに足りれば、③④は使わない。②も、①で足りれば使わない。',
    '- 正解の単語と、日本語の意味か韓国語が同じ単語は、はじめから入れない。',
    '- 第10章の訪問（好きな順）は、ファイルの順に遊んだとして数えている。',
    '- ⚠：意味の片方がもう片方を含む、または韓国語の片方がもう片方を含む（2字以上）組。まぎらわしいかを見てほしい所（機械で探した目安）。',
    `- 選択肢にしない組（src/data/confusables/。教材担当が決めた${pairs.length}組）は、おたがいの選択肢にしない。表では「外した：~~単語~~」と書く。練習・今日の復習・リスニングの選択肢でも同じ。外した組は、⚠ の一覧にも「→ 外した」と書く（小テストでは使わない順番（③④）の組も載せる）。`,
    '',
    `「覚えよう」${learnCount}か所・単語${wordCount}語（のべ）。⚠ の組 ${warnings.size}組（うち 外した組 ${[...warnings.values()].filter((w) => w.includes('**外した**')).length}組）。`,
    '',
    '## 選択肢にしない組（src/data/confusables/）',
    '',
    '| ID | 組 | 理由 |',
    '|---|---|---|',
    ...pairs.map((p) => `| ${p.id} | ${lookup(p.words).map(word).join(' と ')} | ${p.reasonJa} |`),
    '',
    '## ⚠ の組の一覧',
    '',
    ...(warnings.size === 0 ? ['なし'] : [...warnings.values()]),
    '',
  ]
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, [...head, ...details].join('\n'), 'utf8')
  process.stdout.write(Buffer.from(`書き出しました：${out}（「覚えよう」${learnCount}か所・⚠ ${warnings.size}組・選択肢にしない組 ${pairs.length}組）\n`, 'utf8'))
}

main()
