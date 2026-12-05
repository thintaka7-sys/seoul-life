import { describe, expect, it } from 'vitest'
import type { Conversation, ConversationLine, ConversationTurn } from '../../data/types'
import {
  availableModes,
  canReveal,
  characterExpression,
  conversationReview,
  createSessionReducer,
  initialSession,
  isAnswering,
  lastWrittenMistake,
  orderedChoices,
  sessionPhase,
  shownLines,
  turnModel,
  type ConversationSession,
  type SessionAction,
} from './session'

const staff = (korean: string, extra: Partial<ConversationLine> = {}): ConversationLine => ({ speaker: 'cafe_staff', korean, pronunciation: 'ア', japanese: korean, ...extra })

/** 1往復の会話（Phase 1 の会話と同じ形） */
const single: Conversation = {
  id: 'cafe_002',
  chapter: 3,
  location: 'cafe',
  character: 'cafe_staff',
  turns: [
    {
      lines: [
        { speaker: 'cafe_staff', korean: '어서 오세요!', pronunciation: 'オソ オセヨ', japanese: 'いらっしゃいませ！' },
        { speaker: 'cafe_staff', korean: '뭐 드릴까요?', pronunciation: 'ムォ ドゥリルッカヨ', japanese: '何になさいますか？' },
      ],
      choices: [
        { korean: '아메리카노 주세요.', pronunciation: 'アメリカノ ジュセヨ', japanese: 'アメリカーノをください。', correct: true },
        { korean: '안녕히 계세요.', pronunciation: 'アンニョンヒ ゲセヨ', japanese: 'さようなら。', correct: false },
      ],
      freeAnswer: { prompt: 'アメリカーノを1杯ください', answers: ['아메리카노 한 잔 주세요.', '아메리카노 주세요.'] },
    },
  ],
  reviewed: true,
}

/** 3往復の会話：反応つきの質問 → lines のない質問 → 締めの台詞 */
const multi: Conversation = {
  ...single,
  id: 'cafe_010',
  turns: [
    {
      lines: [staff('뭐 드릴까요?')],
      choices: [
        { korean: '아메리카노 주세요.', pronunciation: 'アメリカノ ジュセヨ', japanese: 'アメリカーノ', correct: true, reply: [staff('아이스로 드릴까요?')] },
        { korean: '녹차 주세요.', pronunciation: 'ノクチャ ジュセヨ', japanese: '緑茶', correct: true, reply: [staff('녹차요?', { expression: 'troubled' }), staff('네, 알겠습니다.')] },
        { korean: '안녕히 계세요.', pronunciation: 'アンニョンヒ ゲセヨ', japanese: 'さようなら', correct: false, reply: [staff('네?')] },
        { korean: '아니요.', pronunciation: 'アニヨ', japanese: 'いいえ', correct: false },
      ],
      freeAnswer: { prompt: 'アメリカーノをください', answers: ['아메리카노 한 잔 주세요.'] },
    },
    {
      lines: [],
      choices: [{ korean: '네.', pronunciation: 'ネ', japanese: 'はい', correct: true }],
      freeAnswer: { prompt: 'はい', answers: ['네.'], reply: [staff('네!', { expression: 'smile' })] },
    },
    { lines: [staff('맛있게 드세요.')] },
  ],
}

function player(conversation: Conversation) {
  const reducer = createSessionReducer(conversation, 2)
  const play = (...actions: SessionAction[]): ConversationSession => actions.reduce(reducer, initialSession(conversation))
  return { reducer, play }
}

const next: SessionAction = { type: 'next' }

