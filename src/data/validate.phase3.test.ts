// Phase 3 で足した教材の形（おはなし・読み物・メニュー・注文・glosses・figures・forms・章・イベントの新しい項目）の検証。
// 書き方は docs/CONTENT_FORMAT.md 19〜27章。

import { describe, expect, it } from 'vitest'
import { loadContent, type ContentInput } from './validate'

const line = (korean: string, pronunciation: string, extra: Record<string, unknown> = {}) => ({ speaker: 'cafe_staff', korean, pronunciation, japanese: '訳', ...extra })

const vocab = (id: string, korean: string, pronunciation: string, extra: Record<string, unknown> = {}) => ({
  id,
  korean,
  pronunciation,
  japanese: '意味',
  partOfSpeech: 'noun',
  genre: 'food_drink',
  level: 1,
  reviewed: false,
  ...extra,
})

const validMenu = {
  id: 'menu_001',
  location: 'cafe',
  titleJa: 'メニュー',
  currency: { korean: '원', pronunciation: 'ウォン' },
  items: [
    { key: 'americano', display: 'board', vocab: 'vocab_002', price: 4500, pricePronunciation: 'サチョノベグォン', counter: '잔', reply: [line('좋아요.', 'チョアヨ')] },
    { key: 'cheesecake', display: 'showcase', vocab: 'vocab_003', price: 5500, pricePronunciation: 'オチョノベグォン', image: 'cheesecake', counter: '개', reply: [line('맛있어요.', 'マシッソヨ')] },
  ],
  reviewed: false,
}

const validOrder = {
  id: 'order_001',
  chapter: 3,
  location: 'cafe',
  character: 'cafe_staff',
  menu: 'menu_001',
  task: '好きなものを注文しよう',
  lines: [line('주문하시겠어요?', 'チュムナシゲッソヨ')],
  counts: [{ korean: '한 잔', pronunciation: 'ハン ジャン', number: 1, counter: '잔', confirm: [line('한 잔이요.', 'ハン ジャニヨ')] }],
  endings: [{ korean: '주세요', pronunciation: 'ジュセヨ' }, { korean: '요', attached: true }],
  closing: [line('네.', 'ネ')],
  notOnMenu: [line('없어요.', 'オプソヨ')],
  unclear: [line('네?', 'ネ')],
  reviewed: false,
}

const validStory = {
  id: 'story_001',
  chapter: 1,
  titleJa: '到着',
  bgm: 'story',
  beats: [
    { type: 'scene', background: 'airport', image: 'arrival' },
    { type: 'narration', textJa: '空港に着いた。' },
    { type: 'line', speaker: 'cafe_staff', korean: '커피 주세요.', pronunciation: 'コピ ジュセヨ', japanese: 'コーヒーをください。' },
    { type: 'sign', korean: '입국', pronunciation: 'イプクク', japanese: '入国' },
    {
      type: 'choice',
      choices: [
        { korean: '네.', pronunciation: 'ネ', japanese: 'はい。', reply: [line('네.', 'ネ')] },
        { korean: '아니요.', pronunciation: 'アニヨ', japanese: 'いいえ。', reply: [line('네?', 'ネ')] },
      ],
    },
    { type: 'sfx', id: 'door_bell' },
    { type: 'bgm', id: 'none' },
    { type: 'scene', call: 'teacher', image: null },
  ],
  reviewed: false,
}

const validReading = {
  id: 'reading_001',
  chapter: 1,
  titleJa: 'メモ',
  style: 'memo',
  lines: [{ korean: '커피 좋아요.', pronunciation: 'コピ ジョアヨ', japanese: 'コーヒーが好きです。' }],
  questions: [
    { type: 'choice', questionJa: '何が好き？', choices: [{ textJa: 'コーヒー', correct: true }, { korean: '케이크', pronunciation: 'ケイク', japanese: 'ケーキ', correct: false }] },
    { type: 'number', questionJa: 'いくら？', digits: '4500' },
    { type: 'write', questionJa: '韓国語で書こう', answers: ['커피'] },
    { type: 'find', questionJa: '探して押そう', answer: '좋아요' },
  ],
  reviewed: false,
}

const msg = { type: 'message', textJa: 'a' }
const event = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  chapter: 1,
  location: 'home',
  requires: [],
  objectiveJa: '目標',
  actionJa: '始める',
  steps: [msg],
  ...extra,
})

const balance = {
  xp: { learnWord: 2, conversationChoice: 10, conversationWrite: 15, eventComplete: 20, hangulLesson: 20, listening: 3, review: 3, drillItem: 2, chapterTest: 30, readingQuestion: 5, order: 15, book: 20, note: 10 },
  furiganaAlwaysUntilChapter: 3,
  initialLocations: ['home'],
  startLocation: 'home',
  writeAttemptsBeforeReveal: 2,
  hangulQuizQuestions: 8,
  hangulPassPercent: 80,
  listeningQuestionsPerRound: 5,
  review: { intervalsDays: [1, 3, 7, 14, 30], masteredDays: 14, dailyLimit: 20 },
  practiceQuestions: 10,
  drillQuestions: 10,
  testQuestions: 10,
  testPassPercent: 80,
  earQuestions: 10,
  noteQuestions: 5,
  noteXpPerDay: 3,
  stampActivities: ['review'],
  levels: { thresholds: [0, 100, 250], stepAfter: 200 },
  coins: { eventComplete: 20, chapterClear: 50, chapterTest: 50 },
  stampMilestones: [{ days: 3, coins: 30 }],
  room: {
    movedInAfter: 'event_001',
    slots: [
      { id: 'wall_left', nameJa: '壁（左）', kind: 'wall', x: 7.5, y: 34, layer: 2 },
      { id: 'rug', nameJa: 'ラグ', kind: 'rug', x: 62.5, y: 76.5, layer: 1 },
    ],
  },
}

