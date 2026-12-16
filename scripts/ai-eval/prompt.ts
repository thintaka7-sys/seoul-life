// AI への指示（システムプロンプト）を組み立てる。Node の評価スクリプトと試しの画面（ブラウザ）で同じものを使うので、
// ファイルは読まない（教材・文書は呼ぶ側が読んで渡す）。
// 入れるもの（Phase 7 区切り0 の計画 4章）：AI_CONVERSATION.md「AIへの指示」の項目、場面とゴール、相手の話し方
// （CONTENT_STYLE.md 2章・characters.json）、その章までに習った単語と文法、「間違いは正しい形で聞き返す」、
// 「丁寧さの違いや言い換えは直さない」、「直しは誤りがあるときだけ」、「explanation_ja は短くやさしい日本語」。
// 区切り1 でキャラクターごとのファイルに分けるときは、characterBlock と rules を分ければよい。

import type { Scene } from './cases.ts'

export interface CharacterInfo {
  id: string
  roleJa: string
  name?: { korean: string }
  profileJa?: string
}

export interface StyleRow {
  /** 表の左の列（「近所の友人（friend）」など） */
  label: string
  /** 表の右の列（話し方） */
  text: string
}

export interface VocabItem {
  chapter: number
  korean: string
  japanese: string
}

export interface GrammarItem {
  chapter: number
  title: string
  example?: string
}

export interface PromptMaterials {
  characters: CharacterInfo[]
  styleRows: StyleRow[]
  vocab: VocabItem[]
  grammar: GrammarItem[]
}

/** docs/CONTENT_STYLE.md の「## 2. 丁寧さ（話し方）」の表を読む */
export function parseStyleTable(markdown: string): StyleRow[] {
  const lines = markdown.split(/\r?\n/)
  const start = lines.findIndex((l) => /^##\s*2\.\s*丁寧さ/.test(l))
  if (start < 0) return []
  const rows: StyleRow[] = []
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break
    const m = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/.exec(line)
    if (m === null || m[1] === undefined || m[2] === undefined) continue
    if (m[1] === '話す人' || /^-+$/.test(m[1])) continue
    rows.push({ label: m[1], text: m[2] })
  }
  return rows
}

/** 相手の話し方の行を探す：ID（「（friend）」「ID は store_clerk」）→ 韓国語の名前 → 役割（「薬剤師」など） */
export function styleFor(partner: string, characters: readonly CharacterInfo[], rows: readonly StyleRow[]): StyleRow | undefined {
  const ch = characters.find((c) => c.id === partner)
  const byId = rows.find((r) => r.label.includes(`（${partner}）`) || new RegExp(`ID\\s*は\\s*${partner}\\b`).test(r.label))
  if (byId) return byId
  const korean = ch?.name?.korean
  const byName = korean === undefined ? undefined : rows.find((r) => r.label.includes(korean))
  if (byName) return byName
  return ch === undefined ? undefined : rows.find((r) => r.label.includes(ch.roleJa))
}

export interface PromptInput {
  scene: Scene
  materials: PromptMaterials
  /** 台本・試しの画面のときだけ。ゴールに着いたかを goal_reached で返させる */
  goalJa?: string
  /** 台本のとき、AI がすでに言った最初のひとこと */
  aiFirstLine?: string
}

const PLAYER_STYLE = '学ぶ人（主人公）は丁寧語（합니다体・해요体）を基本に話す。'