describe('1往復の会話', () => {
  const { reducer, play } = player(single)

  it('台詞を1つずつ見せ、すべて見せてから返事ができる', () => {
    let s = initialSession(single)
    expect(s.shownLines).toBe(1)
    expect(sessionPhase(single, s)).toBe('lines')
    expect(reducer(s, { type: 'choose', index: 0 })).toBe(s)
    s = reducer(s, next)
    expect(isAnswering(single, s)).toBe(true)
    expect(reducer(s, next)).toBe(s)
  })

  it('書く問題がない往復では「選ぶ」だけ。返事のない往復では答え方がない', () => {
    const turn = single.turns[0] as ConversationTurn
    const { freeAnswer: _omit, ...withoutFree } = turn
    expect(availableModes(withoutFree)).toEqual(['choice'])
    expect(availableModes(turn)).toEqual(['choice', 'write'])
    expect(availableModes({ lines: [staff('a')] })).toEqual([])
    const r = createSessionReducer({ ...single, turns: [withoutFree] }, 2)
    expect(r(r(initialSession(single), next), { type: 'setMode', mode: 'write' }).mode).toBe('choice')
  })

  it('間違えた選択肢は記録し、もう一度選べる', () => {
    const s = play(next, { type: 'choose', index: 1 })
    expect(s.wrongChoices).toEqual([1])
    expect(s.answer).toBeNull()
  })

  it('正解を選ぶと、その選択肢を主人公の返事にし、反応がなければ会話の最後になる', () => {
    const s = play(next, { type: 'choose', index: 1 }, { type: 'choose', index: 0 })
    expect(s.answer).toEqual({
      method: 'choice',
      line: { korean: '아메리카노 주세요.', pronunciation: 'アメリカノ ジュセヨ', japanese: 'アメリカーノをください。' },
      spacingNote: false,
      given: null,
      reply: [],
    })
    expect(sessionPhase(single, s)).toBe('end')
    expect(reducer(s, next)).toBe(s)
  })

  it('書いて正解なら、一致した正解を返事にする（同じ文の選択肢があれば読みも付ける）', () => {
    const s = play(next, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '아메리카노 주세요' })
    expect(s.answer).toMatchObject({ method: 'write', line: { korean: '아메리카노 주세요.', pronunciation: 'アメリカノ ジュセヨ' }, spacingNote: false })
  })

  it('同じ文の選択肢がない正解は、読みなし', () => {
    const s = play(next, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '아메리카노 한 잔 주세요' })
    expect(s.answer?.line).toEqual({ korean: '아메리카노 한 잔 주세요.', pronunciation: null, japanese: 'アメリカーノを1杯ください' })
  })

  it('分かち書きだけが違えば、正解にして注意を付ける', () => {
    const s = play(next, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '아메리카노한잔주세요' })
    expect(s.answer).toMatchObject({ method: 'write', spacingNote: true, line: { korean: '아메리카노 한 잔 주세요.' }, given: '아메리카노한잔주세요' })
  })

  it('間違えた回数を数え、決めた回数で「答えを見る」を出せる', () => {
    let s = play(next, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '커피' })
    expect(s.writeMisses).toBe(1)
    expect(s.lastJudge).toEqual({ kind: 'incorrect' })
    expect(canReveal(single, s, 2)).toBe(false)
    expect(reducer(s, { type: 'reveal' })).toBe(s)
    s = reducer(s, { type: 'submitWrite', text: '커피 주세요' })
    expect(canReveal(single, s, 2)).toBe(true)
    s = reducer(s, { type: 'reveal' })
    expect(s.answer).toMatchObject({ method: 'revealed', line: { korean: '아메리카노 한 잔 주세요.' } })
  })

  it('答えた後は、方法の切り替えも答えも受け付けない', () => {
    const s = play(next, { type: 'choose', index: 0 })
    expect(reducer(s, { type: 'setMode', mode: 'write' })).toBe(s)
    expect(reducer(s, { type: 'choose', index: 1 })).toBe(s)
  })
})