const base: ContentInput = {
  districts: { 'd.json': [{ id: 'town', nameJa: '家の近く', map: 'town' }] },
  locations: { 'l.json': [{ id: 'cafe', nameJa: 'カフェ', district: 'town', bgm: 'cafe' }, { id: 'home', nameJa: '自宅', district: 'town' }] },
  characters: { 'c.json': [{ id: 'cafe_staff', roleJa: '店員' }, { id: 'teacher', roleJa: '先生' }] },
  chapters: { 'ch.json': [1, 2, 3].map((chapter) => ({ chapter, titleJa: `第${chapter}章`, goalJa: 'できること', allDoneJa: `第${chapter}章までクリア` })) },
  achievements: {},
  furniture: {},
  confusables: {},
  vocabulary: { 'v.json': [vocab('vocab_001', '커피', 'コピ'), vocab('vocab_002', '아메리카노', 'アメリカノ'), vocab('vocab_003', '치즈케이크', 'チジュケイク')] },
  grammar: {},
  conversations: {},
  columns: {},
  events: {},
  hangulLessons: {},
  listening: {},
  drills: {},
  chapterTests: {},
  earSets: {},
  stories: {},
  readings: {},
  books: {},
  menus: {},
  orders: {},
  balance: { 'balance.json': balance },
}

const with_ = (patch: Partial<ContentInput>) => loadContent({ ...base, ...patch })
const messages = (r: ReturnType<typeof loadContent>) => r.issues.map((i) => `${i.path}: ${i.message}`)

describe('章の一覧（19-1）', () => {
  it('正しければ章の順に読み込む', () => {
    const r = with_({ chapters: { 'ch.json': [{ chapter: 2, titleJa: '自己紹介', goalJa: 'a' }, { chapter: 1, titleJa: '到着', goalJa: 'b' }] } })
    expect(r.issues).toEqual([])
    expect(r.chapters.map((c) => c.chapter)).toEqual([1, 2])
  })

  it('同じ章が2回あれば後の方を除外する。題にハングルは入れられない', () => {
    const dup = with_({ chapters: { 'ch.json': [{ chapter: 1, titleJa: 'a', goalJa: 'b' }, { chapter: 1, titleJa: 'c', goalJa: 'd' }] } })
    expect(dup.chapters.map((c) => c.titleJa)).toEqual(['a'])
    expect(with_({ chapters: { 'ch.json': [{ chapter: 1, titleJa: '카페', goalJa: 'b' }] } }).chapters).toEqual([])
  })

  it('すべてのイベントを終えたときの言葉（allDoneJa。Phase 8 の Q5）：いちばん後ろの章（イベントのある章）にないと知らせる。ほかの章にはなくてよい。ハングルは入れられない', () => {
    const chapters = (last: Record<string, unknown>) => ({ 'ch.json': [{ chapter: 1, titleJa: 'a', goalJa: 'b' }, { chapter: 2, titleJa: 'c', goalJa: 'd' }, { chapter: 3, titleJa: 'e', goalJa: 'f', ...last }] })
    const events = { 'e.json': [event('event_001'), event('event_002', { chapter: 3, requires: ['event_001'] })] }
    const with2 = (patch: Partial<ContentInput>) => with_({ events, ...patch })
    const ok = with2({ chapters: chapters({ allDoneJa: '第3章までクリアしました！' }) })
    expect(ok.issues.filter((i) => i.path === 'allDoneJa')).toEqual([])
    expect(ok.chapters.find((c) => c.chapter === 3)?.allDoneJa).toBe('第3章までクリアしました！')
    const missing = with2({ chapters: chapters({}) })
    expect(missing.issues.filter((i) => i.path === 'allDoneJa').map((i) => i.message)).toEqual(['いちばん後ろの章（第3章）に、すべてのイベントを終えたときの言葉（allDoneJa）がありません'])
    const hangul = with2({ chapters: chapters({ allDoneJa: '클리어' }) })
    expect(hangul.issues.some((i) => i.id === '第3章' && i.path === 'allDoneJa')).toBe(true)
    // イベントのない章（第2部の先の章など）は、言葉がなくてよい
    expect(with_({ chapters: chapters({}) }).issues.filter((i) => i.path === 'allDoneJa')).toEqual([])
  })
})

describe('施設の BGM', () => {
  it('BGM のID以外は書けない', () => {
    expect(with_({}).locations.find((l) => l.id === 'cafe')?.bgm).toBe('cafe')
    expect(with_({ locations: { 'l.json': [{ id: 'home', nameJa: '自宅', district: 'town', bgm: 'jazz' }] } }).locations).toEqual([])
  })
})

describe('glosses（21章）', () => {
  const conv = (glosses: unknown) =>
    with_({
      conversations: {
        's.json': [
          {
            id: 'cafe_001',
            chapter: 3,
            location: 'cafe',
            character: 'cafe_staff',
            turns: [{ task: '返事しよう', lines: [line('이름이 뭐예요?', 'イルミ ムォエヨ', { glosses })], choices: [{ korean: '네.', pronunciation: 'ネ', japanese: 'はい。', correct: true }] }],
            reviewed: false,
          },
        ],
      },
    })

  it('単語につなぐ語句と、読み・意味を直接書く語句を書ける', () => {
    const r = conv([
      { text: '이름이', vocab: 'vocab_001', noteJa: '이름＋이' },
      { text: '뭐예요', pronunciation: 'ムォエヨ', japanese: '何ですか' },
    ])
    expect(r.issues).toEqual([])
    expect(r.conversations[0]?.turns[0]?.lines[0]?.glosses).toHaveLength(2)
  })

  it('文の中にない語句・まとまりの一部・句読点つきは書けない', () => {
    expect(messages(conv([{ text: '커피', vocab: 'vocab_001' }]))[0]).toContain('glosses[0].text')
    expect(conv([{ text: '이름', vocab: 'vocab_001' }]).conversations).toEqual([])
    expect(conv([{ text: '뭐예요?', pronunciation: 'ムォエヨ', japanese: '何' }]).conversations).toEqual([])
  })

  it('vocab を書いたら読み・意味は書かない。vocab がなければ読み・意味が必須。存在しない単語は使えない', () => {
    expect(conv([{ text: '이름이', vocab: 'vocab_001', japanese: '名前が' }]).conversations).toEqual([])
    expect(conv([{ text: '뭐예요', japanese: '何ですか' }]).conversations).toEqual([])
    expect(conv([{ text: '이름이', vocab: 'vocab_999' }]).conversations).toEqual([])
  })

  it('読みの区切りは語句と合わせる。同じ語句は2回書けない', () => {
    expect(conv([{ text: '이름이 뭐예요', pronunciation: 'イルミムォエヨ', japanese: '名前は何ですか' }]).conversations).toEqual([])
    expect(conv([{ text: '이름이 뭐예요', pronunciation: 'イルミ ムォエヨ', japanese: '名前は何ですか' }]).issues).toEqual([])
    expect(conv([{ text: '이름이', vocab: 'vocab_001' }, { text: '이름이', vocab: 'vocab_002' }]).conversations).toEqual([])
  })
})

