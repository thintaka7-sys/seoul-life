// 単語の小テスト（GAME_SPEC 4-2）の、教材担当の確かめ用の一覧を書き出す（Phase 6 区切り1）。
// すべての章のイベントをファイルの順に遊んだとして、「覚えよう」ごとに、出る単語と、まちがいの選択肢になりうる単語（選ぶ順）を書く。
// 選ぶ順は、意味を選ぶ（日本語の長さで比べる）と聞いて選ぶ（韓国語の音節の数・音で比べる）で違うので、両方を書く（Phase 9 の前の見直し）。
// 選び方はゲームと同じ src/learning/practice/wordQuiz.ts を使う。
// 使い方：
//   npm run quiz:list                       e2e-output/quiz-list.md に書く（git には入れない）
//   npm run quiz:list -- --out <ファイル>    書く場所を変える

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { GENRE_LABELS, type Confusable, type GameEvent, type Vocab } from '../../src/data/types.ts'
import { avoidPairs, avoids, meaningsOverlap } from '../../src/learning/practice/confusables.ts'
import { isNear, syllableCount } from '../../src/learning/practice/closeness.ts'
import { WORD_QUIZ_DISTRACTORS, WORD_QUIZ_MAX, chapterLearnWords, chooseDistractors, distractorOrder, type DistractorCandidate, type DistractorTier } from '../../src/learning/practice/wordQuiz.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const DATA_DIR = join(ROOT, 'src', 'data')

function readFolder<T>(folder: string): T[] {
  const dir = join(DATA_DIR, folder)
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as T[])
}

/** まぎらわしいかもしれない組（意味の片方がもう片方を含む・韓国語の片方がもう片方を含む（2字以上）） */
export function confusable(a: Vocab, b: Vocab): string | null {
  // かっこの中・句読点・空白を除いて、片方がもう片方を含む（ゲームが、まちがいの選択肢どうしの重なりを見るのと同じ比べ方。confusables.ts）
  if (meaningsOverlap(a.japanese, b.japanese)) return '意味が重なる'
  const ko = [a.korean.replace(/[\s.?!]/g, ''), b.korean.replace(/[\s.?!]/g, '')]
  const shorter = (ko[0]?.length ?? 0) <= (ko[1]?.length ?? 0) ? ko[0] : ko[1]
  const longer = shorter === ko[0] ? ko[1] : ko[0]
  if (shorter !== undefined && longer !== undefined && shorter.length >= 2 && longer.includes(shorter)) return '韓国語が重なる'
  return null
}

const TIER_MARKS: Record<DistractorTier, string> = { 1: '①', 2: '②', 3: '③', 4: '④' }