describe('数往復の会話', () => {
  const { reducer, play } = player(multi)

  it('答え → 反応を1つずつ → 次の往復 → 締めの台詞 → 最後、と進む', () => {
    let s = play({ type: 'choose', index: 1 })
    expect(sessionPhase(multi, s)).toBe('reply')
    expect(s.shownReply).toBe(0)
    s = reducer(s, next)
    expect(s.shownReply).toBe(1)
    s = reducer(s, next)
    expect(s.shownReply).toBe(2)
    s = reducer(s, next)
    // 2往復目は lines がないので、すぐ答える
    expect(s.turn).toBe(1)
    expect(sessionPhase(multi, s)).toBe('answer')
    expect(s.history).toHaveLength(1)
    s = reducer(s, { type: 'choose', index: 0 })
    s = reducer(s, next)
    expect(s.turn).toBe(2)
    expect(sessionPhase(multi, s)).toBe('end')
    expect(shownLines(multi, s).map((l) => `${l.kind}:${l.korean}`)).toEqual([
      'line:뭐 드릴까요?',
      'player:녹차 주세요.',
      'reply:녹차요?',
      'reply:네, 알겠습니다.',
      'player:네.',
      'line:맛있게 드세요.',
    ])
  })

  it('間違えた選択肢の反応を一時的に見せ、次に選び直すと消える', () => {
    let s = play({ type: 'choose', index: 2 })
    expect(shownLines(multi, s).at(-1)).toMatchObject({ kind: 'wrongReply', korean: '네?' })
    s = reducer(s, { type: 'choose', index: 3 })
    expect(s.wrongReply).toBeNull()
    s = reducer(s, { type: 'choose', index: 0 })
    expect(shownLines(multi, s).some((l) => l.kind === 'wrongReply')).toBe(false)
  })

  it('書いた答えの反応は freeAnswer.reply → 同じ文の選択肢の reply → 最初の正解の選択肢の reply の順で選ぶ', () => {
    // 1往復目：freeAnswer.reply がなく、同じ文の選択肢もない → 最初の正解（아메리카노）の反応
    let s = play({ type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '아메리카노 한 잔 주세요.' })
    expect(s.answer?.reply.map((l) => l.korean)).toEqual(['아이스로 드릴까요?'])
    // 2往復目：freeAnswer.reply がある
    s = reducer(reducer(s, next), next)
    expect(s.turn).toBe(1)
    expect(s.mode).toBe('write')
    s = reducer(s, { type: 'submitWrite', text: '네' })
    expect(s.answer?.reply.map((l) => l.korean)).toEqual(['네!'])
  })

  it('往復が変わると、間違いの記録と答えはリセットされる', () => {
    let s = play({ type: 'choose', index: 3 }, { type: 'choose', index: 0 }, next, next)
    expect(s.turn).toBe(1)
    expect(s.wrongChoices).toEqual([])
    expect(s.answer).toBeNull()
    s = reducer(s, { type: 'choose', index: 0 })
    expect(s.answer?.method).toBe('choice')
  })
})

describe('立ち絵の表情', () => {
  const { reducer, play } = player(multi)

  it('ふだんの台詞は normal', () => {
    expect(characterExpression(multi, initialSession(multi))).toBe('normal')
  })

  it('正解した直後は笑顔、反応の台詞も表情の指定がなければ笑顔', () => {
    let s = play({ type: 'choose', index: 0 })
    expect(characterExpression(multi, s)).toBe('smile')
    s = reducer(s, next)
    expect(characterExpression(multi, s)).toBe('smile')
  })

  it('台詞に書かれた表情は、自動の表情より優先する', () => {
    const s = play({ type: 'choose', index: 1 }, next)
    expect(shownLines(multi, s).at(-1)?.korean).toBe('녹차요?')
    expect(characterExpression(multi, s)).toBe('troubled')
    expect(characterExpression(multi, reducer(s, next))).toBe('smile')
  })

  it('間違えると困り顔（反応の台詞があっても、表情の指定がなければ困り顔）', () => {
    expect(characterExpression(multi, play({ type: 'choose', index: 3 }))).toBe('troubled')
    expect(characterExpression(multi, play({ type: 'choose', index: 2 }))).toBe('troubled')
    expect(characterExpression(multi, play({ type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: '커피' }))).toBe('troubled')
  })

  it('次の往復の台詞で元に戻る', () => {
    const s = play({ type: 'choose', index: 0 }, next, next, { type: 'choose', index: 0 }, next)
    expect(shownLines(multi, s).at(-1)?.korean).toBe('맛있게 드세요.')
    expect(characterExpression(multi, s)).toBe('normal')
  })

  it('「答えを見る」で進んだときは笑顔にしない', () => {
    const { reducer: r1, play: p1 } = player(single)
    let s = p1(next, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: 'x' }, { type: 'submitWrite', text: 'y' })
    s = r1(s, { type: 'reveal' })
    expect(characterExpression(single, s)).toBe('normal')
  })
})