describe('figures（23章）', () => {
  const grammar = (figures: unknown) =>
    with_({
      grammar: { 'g.json': [{ id: 'grammar_001', title: 't', level: 1, explanation: 'e', examples: [{ korean: '커피예요.', pronunciation: 'コピエヨ', japanese: 'コーヒーです。' }], figures, reviewed: false }] },
    })

  it('4つの種類を書ける', () => {
    const r = grammar([
      { type: 'image', image: 'mouth_eo', captionJa: 'ㅓ の口', labels: [{ x: 10, y: 90, textJa: '縦に開ける', arrow: 'up' }] },
      { type: 'formation', parts: ['가', '아요'], result: '가요', resultPronunciation: 'カヨ', noteJa: '아 が1つになる' },
      { type: 'syllable', korean: '한' },
      { type: 'compare', items: [{ korean: '어', pronunciation: 'オ', image: 'mouth_eo' }, { korean: '오', pronunciation: 'オ' }] },
    ])
    expect(r.issues).toEqual([])
    expect(r.grammar[0]?.figures?.map((f) => f.type)).toEqual(['image', 'formation', 'syllable', 'compare'])
  })

  it('形の誤りを見つける', () => {
    expect(grammar([{ type: 'image', image: 'Mouth-EO' }]).grammar).toEqual([])
    expect(grammar([{ type: 'image', image: 'a', labels: [{ x: 120, y: 0, textJa: 't' }] }]).grammar).toEqual([])
    expect(grammar([{ type: 'image', image: 'a', labels: [{ x: 1, y: 1, textJa: 't', arrow: 'up-left' }] }]).grammar).toEqual([])
    expect(grammar([{ type: 'formation', parts: ['가아요'], result: '가요' }]).grammar).toEqual([])
    expect(grammar([{ type: 'syllable', korean: '한국' }]).grammar).toEqual([])
    const four = Array.from({ length: 4 }, (_, i) => ({ korean: ['가', '나', '다', '라'][i], pronunciation: 'カ' }))
    expect(grammar([{ type: 'compare', items: four }]).grammar).toEqual([])
    expect(grammar([{ type: 'chart' }]).grammar).toEqual([])
    expect(grammar([{ type: 'syllable', korean: '한', caption: 'x' }]).grammar).toEqual([])
  })

  it('時計の図（clock。区切り5）：時は 1〜12、分は 0〜59 の整数。韓国語と読みは必須', () => {
    const clock = (extra: Record<string, unknown>) => ({ type: 'clock', hour: 2, minute: 30, korean: '두 시 반', pronunciation: 'トゥ シ バン', ...extra })
    const ok = grammar([clock({ noteJa: '2時半（두 시 삼십 분 とも言う）' }), clock({ hour: 12, minute: 0, korean: '열두 시', pronunciation: 'ヨルトゥ シ' })])
    expect(ok.issues).toEqual([])
    expect(ok.grammar[0]?.figures).toEqual([
      { type: 'clock', hour: 2, minute: 30, korean: '두 시 반', pronunciation: 'トゥ シ バン', noteJa: '2時半（두 시 삼십 분 とも言う）' },
      { type: 'clock', hour: 12, minute: 0, korean: '열두 시', pronunciation: 'ヨルトゥ シ' },
    ])
    for (const bad of [{ hour: 0 }, { hour: 13 }, { hour: 2.5 }, { hour: '2' }, { minute: 60 }, { minute: -1 }, { minute: 1.5 }, { korean: undefined }, { pronunciation: undefined }, { pronunciation: 'tu si ban' }, { seconds: 0 }]) {
      expect(grammar([clock(bad)]).grammar, JSON.stringify(bad)).toEqual([])
    }
  })

  describe('分かれ道の図（branch）・変化の段階の図（change）。Phase 8 区切り0.5', () => {
    const route = (form: string, korean: string, extra: Record<string, unknown> = {}) => ({ conditionJa: `条件${form}`, form, examples: [{ korean }], ...extra })
    const branch = (extra: Record<string, unknown> = {}) => ({
      type: 'branch',
      kind: 'vowel',
      questionJa: '語幹の最後の母音は？',
      routes: [route('아요', '가요'), route('어요', '먹어요'), route('해요', '공부해요')],
      ...extra,
    })
    const change = (extra: Record<string, unknown> = {}) => ({
      type: 'change',
      stages: [{ parts: ['마시', '어요'] }, { korean: '마시어요', mark: '시어' }, { korean: '마셔요', mark: '셔', noteJa: 'ㅣ と ㅓ がくっついて ㅕ になる' }],
      resultPronunciation: 'マショヨ',
      ...extra,
    })

    it('正しい形を読み込む（kind・noteJa・例の base・pronunciation は任意）', () => {
      const r = grammar([
        branch({ noteJa: 'ひとこと', routes: [route('로', '저기로', { noteJa: 'ㄹ も 로' }), { conditionJa: 'ほか', form: '으로', examples: [{ korean: '오른쪽으로', base: '오른쪽', pronunciation: 'オルンチョグロ' }, { korean: '집으로' }] }] }),
        branch({ kind: undefined }),
        change(),
        { type: 'change', stages: [{ korean: '저는' }, { korean: '전', mark: '전' }] },
      ])
      expect(r.issues).toEqual([])
      expect(r.grammar[0]?.figures).toEqual([
        {
          type: 'branch',
          kind: 'vowel',
          questionJa: '語幹の最後の母音は？',
          noteJa: 'ひとこと',
          routes: [
            { conditionJa: '条件로', form: '로', examples: [{ korean: '저기로' }], noteJa: 'ㄹ も 로' },
            { conditionJa: 'ほか', form: '으로', examples: [{ korean: '오른쪽으로', base: '오른쪽', pronunciation: 'オルンチョグロ' }, { korean: '집으로' }] },
          ],
        },
        { type: 'branch', questionJa: '語幹の最後の母音は？', routes: [{ conditionJa: '条件아요', form: '아요', examples: [{ korean: '가요' }] }, { conditionJa: '条件어요', form: '어요', examples: [{ korean: '먹어요' }] }, { conditionJa: '条件해요', form: '해요', examples: [{ korean: '공부해요' }] }] },
        { type: 'change', stages: [{ parts: ['마시', '어요'] }, { korean: '마시어요', mark: '시어' }, { korean: '마셔요', mark: '셔', noteJa: 'ㅣ と ㅓ がくっついて ㅕ になる' }], resultPronunciation: 'マショヨ' },
        { type: 'change', stages: [{ korean: '저는' }, { korean: '전', mark: '전' }] },
      ])
    })

    it('分かれ道の図の誤りを見つける', () => {
      const four = [route('가', '가요'), route('나', '나요'), route('다', '다요'), route('라', '라요')]
      expect(grammar([branch({ routes: four })]).issues).toEqual([])
      const bads: Record<string, unknown>[] = [
        { routes: [route('아요', '가요')] },
        { routes: [...four, route('마', '마요')] },
        { kind: 'final' },
        { questionJa: undefined },
        { color: 'red' },
        { routes: [route('아요', '가요', { examples: [] }), route('어요', '먹어요')] },
        { routes: [route('아요', '가요', { examples: [{ korean: '가요' }, { korean: '봐요' }, { korean: '와요' }] }), route('어요', '먹어요')] },
        { routes: [{ conditionJa: '条件', examples: [{ korean: '가요' }] }, route('어요', '먹어요')] },
        { routes: [{ form: '아요', examples: [{ korean: '가요' }] }, route('어요', '먹어요')] },
        { routes: [route('아요', '가요', { image: 'x' }), route('어요', '먹어요')] },
        { routes: [route('아요', '가요', { examples: [{ korean: '가요', pronunciation: 'kayo' }] }), route('어요', '먹어요')] },
        { routes: [route('아요', '가요', { examples: [{ base: '가다' }] }), route('어요', '먹어요')] },
      ]
      for (const bad of bads) expect(grammar([branch(bad)]).issues, JSON.stringify(bad)).not.toEqual([])
    })

    it('変化の段階の図の誤りを見つける', () => {
      const five = [{ parts: ['가', '아요'] }, { korean: '가아요' }, { korean: '가요' }, { korean: '가요' }, { korean: '가요' }]
      expect(grammar([change({ stages: five, resultPronunciation: undefined })]).issues).toEqual([])
      const bads: Record<string, unknown>[] = [
        { stages: [{ korean: '마셔요' }] },
        { stages: [...five, { korean: '가요' }], resultPronunciation: undefined },
        // parts は最初の段階だけ。korean と parts の両方・どちらもなしは誤り
        { stages: [{ korean: '마시어요' }, { parts: ['마시', '어요'] }, { korean: '마셔요' }] },
        { stages: [{ parts: ['마시', '어요'], korean: '마시어요' }, { korean: '마셔요' }] },
        { stages: [{ noteJa: 'x' }, { korean: '마셔요' }] },
        { stages: [{ parts: ['마시어요'] }, { korean: '마셔요' }] },
        // mark は korean の中にある文字だけ。parts の段階には書けない
        { stages: [{ parts: ['마시', '어요'] }, { korean: '마셔요', mark: '셰' }] },
        { stages: [{ parts: ['마시', '어요'], mark: '시' }, { korean: '마셔요' }] },
        // 最初の段階の noteJa、最後が parts、知らない項目、読みの誤り
        { stages: [{ korean: '저는', noteJa: 'x' }, { korean: '전' }] },
        { stages: [{ parts: ['저', '는'] }, { parts: ['저', '는'] }] },
        { stages: [{ parts: ['마시', '어요'] }, { korean: '마셔요', color: 'red' }] },
        { resultPronunciation: 'mashoyo' },
        { result: '마셔요' },
      ]
      for (const bad of bads) expect(grammar([change(bad)]).issues, JSON.stringify(bad)).not.toEqual([])
    })
  })

  describe('表の図（table）。Phase 9 区切り0', () => {
    const k = (korean: string, extra: Record<string, unknown> = {}) => ({ korean, ...extra })
    const t = (textJa: string) => ({ textJa })
    const table = (extra: Record<string, unknown> = {}) => ({
      type: 'table',
      columns: ['ふつうの言葉', '尊敬の言葉', '意味'],
      rows: [
        [k('먹다', { pronunciation: 'モクタ' }), k('드시다', { pronunciation: 'トゥシダ', mark: '드시' }), t('食べる → 召し上がる')],
        [k('자다'), k('주무시다'), t('寝る → お休みになる')],
      ],
      ...extra,
    })

    it('正しい形を読み込む（読み・mark・captionJa は任意。列は2〜3、行は2〜8）', () => {
      const eight = Array.from({ length: 8 }, () => [k('있다'), k('계시다')])
      const r = grammar([table({ captionJa: '特別な言葉' }), table({ columns: ['もと', '尊敬'], rows: eight })])
      expect(r.issues).toEqual([])
      expect(r.grammar[0]?.figures?.[0]).toEqual({
        type: 'table',
        columns: ['ふつうの言葉', '尊敬の言葉', '意味'],
        rows: [
          [{ korean: '먹다', pronunciation: 'モクタ' }, { korean: '드시다', pronunciation: 'トゥシダ', mark: '드시' }, { textJa: '食べる → 召し上がる' }],
          [{ korean: '자다' }, { korean: '주무시다' }, { textJa: '寝る → お休みになる' }],
        ],
        captionJa: '特別な言葉',
      })
    })

    it('表の図の誤りを見つける', () => {
      const row = [k('먹다'), k('드시다'), t('食べる')]
      const bads: Record<string, unknown>[] = [
        // 列は2〜3。行は2〜8。どの行も列と同じ数のマス
        { columns: ['ひとつ'] },
        { columns: ['a', 'b', 'c', 'd'], rows: [[k('a'), k('b'), k('c'), k('d')], [k('a'), k('b'), k('c'), k('d')]] },
        { columns: undefined },
        { rows: [row] },
        { rows: Array.from({ length: 9 }, () => row) },
        { rows: [row, [k('자다'), k('주무시다')]] },
        { rows: [row, 'x'] },
        { rows: undefined },
        // マスは korean か textJa のどちらか1つ。読み・mark は korean のマスだけ。mark は korean の中の文字
        { rows: [row, [k('자다', { textJa: 'x' }), k('주무시다'), t('寝る')]] },
        { rows: [row, [{}, k('주무시다'), t('寝る')]] },
        { rows: [row, [t('寝る'), k('주무시다'), { textJa: '寝る', mark: '寝' }]] },
        { rows: [row, [k('자다', { mark: '먹' }), k('주무시다'), t('寝る')]] },
        { rows: [row, [k('자다', { pronunciation: 'chada' }), k('주무시다'), t('寝る')]] },
        { rows: [row, [k('자다', { color: 'red' }), k('주무시다'), t('寝る')]] },
        { items: [] },
      ]
      for (const bad of bads) expect(grammar([table(bad)]).issues, JSON.stringify(bad)).not.toEqual([])
    })
  })

  it('ハングルのレッスン・文字・ドリル・聞き分けの組にも付けられる', () => {
    const fig = [{ type: 'syllable', korean: '아' }]
    const r = with_({
      hangulLessons: {
        'h.json': [
          {
            id: 'hangul_001',
            order: 1,
            kind: 'letters',
            titleJa: '母音',
            introJa: ['説明'],
            figures: fig,
            letters: [{ jamo: 'ㅏ', sounds: [{ korean: '아', pronunciation: 'ア' }], tipJa: 'こつ', figures: fig }],
            words: [{ id: 'hword_001', korean: '아아', pronunciation: 'アア', japanese: 'ああ' }],
            reviewed: false,
          },
        ],
      },
      drills: { 'd.json': [{ id: 'drill_001', titleJa: '数', figures: fig, items: ['일', '이', '삼', '사'].map((k, i) => ({ id: `dq_00${i + 1}`, korean: k, pronunciation: 'イル', japanese: String(i + 1) })), reviewed: false }] },
      earSets: { 'e.json': [{ id: 'ear_001', theme: 'vowel_eo_o', titleJa: 'ㅓ・ㅗ', focusJa: '母音', tipJa: 'こつ', figures: fig, items: [{ korean: '커피', pronunciation: 'コピ', japanese: 'コーヒー' }, { korean: '코피', pronunciation: 'コピ', japanese: '鼻血' }], reviewed: false }] },
    })
    expect(r.issues).toEqual([])
    expect(r.hangulLessons[0]?.figures).toHaveLength(1)
    expect(r.hangulLessons[0]?.letters[0]?.figures).toHaveLength(1)
    expect(r.drills[0]?.figures).toHaveLength(1)
    expect(r.earSets[0]?.figures).toHaveLength(1)
  })
})