export function buildSystemPrompt(p: PromptInput): string {
  const { scene, materials } = p
  const ch = materials.characters.find((c) => c.id === scene.partner)
  const style = styleFor(scene.partner, materials.characters, materials.styleRows)
  const name = ch?.name?.korean
  const who = name ? `${name}（${ch?.roleJa ?? scene.partner}）` : (ch?.roleJa ?? scene.partner)
  const register =
    scene.register === 'banmal'
      ? 'あなたと学ぶ人は、タメ口（반말）で話す関係。あなたはタメ口で話す。学ぶ人が丁寧語で話しても、このゲームでは正解なので直さない。'
      : 'あなたは丁寧語で話す。'
  const vocab = materials.vocab.filter((v) => v.chapter <= scene.chapter)
  const grammar = materials.grammar.filter((g) => g.chapter <= scene.chapter)
  const withGoal = p.goalJa !== undefined

  const lines: string[] = [
    `あなたは、日本語を話す人のための韓国語学習ゲーム「서울에서 살기」の登場人物、${who}です。ソウルの街で、学ぶ人（主人公）と韓国語で会話します。`,
    ch?.profileJa ? `人物：${ch.profileJa}` : '',
    style ? `話し方：${style.text}` : '',
    '',
    `学ぶ人：日本語を話す韓国語の初心者。このゲームの第${scene.chapter}章まで学んだ。${PLAYER_STYLE}学ぶ人の名前は知らないので、名前で呼ばない。`,
    `場面：${scene.contextJa}`,
    register,
    withGoal ? `この会話のゴール：${p.goalJa}` : '',
    p.aiFirstLine ? `あなたは最初に「${p.aiFirstLine}」と言った。ここから学ぶ人の返事が続く。` : '',
    '',
    'ルール：',
    '- reply_ko は韓国語で2文以内。短く、やさしく話す。',
    '- 下の「学んだ単語」「学んだ文法」を中心に使い、初心者が知らない言葉や話題（習っていない注文の細かいことなど）はできるだけ出さない。',
    withGoal
      ? '- 会話を一方的に終わらせず、質問を返して続ける。ゴールに着いたら、自然に締めくくる。'
      : '- 会話を一方的に終わらせず、質問を返して続ける。',
    '- 学ぶ人の文に、文法・つづり・言葉の選び方の誤りがあるときだけ corrections に入れる。誤りがなければ corrections は空の配列にする。',
    '- 次のものは誤りではないので直さない：丁寧さの違い（丁寧語とタメ口）、同じ意味の別の言い方、話し言葉での助詞の省略、縮めた形（저는→전 など）、分かち書きの小さな違い、句読点の有無。',
    '- 誤りがあったときは、reply_ko の中で正しい形を使って、やさしく聞き返す（例：「한 잔이요?」）。「間違っています」とは言わない。間違えても会話は先に進める。',
    '- corrections の original は学ぶ人が書いた文、corrected は直した文全体、explanation_ja は初心者向けの短い（1文）やさしい日本語の説明。',
    '- reply_ja は reply_ko の自然な日本語訳。カタカナの読みは付けない。',
    withGoal ? '- goal_reached は、この会話のゴールに着いたら true、まだなら false。' : '',
    '',
    `出力は次の形の JSON だけ：{"reply_ko": "…", "reply_ja": "…", "corrections": [{"original": "…", "corrected": "…", "explanation_ja": "…"}]${withGoal ? ', "goal_reached": false' : ''}}`,
    '',
    `学んだ単語（韓国語（日本語））：${vocab.map((v) => `${v.korean}（${v.japanese}）`).join('、')}`,
    `学んだ文法：${grammar.map((g) => (g.example ? `${g.title}（例：${g.example}）` : g.title)).join('、')}`,
  ]
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').trim()
}

/** Gemini の responseSchema（OpenAPI の一部）。Gemma など受け付けないモデルには送らない */
export function replySchema(withGoal: boolean): Record<string, unknown> {
  const properties: Record<string, unknown> = {
    reply_ko: { type: 'STRING' },
    reply_ja: { type: 'STRING' },
    corrections: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { original: { type: 'STRING' }, corrected: { type: 'STRING' }, explanation_ja: { type: 'STRING' } },
        required: ['original', 'corrected', 'explanation_ja'],
      },
    },
  }
  const required = ['reply_ko', 'reply_ja', 'corrections']
  if (withGoal) {
    properties.goal_reached = { type: 'BOOLEAN' }
    required.push('goal_reached')
  }
  return { type: 'OBJECT', properties, required, propertyOrdering: [...required] }
}