describe('話して答える・答え方の引き継ぎ', () => {
  /** 書ける往復 → 選ぶだけの往復 → 書ける往復 → 締め */
  const mixed: Conversation = {
    ...single,
    id: 'cafe_011',
    turns: [
      {
        lines: [staff('뭐 드릴까요?')],
        choices: [{ korean: '아메리카노 한 잔 주세요.', pronunciation: 'アメリカノ ハン ジャン ジュセヨ', japanese: 'アメリカーノを1杯', correct: true }],
        freeAnswer: { prompt: 'アメリカーノを1杯ください', answers: ['아메리카노 한 잔 주세요.'] },
      },
      { lines: [staff('아이스로 드릴까요?')], choices: [{ korean: '네.', pronunciation: 'ネ', japanese: 'はい', correct: true }] },
      {
        lines: [staff('여기 있습니다.')],
        choices: [{ korean: '감사합니다.', pronunciation: 'カムサハムニダ', japanese: 'ありがとう', correct: true }],
        freeAnswer: { prompt: 'ありがとうございます', answers: ['감사합니다.'] },
      },
      { lines: [staff('안녕히 가세요.')] },
    ],
  }
  const reducer = createSessionReducer(mixed, 2)
  const from = (start: ConversationSession, ...actions: SessionAction[]) => actions.reduce(reducer, start)
  const speak = (...alternatives: string[]): SessionAction => ({ type: 'submitSpeech', alternatives })
  /** 「話す」が使える環境での操作 */
  const nextOk: SessionAction = { type: 'next', speakAvailable: true }
  const mode = (m: 'choice' | 'write' | 'speak', speakAvailable = true): SessionAction => ({ type: 'setMode', mode: m, speakAvailable })

  it('「話す」は、書く問題があり音声認識が使える往復だけで選べる', () => {
    expect(availableModes(mixed.turns[0], true)).toEqual(['choice', 'write', 'speak'])
    expect(availableModes(mixed.turns[0], false)).toEqual(['choice', 'write'])
    expect(availableModes(mixed.turns[1], true)).toEqual(['choice'])
  })

  it('選んだ答え方を覚え、使えない往復では選ぶにし、次に使える往復で戻す', () => {
    let s = from(initialSession(mixed, 'choice', true), mode('write'))
    expect(s).toMatchObject({ mode: 'write', preferred: 'write' })
    s = from(s, { type: 'submitWrite', text: '아메리카노 한 잔 주세요' }, nextOk)
    expect(s).toMatchObject({ turn: 1, mode: 'choice', preferred: 'write' })
    s = from(s, { type: 'choose', index: 0 }, nextOk)
    expect(s).toMatchObject({ turn: 2, mode: 'write', preferred: 'write' })
  })

  it('前の会話で選んでいた答え方で始める。「話す」が使えなければ「書く」にする', () => {
    expect(initialSession(mixed, 'speak', true)).toMatchObject({ mode: 'speak', preferred: 'speak' })
    expect(initialSession(mixed, 'speak', false)).toMatchObject({ mode: 'write', preferred: 'speak' })
    expect(initialSession(mixed, 'write', false)).toMatchObject({ mode: 'write' })
  })

  it('話して正解なら、一致した正解を返事にする（数字で認識されても正解、分かち書きの注意は出さない）', () => {
    const s = from(initialSession(mixed, 'speak', true), speak('아메리카노 1잔 주세요'))
    expect(s.answer).toMatchObject({ method: 'speak', spacingNote: false, line: { korean: '아메리카노 한 잔 주세요.', pronunciation: 'アメリカノ ハン ジャン ジュセヨ' } })
    expect(s.lastHeard).toBeNull()
  })

  it('通じなかったら聞き取った言葉を残し、書くと合わせて数えた回数で「答えを見る」を出す', () => {
    let s = from(initialSession(mixed, 'speak', true), speak('아메리카 노래', '아메리카노 래'))
    expect(s).toMatchObject({ lastHeard: '아메리카 노래', writeMisses: 1, answer: null })
    expect(characterExpression(mixed, s)).toBe('troubled')
    expect(canReveal(mixed, s, 2)).toBe(false)
    s = from(s, mode('write'), { type: 'submitWrite', text: '커피' })
    expect(s.writeMisses).toBe(2)
    expect(canReveal(mixed, s, 2)).toBe(true)
    s = from(s, mode('speak'))
    expect(s.lastHeard).toBeNull()
    expect(canReveal(mixed, s, 2)).toBe(true)
  })

  it('「話す」が使えなくなったら、「話す」には切り替えられない。話していない方法の答えは受け付けない', () => {
    const s = initialSession(mixed, 'write', false)
    expect(from(s, mode('speak', false))).toBe(s)
    expect(from(s, { type: 'setMode', mode: 'speak' })).toBe(s)
    expect(from(s, speak('아메리카노 한 잔 주세요'))).toBe(s)
  })

  it('次の往復に進むときに「話す」が使えなくなっていたら、「書く」で始める', () => {
    let s = from(initialSession(mixed, 'speak', true), speak('아메리카노 한 잔 주세요'), nextOk)
    s = from(s, { type: 'choose', index: 0 }, { type: 'next', speakAvailable: false })
    expect(s).toMatchObject({ turn: 2, mode: 'write', preferred: 'speak' })
  })
})