describe('形が変わる言葉（24章）', () => {
  const load = (extra: Record<string, unknown>) => with_({ vocabulary: { 'v.json': [vocab('vocab_001', '주세요', 'チュセヨ', extra)] } })
  const form = { kind: 'seyo', korean: '주세요', pronunciation: 'チュセヨ', parts: ['주', '세요'], wrong: ['주어세요'] }

  it('元の形と形が変わった言葉を書ける', () => {
    const r = load({ base: { korean: '주다', pronunciation: 'チュダ', japanese: 'くれる' }, forms: [form, { kind: 'present', korean: '줘요', pronunciation: 'チュォヨ', parts: ['주', '어요'] }] })
    expect(r.issues).toEqual([])
    expect(r.vocabulary[0]?.base?.korean).toBe('주다')
    expect(r.vocabulary[0]?.forms).toHaveLength(2)
  })

  it('誤りを見つける', () => {
    expect(load({ base: { korean: '주세요', pronunciation: 'チュセヨ' } }).vocabulary).toEqual([])
    expect(load({ forms: [{ ...form, wrong: ['주세요'] }] }).vocabulary).toEqual([])
    expect(load({ forms: [{ ...form, parts: ['주세요'] }] }).vocabulary).toEqual([])
    expect(load({ forms: [{ ...form, kind: 'future' }] }).vocabulary).toEqual([])
    expect(load({ forms: [form, form] }).vocabulary).toEqual([])
    expect(load({ forms: [] }).vocabulary).toEqual([])
  })
})