/** 一覧に書く候補の数（選ぶ順の前から） */
const LISTED = 6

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
  /** 聞いて選ぶで、近い候補（①〜③で、空白の違いがなく、音節の差が1以内）が2つに足りない単語 */
  const shortOfNear: string[] = []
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
        details.push('| 出る単語 | 意味を選ぶ（日本語の長さ。選ぶ順） | 聞いて選ぶ（音節の数・音。選ぶ順） |', '|---|---|---|')
        for (const v of lookup(ids)) {
          // 選択肢にしない組で外した単語（外さなければ候補だったもの）
          const removed = distractorOrder(v, { ...sources, avoid: undefined }).filter((o) => avoids(avoid, v.id, o.vocab.id))
          for (const { vocab: d } of removed) {
            const pair = pairOf(v.id, d.id)
            const why = confusable(v, d)
            const key = [v.id, d.id].sort().join('|')
            if (why !== null && !warnings.has(key)) warnings.set(key, `- ⚠ ${word(v)} と ${word(d)}：${why}（${event.id}）→ **外した**（${pair?.id ?? ''}：${pair?.reasonJa ?? ''}）`)
          }
          const label = (d: Vocab) => {
            const why = confusable(v, d)
            if (why === null) return ''
            const pair = [v.id, d.id].sort().join('|')
            if (!warnings.has(pair)) warnings.set(pair, `- ⚠ ${word(v)} と ${word(d)}：${why}（${event.id}）`)
            return '⚠'
          }
          const cell = (order: DistractorCandidate[], by: 'korean' | 'japanese') => {
            if (order.length === 0) return '（候補なし。問題を作れない）'
            // 太字は、ゲームと同じ選び方（chooseDistractors）で選ばれるもの。選択肢どうしが重なって飛ばすものには印を付ける（区切り2）
            const { chosen, skipped } = chooseDistractors(order, avoid)
            const shown = order.filter((o, i) => i < LISTED || chosen.includes(o))
            const items = shown.map((o) => {
              const near = isNear(o.closeness) ? '' : '（遠い）'
              const size = by === 'korean' ? `${syllableCount(o.vocab.korean)}音節${o.closeness.sound > 0 ? `・音${o.closeness.sound}` : ''}` : `${[...o.vocab.japanese].length}字`
              const skip = skipped.includes(o) ? '（前の選択肢と重なるので選ばない）' : ''
              const text = `${label(o.vocab)}${TIER_MARKS[o.tier]}${word(o.vocab)}［${size}］${near}${skip}`
              return chosen.includes(o) ? `**${text}**` : text
            })
            const rest = order.length > shown.length ? `ほか${order.length - shown.length}語` : ''
            return [...items, rest].filter((x) => x !== '').join('<br>')
          }
          const listenOrder = distractorOrder(v, sources, undefined, 'korean')
          // ゲームが選ぶもの（選択肢どうしが重なるものを飛ばしたあと）のうち、近い候補の数
          const nearCount = chooseDistractors(listenOrder, avoid).chosen.filter((o) => o.tier !== 4 && isNear(o.closeness)).length
          if (nearCount < WORD_QUIZ_DISTRACTORS) shortOfNear.push(`- 第${event.chapter}章 ${event.id}：${word(v)}［${syllableCount(v.korean)}音節］（近い候補 ${nearCount}語）`)
          const flag = nearCount < WORD_QUIZ_DISTRACTORS ? '<br>⚑ 近い候補が足りない' : ''
          const removedCell = removed.length > 0 ? `<br>外した：${removed.map((o) => `~~${word(o.vocab)}~~`).join('・')}（選択肢にしない組）` : ''
          details.push(`| ${word(v)}<br>${GENRE_LABELS[v.genre]}・${syllableCount(v.korean)}音節・${[...v.japanese].length}字${flag}${removedCell} | ${cell(distractorOrder(v, sources, undefined, 'japanese'), 'japanese')} | ${cell(listenOrder, 'korean')} |`)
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
    '- まちがいの選択肢の範囲：① 覚えた単語・同じジャンル、② 覚えた単語・ほかのジャンル、③ 同じ「覚えよう」の単語、④ 同じ章の「覚えよう」の単語（まだ見ていない単語を含む）。',
    '- 選ぶ順（Phase 9 の前の見直し）：①〜③を先に、④は足りないときだけ。その中では正解に近いものから2つ選ぶ（太字が、ゲームが選ぶもの。ゲームでは近さが同じものの中はランダムなので、太字は一例）。',
    '- 選択肢どうしの重なり（区切り2。2026-12-27）：まちがいの選択肢の2つが、韓国語が同じ・かっこの中と句読点を除いた意味の片方がもう片方を含む（⚠ の「意味が重なる」と同じ。「ありがとうございます」と「ありがとう（タメ口）」、「さようなら（…）」の2つなど）・選択肢にしない組のときは、あとのほうを飛ばして次を選ぶ。表では「（前の選択肢と重なるので選ばない）」と書く。練習・今日の復習・リスニングも同じ。',
    '  - 意味を選ぶ：日本語の字数が近いもの（差が2字以内か1.5倍まで → 2倍まで → それより遠い）。',
    '  - 聞いて選ぶ：正解に空白がないなら空白のある言い方は後ろ → 音節の差が1以内 → 2 → それより遠い → 音の近さ（「音n」：1音節目の初声・中声、最後の音節が同じ数）。練習・今日の復習の「韓国語で何と言いますか」「（　）に入る言葉」も同じ比べ方。',
    '  - （遠い）：空白の違いがあるか、長さの差が近い段でないもの。⚑：聞いて選ぶで、近い候補が2つに足りない単語（下に一覧）。',
    '- 練習・今日の復習・リスニングでは、範囲が「覚えた単語（足りなければ全部の単語）」になる。並べ方は同じ。',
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
    `## ⚑ 聞いて選ぶで、近い候補が足りない単語（${shortOfNear.length}語）`,
    '',
    '覚えた単語が少ない（第1章など）か、長い言い方のため。遠い候補も使って問題は作る。',
    '',
    ...(shortOfNear.length === 0 ? ['なし'] : shortOfNear),
    '',
  ]
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, [...head, ...details].join('\n'), 'utf8')
  process.stdout.write(Buffer.from(`書き出しました：${out}（「覚えよう」${learnCount}か所・⚠ ${warnings.size}組・選択肢にしない組 ${pairs.length}組・近い候補が足りない単語 ${shortOfNear.length}語）\n`, 'utf8'))
}

main()