describe('選択の往復（kind: decision）', () => {
  const decision: Conversation = {
    ...single,
    id: 'cafe_011',
    turns: [
      {
        kind: 'decision',
        lines: [staff('케이크도 드릴까요?')],
        choices: [
          { korean: '네, 주세요.', pronunciation: 'ネ ジュセヨ', japanese: 'はい、ください。', correct: false, reply: [staff('네, 알겠습니다.')] },
          { korean: '아니요, 괜찮아요.', pronunciation: 'アニヨ ケンチャナヨ', japanese: 'いいえ、大丈夫です。', correct: false, reply: [staff('네.')] },
        ],
      },
      { lines: [staff('맛있게 드세요.')] },
    ],
  }
  const { reducer, play } = player(decision)

  it('答え方は「選ぶ」だけ（書く・話すは出さない）', () => {
    expect(availableModes(decision.turns[0], true)).toEqual(['choice'])
    expect(initialSession(decision, 'speak', true).mode).toBe('choice')
  })

  it('どれを選んでも進み、選んだものへの反応を見せる（正解・不正解なし）', () => {
    for (const [index, reply] of [
      [0, '네, 알겠습니다.'],
      [1, '네.'],
    ] as const) {
      let s = play(next, { type: 'choose', index })
      expect(s.answer).toMatchObject({ method: 'decision', reply: [{ korean: reply }] })
      expect(s.wrongChoices).toEqual([])
      s = reducer(s, next)
      expect(shownLines(decision, s).at(-1)).toMatchObject({ kind: 'reply', korean: reply })
      s = reducer(s, next)
      expect(s.turn).toBe(1)
    }
  })

  it('選んだ後の相手は、笑顔にも困り顔にもならない（台詞の表情の指定がなければ normal）', () => {
    const s = reducer(play({ type: 'choose', index: 1 }), next)
    expect(characterExpression(decision, s)).toBe('normal')
  })
})

describe('答えた後の見せ方（GAME_SPEC 4-0）', () => {
  const { reducer, play } = player(multi)

  it('間違えた答え（選んだ・書いた・話した）を、往復をまたいで古い順に残す', () => {
    let s = play({ type: 'choose', index: 2 }, { type: 'setMode', mode: 'write' }, { type: 'submitWrite', text: ' 커피 주세요 ' })
    expect(lastWrittenMistake(s)).toEqual({ turn: 0, method: 'write', given: '커피 주세요' })
    s = reducer(s, { type: 'submitWrite', text: '아메리카노 한 잔 주세요' })
    s = [next, next].reduce(reducer, s)
    expect(s.turn).toBe(1)
    // 次の往復では、前の往復の書いた間違いは「いまの往復の答え」に数えない
    expect(lastWrittenMistake(s)).toBeUndefined()
    expect(s.mistakes).toEqual([
      { turn: 0, method: 'choice', given: '안녕히 계세요.' },
      { turn: 0, method: 'write', given: '커피 주세요' },
    ])
  })

  it('正解の模範解答は正解の選択肢。正解として認める文には書く問題の正解も入る', () => {
    expect(turnModel(multi.turns[0])).toEqual({
      line: { korean: '아메리카노 주세요.', pronunciation: 'アメリカノ ジュセヨ', japanese: 'アメリカーノ' },
      answers: ['아메리카노 한 잔 주세요.', '아메리카노 주세요.'],
    })
    expect(turnModel(multi.turns[2])).toBeNull()
  })

  it('会話の最後のふり返りは、間違えた往復だけを、間違えた答えと正解で並べる', () => {
    const s = play({ type: 'choose', index: 3 }, { type: 'choose', index: 0 }, next, { type: 'choose', index: 0 }, next, next)
    const review = conversationReview(multi, s)
    expect(review.map((r) => [r.turn, r.mistakes.map((m) => m.given), r.model.line.korean])).toEqual([[0, ['아니요.'], '아메리카노 주세요.']])
    expect(conversationReview(multi, play({ type: 'choose', index: 0 }))).toEqual([])
  })
})