describe('おはなし（20章）', () => {
  const load = (story: unknown) => with_({ stories: { 's.json': [story] } })

  it('すべての段階を書ける', () => {
    const r = load(validStory)
    expect(r.issues).toEqual([])
    expect(r.stories[0]?.beats).toHaveLength(8)
    expect(r.stories[0]?.beats.at(-1)).toEqual({ type: 'scene', call: 'teacher', image: null })
  })

  it('画面に出す段階がないと除外する', () => {
    expect(load({ ...validStory, beats: [{ type: 'scene', background: 'home' }, { type: 'bgm', id: 'home' }] }).stories).toEqual([])
  })

  it('場面の誤りを見つける', () => {
    const scene = (beat: Record<string, unknown>) => load({ ...validStory, beats: [{ type: 'scene', ...beat }, msg].map((b) => (b === msg ? { type: 'narration', textJa: 'a' } : b)) })
    expect(scene({}).stories).toEqual([])
    expect(scene({ background: 'moon' }).stories).toEqual([])
    expect(scene({ call: 'friend' }).stories).toEqual([])
    expect(scene({ character: null }).issues).toEqual([])
    expect(scene({ background: 'cafe' }).issues).toEqual([])
  })

  it('通話の枠の形（screen）は tv だけで、call に人を書いた段にだけ書ける（Phase 10 区切り3）', () => {
    const scene = (beat: Record<string, unknown>) => load({ ...validStory, beats: [{ type: 'scene', ...beat }, { type: 'narration', textJa: 'a' }] })
    const ok = scene({ call: 'teacher', screen: 'tv' })
    expect(ok.issues).toEqual([])
    expect(ok.stories[0]?.beats[0]).toEqual({ type: 'scene', call: 'teacher', screen: 'tv' })
    expect(scene({ call: 'teacher' }).stories[0]?.beats[0]).toEqual({ type: 'scene', call: 'teacher' })
    expect(scene({ call: 'teacher', screen: 'radio' }).stories).toEqual([])
    expect(scene({ call: null, screen: 'tv' }).stories).toEqual([])
    expect(scene({ background: 'home', screen: 'tv' }).stories).toEqual([])
    expect(scene({ background: 'home', screen: 'tv' }).issues.map((i) => i.message)).toContain('screen は、call に人を書いた scene にだけ書けます')
  })

  it('地の文にハングルは入れない。選択肢は2つ以上で、反応が必須。効果音・BGM は決まったキーだけ', () => {
    const one = (beat: unknown) => load({ ...validStory, beats: [{ type: 'narration', textJa: 'a' }, beat] }).stories
    expect(one({ type: 'narration', textJa: '「안녕」と言った' })).toEqual([])
    expect(one({ type: 'choice', choices: [{ korean: '네.', pronunciation: 'ネ', japanese: 'はい。', reply: [line('네.', 'ネ')] }] })).toEqual([])
    expect(one({ type: 'choice', choices: [{ korean: '네.', pronunciation: 'ネ', japanese: 'a' }, { korean: '응.', pronunciation: 'ウン', japanese: 'b', reply: [line('네.', 'ネ')] }] })).toEqual([])
    expect(one({ type: 'sfx', id: 'explosion' })).toEqual([])
    expect(one({ type: 'bgm', id: 'rock' })).toEqual([])
    expect(one({ type: 'line', speaker: 'player', korean: '네.', pronunciation: 'ネ', japanese: 'はい。', expression: 'smile' })).toEqual([])
  })
})

describe('メニュー（26章）', () => {
  const load = (menu: unknown) => with_({ menus: { 'm.json': [menu] } })

  it('正しければ読み込む', () => {
    expect(load(validMenu).issues).toEqual([])
  })

  it('品物の誤りを見つける', () => {
    const item0 = validMenu.items[0] as (typeof validMenu.items)[number]
    const item1 = validMenu.items[1] as (typeof validMenu.items)[number]
    const withItem = (patch: Record<string, unknown>, base: Record<string, unknown> = item0) => load({ ...validMenu, items: [{ ...base, ...patch }] }).menus
    expect(withItem({ vocab: 'vocab_999' })).toEqual([])
    expect(withItem({ image: 'pizza' }, item1)).toEqual([])
    expect(withItem({ counter: 'cup' })).toEqual([])
    expect(withItem({ pricePronunciation: 'サチョノベ グォン' })).toEqual([])
    expect(withItem({ price: '4500' })).toEqual([])
    expect(load({ ...validMenu, items: [item1, { ...item1, key: 'cake2', vocab: 'vocab_002' }] }).menus).toEqual([])
    expect(load({ ...validMenu, items: Array.from({ length: 13 }, (_, i) => ({ ...item0, key: `k${i}` })) }).menus).toEqual([])
  })

  it('品物ごとに、文字のメニュー（board）かショーケース（showcase）かを書く。board は絵なし、showcase は絵が必須', () => {
    const r = load(validMenu)
    expect(r.menus[0]?.items.map((i) => [i.display, i.image])).toEqual([
      ['board', undefined],
      ['showcase', 'cheesecake'],
    ])
    const item0 = validMenu.items[0] as (typeof validMenu.items)[number]
    const item1 = validMenu.items[1] as (typeof validMenu.items)[number]
    const { display: _d, ...noDisplay } = item0
    const { image: _i, ...noImage } = item1
    const errors = (items: unknown[]) => load({ ...validMenu, items }).issues.map((i) => `${i.path} ${i.message}`)
    expect(errors([noDisplay, item1]).join('\n')).toContain('items[0].display')
    expect(errors([{ ...item0, display: 'shelf' }, item1]).join('\n')).toContain('items[0].display')
    expect(errors([{ ...item0, image: 'americano' }, item1]).join('\n')).toContain('絵（image）を書きません')
    expect(errors([item0, noImage]).join('\n')).toContain('絵（image）が必須です')
  })
})

describe('注文（27章）', () => {
  const load = (order: unknown, menus: unknown[] = [validMenu]) => with_({ menus: { 'm.json': menus }, orders: { 'o.json': [order] } })

  it('正しければ読み込む', () => {
    const r = load({ ...validOrder, modifiers: [{ korean: '아이스', pronunciation: 'アイス', counter: '잔' }], counterNoteJa: '飲み物は 잔 で数えます' })
    expect(r.issues).toEqual([])
    expect(r.orders[0]?.endings).toEqual([{ korean: '주세요', pronunciation: 'ジュセヨ' }, { korean: '요', attached: true }])
  })

  it('kind は省略するか "shop"（店で品物を買う場面。Phase 5）だけ', () => {
    expect(load(validOrder).orders[0]?.kind).toBeUndefined()
    expect(load({ ...validOrder, kind: 'shop' }).orders[0]?.kind).toBe('shop')
    expect(load({ ...validOrder, kind: 'buy' }).orders).toEqual([])
  })

  it('メニューの施設と違う・存在しないメニューは使えない', () => {
    expect(load(validOrder, [{ ...validMenu, location: 'home' }]).orders).toEqual([])
    expect(load({ ...validOrder, menu: 'menu_999' }).orders).toEqual([])
  })

  it('メニューにない数え方は使えない', () => {
    expect(load({ ...validOrder, counts: [{ ...validOrder.counts[0], counter: '병' }] }).orders).toEqual([])
    expect(load({ ...validOrder, modifiers: [{ korean: '큰', pronunciation: 'クン', counter: '병' }] }).orders).toEqual([])
  })

  it('くっつけない言い方が1つは必要。くっつける言い方には読みを書かない', () => {
    expect(load({ ...validOrder, endings: [{ korean: '요', attached: true }] }).orders).toEqual([])
    expect(load({ ...validOrder, endings: [{ korean: '주세요', pronunciation: 'ジュセヨ' }, { korean: '요', pronunciation: 'ヨ', attached: true }] }).orders).toEqual([])
    expect(load({ ...validOrder, endings: [{ korean: '주세요' }] }).orders).toEqual([])
  })

  it('反応の台詞（締め・メニューにない・分からない）が必須。言うことにハングルは入れない', () => {
    const { notOnMenu: _n, ...noNotOnMenu } = validOrder
    expect(load(noNotOnMenu).orders).toEqual([])
    expect(load({ ...validOrder, task: '커피を注文しよう' }).orders).toEqual([])
  })
})