describe('選択肢の並べ替え（GAME_SPEC 4-4）', () => {
  /** いつも同じ値を返す乱数（0 に近いと、後ろの選択肢が前に来る） */
  const fixed = (v: number) => () => v
  const decisionTurn: ConversationTurn = {
    kind: 'decision',
    lines: [staff('케이크도 드릴까요?')],
    choices: [
      { korean: '네, 주세요.', pronunciation: 'ネ ジュセヨ', japanese: 'はい', correct: false },
      { korean: '아니요, 괜찮아요.', pronunciation: 'アニヨ ケンチャナヨ', japanese: 'いいえ', correct: false },
      { korean: '음…', pronunciation: 'ウム', japanese: 'うーん', correct: false },
    ],
  }
  const withDecision: Conversation = { ...multi, id: 'cafe_012', turns: [...multi.turns.slice(0, 2), decisionTurn, ...multi.turns.slice(2)] }
  const texts = (c: Conversation, s: ConversationSession) => orderedChoices(c, s).map((x) => x.choice.korean)

  it('問題の往復は並べ替える（正解が一番上とは限らない）。選択肢は1つも欠けない', () => {
    const s = initialSession(multi, 'choice', false, fixed(0))
    expect(texts(multi, s)).toEqual(['녹차 주세요.', '안녕히 계세요.', '아니요.', '아메리카노 주세요.'])
    expect(orderedChoices(multi, s).map((x) => x.index)).toEqual([1, 2, 3, 0])
    // 乱数によって、正解が一番上にならない並びがある
    const firsts = new Set([0, 0.3, 0.6, 0.99].map((v) => texts(multi, initialSession(multi, 'choice', false, fixed(v)))[0]))
    expect(firsts.size).toBeGreaterThan(1)
  })

  it('選択の往復（decision）と、選択肢のない往復は、書いた順のまま', () => {
    const s = initialSession(withDecision, 'choice', false, fixed(0))
    expect(s.choiceOrders[2]).toEqual([0, 1, 2])
    expect(s.choiceOrders[3]).toEqual([])
  })

  it('不正解を選んで選び直すあいだも、答え方を変えて戻っても、同じ順のまま', () => {
    const reducer = createSessionReducer(multi, 2)
    let s = initialSession(multi, 'choice', false, fixed(0.3))
    const before = texts(multi, s)
    s = reducer(s, { type: 'choose', index: 2 })
    s = reducer(s, { type: 'setMode', mode: 'write' })
    s = reducer(s, { type: 'setMode', mode: 'choice' })
    s = reducer(s, { type: 'choose', index: 3 })
    expect(texts(multi, s)).toEqual(before)
    expect(s.wrongChoices).toEqual([2, 3])
  })

  it('選ぶ操作・間違えた選択肢の記録は、並べ替えた後の位置ではなく、教材の選択肢を指す', () => {
    const reducer = createSessionReducer(multi, 2)
    let s = initialSession(multi, 'choice', false, fixed(0))
    // 画面の一番上（教材の 1 番：녹차 주세요.）、2番目（教材の 2 番：안녕히 계세요.）
    const [top, second] = orderedChoices(multi, s)
    expect(top?.index).toBe(1)
    s = reducer(s, { type: 'choose', index: second?.index ?? -1 })
    expect(s.wrongChoices).toEqual([2])
    expect(s.mistakes).toEqual([{ turn: 0, method: 'choice', given: '안녕히 계세요.' }])
    expect(s.wrongReply).toEqual([staff('네?')])
    s = reducer(s, { type: 'choose', index: top?.index ?? -1 })
    expect(s.answer).toMatchObject({ method: 'choice', line: { korean: '녹차 주세요.' } })
  })

  it('次の往復に進んでも、往復ごとの順は会話を始めたときのまま（会話を見返すと、また並べ替わる）', () => {
    const reducer = createSessionReducer(multi, 2)
    const s0 = initialSession(multi, 'choice', false, fixed(0))
    const s1 = [{ type: 'choose', index: 0 } as const, next, next].reduce(reducer, s0)
    expect(s1.turn).toBe(1)
    expect(s1.choiceOrders).toBe(s0.choiceOrders)
    expect(initialSession(multi, 'choice', false, fixed(0.99)).choiceOrders[0]).not.toEqual(s0.choiceOrders[0])
  })
})