describe('読み物（25章）', () => {
  const load = (reading: unknown) => with_({ menus: { 'm.json': [validMenu] }, readings: { 'r.json': [reading] } })

  it('4つの問題の形を書ける', () => {
    const r = load(validReading)
    expect(r.issues).toEqual([])
    expect(r.readings[0]?.questions.map((q) => q.type)).toEqual(['choice', 'number', 'write', 'find'])
  })

  it('メニューの読み物は menu が必須で、本文を省ける。品名を探す問題にできる', () => {
    const menuReading = { ...validReading, style: 'menu', menu: 'menu_001', lines: undefined, questions: [{ type: 'find', questionJa: '探そう', answer: '아메리카노' }] }
    const r = load(menuReading)
    expect(r.issues).toEqual([])
    expect(r.readings[0]?.lines).toEqual([])
    expect(load({ ...menuReading, menu: undefined }).readings).toEqual([])
    expect(load({ ...menuReading, questions: [{ type: 'find', questionJa: '探そう', answer: '라테' }] }).readings).toEqual([])
  })

  it('「探して押す」問題の答えの場所（findIn）：メニューと本文の両方があれば必須。片方だけならその場所になる', () => {
    const both = {
      ...validReading,
      style: 'menu',
      menu: 'menu_001',
      lines: [{ korean: '추천 치즈케이크', pronunciation: 'チュチョン チジュケイク', japanese: 'おすすめ チーズケーキ' }],
    }
    const find = (patch: Record<string, unknown>) => ({ type: 'find', questionJa: '探そう', answer: '아메리카노', ...patch })
    const withQ = (reading: Record<string, unknown>, q: unknown) => load({ ...reading, questions: [q] })
    // 両方ある：書かないとエラー。書いた場所に答えがなければエラー
    expect(withQ(both, find({})).issues.map((i) => i.path)).toContain('questions[0].findIn')
    expect(withQ(both, find({ findIn: 'menu' })).readings[0]?.questions[0]).toMatchObject({ type: 'find', answer: '아메리카노', findIn: 'menu' })
    expect(withQ(both, find({ findIn: 'lines' })).readings).toEqual([])
    expect(withQ(both, find({ findIn: 'lines', answer: '치즈케이크' })).readings[0]?.questions[0]).toMatchObject({ findIn: 'lines' })
    expect(withQ(both, find({ findIn: 'shelf' })).readings).toEqual([])
    // 片方だけ：書かなければその場所。ない場所は書けない
    expect(load(validReading).readings[0]?.questions[3]).toMatchObject({ type: 'find', findIn: 'lines' })
    const menuOnly = { ...validReading, style: 'menu', menu: 'menu_001', lines: undefined }
    expect(withQ(menuOnly, find({})).readings[0]?.questions[0]).toMatchObject({ findIn: 'menu' })
    expect(withQ(menuOnly, find({ findIn: 'lines' })).readings).toEqual([])
    expect(withQ(validReading, find({ findIn: 'menu', answer: '좋아요' })).readings).toEqual([])
  })

  it('問題文の韓国語（questionKorean）を、本文の1文と同じ形で書ける', () => {
    const questionKorean = {
      korean: '뭐가 좋아요?',
      pronunciation: 'ムォガ ジョアヨ',
      japanese: '何が好きですか？',
      glosses: [{ text: '뭐가', pronunciation: 'ムォガ', japanese: '何が' }],
    }
    const withQ = (q: unknown) => load({ ...validReading, questions: [q] })
    const choice = { type: 'choice', questionJa: '答えを選ぼう', choices: [{ textJa: 'コーヒー', correct: true }, { textJa: 'ケーキ', correct: false }] }
    const r = withQ({ ...choice, questionKorean })
    expect(r.issues).toEqual([])
    expect(r.readings[0]?.questions[0]?.questionKorean).toEqual(questionKorean)
    expect(withQ({ type: 'find', questionJa: '探そう', answer: '좋아요', questionKorean }).readings[0]?.questions[0]?.questionKorean?.korean).toBe('뭐가 좋아요?')
    // 訳がない・オブジェクトでない・文の中にない語句
    const { japanese: _j, ...noJapanese } = questionKorean
    expect(withQ({ ...choice, questionKorean: noJapanese }).readings).toEqual([])
    expect(withQ({ ...choice, questionKorean: '뭐가 좋아요?' }).readings).toEqual([])
    expect(withQ({ ...choice, questionKorean: { ...questionKorean, glosses: [{ text: '커피', pronunciation: 'コピ', japanese: 'コーヒー' }] } }).readings).toEqual([])
  })

  it('メニューでない読み物は本文が必須で、menu は書けない', () => {
    expect(load({ ...validReading, lines: undefined }).readings).toEqual([])
    expect(load({ ...validReading, menu: 'menu_001' }).readings).toEqual([])
  })

  it('主人公が送ったメッセージ（sent。Phase 9 区切り3）：message の読み物にだけ true を書ける。書かなければ受け取ったメッセージ', () => {
    const message = { ...validReading, style: 'message' }
    expect(load({ ...message, sent: true }).readings[0]?.sent).toBe(true)
    expect(load(message).readings[0]?.sent).toBeUndefined()
    expect(load({ ...message, sent: false }).readings).toEqual([])
    expect(load({ ...validReading, sent: true }).readings).toEqual([])
  })

  it('問題の誤りを見つける', () => {
    const q = (question: unknown) => load({ ...validReading, questions: [question] }).readings
    expect(q({ type: 'choice', questionJa: 'q', choices: [{ textJa: 'a', correct: true }, { textJa: 'b', correct: true }] })).toEqual([])
    expect(q({ type: 'choice', questionJa: 'q', choices: [{ textJa: 'a', korean: '네', pronunciation: 'ネ', japanese: 'はい', correct: true }, { textJa: 'b', correct: false }] })).toEqual([])
    expect(q({ type: 'number', questionJa: 'q', digits: '4,500' })).toEqual([])
    expect(q({ type: 'write', questionJa: 'q', answers: ['coffee'] })).toEqual([])
    expect(q({ type: 'find', questionJa: 'q', answer: '좋' })).toEqual([])
    expect(q({ type: 'guess', questionJa: 'q' })).toEqual([])
  })
})

describe('イベントの新しい項目（19章）', () => {
  const full = (events: unknown[], extra: Partial<ContentInput> = {}) =>
    with_({
      menus: { 'm.json': [validMenu] },
      orders: { 'o.json': [validOrder] },
      stories: { 's.json': [validStory] },
      readings: { 'r.json': [validReading] },
      events: { 'e.json': events },
      ...extra,
    })

  it('start・unlocks と新しい段階を書ける', () => {
    const r = full([
      event('event_001', { start: 'auto', unlocks: ['cafe'], steps: [{ type: 'story', id: 'story_001' }, { type: 'hangulIntro' }, { type: 'reading', id: 'reading_001' }, msg] }),
      event('event_002', { chapter: 3, location: 'cafe', requires: ['event_001'], steps: [{ type: 'order', id: 'order_001' }, { type: 'listening' }, { type: 'chapterEnd', textJa: '終わり' }] }),
    ], { listening: { 'l.json': [{ id: 'listen_001', afterEvent: 'event_002', korean: '커피 주세요.', pronunciation: 'コピ ジュセヨ', japanese: 'a', distractors: [{ korean: '커피 좋아요.', pronunciation: 'コピ ジョアヨ', japanese: 'b' }], reviewed: false }] } })
    expect(r.issues).toEqual([])
    expect(r.events[0]).toMatchObject({ start: 'auto', unlocks: ['cafe'] })
  })

  it('start は "auto" だけ。unlocks は存在する施設を1つ以上', () => {
    expect(full([event('event_001', { start: 'manual' })]).events).toEqual([])
    expect(full([event('event_001', { unlocks: ['moon'] })]).events).toEqual([])
    expect(full([event('event_001', { unlocks: [] })]).events).toEqual([])
  })

  it('存在しないおはなし・読み物・注文、施設の違う注文は使えない', () => {
    expect(full([event('event_001', { steps: [{ type: 'story', id: 'story_002' }] })]).events).toEqual([])
    expect(full([event('event_001', { steps: [{ type: 'reading', id: 'reading_002' }] })]).events).toEqual([])
    expect(full([event('event_001', { steps: [{ type: 'order', id: 'order_001' }] })]).events).toEqual([])
  })

  it('注文の eventOnly（Phase 8 区切り1）：書けるのは true だけ。どのイベントにもない eventOnly の注文は知らせる', () => {
    const steps = [{ type: 'order', id: 'order_001' }]
    const used = full([event('event_001', { location: 'cafe', unlocks: undefined, steps })], { orders: { 'o.json': [{ ...validOrder, eventOnly: true }] }, balance: { 'balance.json': { ...balance, initialLocations: ['home', 'cafe'] } } })
    expect(messages(used)).toEqual([])
    expect(used.orders[0]?.eventOnly).toBe(true)
    expect(full([], { orders: { 'o.json': [{ ...validOrder, eventOnly: false }] } }).orders).toEqual([])
    const unused = full([], { orders: { 'o.json': [{ ...validOrder, eventOnly: true }] } })
    expect(unused.orders.map((o) => o.id)).toEqual(['order_001'])
    expect(messages(unused)).toEqual(['eventOnly: eventOnly: true の注文ですが、order の段階で order_001 を使うイベントがありません（施設の画面にも出ないので、遊べません）'])
    // 書かなければ、今までどおり（イベントにない注文も知らせない）
    expect(messages(full([]))).toEqual([])
  })

  it('同じおはなしを2つのイベントで使うと、後のイベントと、それを前提にするイベントを除外する', () => {
    const steps = [{ type: 'story', id: 'story_001' }]
    const r = full([event('event_001', { steps }), event('event_002', { steps }), event('event_003', { requires: ['event_002'] })])
    expect(r.events.map((e) => e.id)).toEqual(['event_001'])
  })

  it('hangulIntro はゲーム全体で1つだけ。listening・chapterEnd は1つのイベントに1つまで', () => {
    const intro = [{ type: 'hangulIntro' }]
    expect(full([event('event_001', { steps: intro }), event('event_002', { steps: intro })]).events.map((e) => e.id)).toEqual(['event_001'])
    expect(full([event('event_001', { steps: [{ type: 'chapterEnd', textJa: 'a' }, { type: 'chapterEnd', textJa: 'b' }] })]).events).toEqual([])
  })

  it('listening の段階に出すリスニングの文がなければ知らせる', () => {
    const r = full([event('event_001', { steps: [{ type: 'listening' }] })])
    expect(r.events).toHaveLength(1)
    expect(messages(r)[0]).toContain('afterEvent が event_001')
  })

  it('章の一覧にない章のイベントは除外する', () => {
    const r = full([event('event_001', { chapter: 7 })])
    expect(r.events).toEqual([])
    expect(messages(r)[0]).toContain('第7章')
  })
})

describe('IDは種類をまたいで一意', () => {
  it('おはなしと読み物で同じIDは使えない', () => {
    const r = with_({ stories: { 's.json': [validStory] }, readings: { 'r.json': [{ ...validReading, id: 'story_001' }] } })
    expect(r.readings).toEqual([])
  })
})
