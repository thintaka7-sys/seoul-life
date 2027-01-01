// 分かれ道の図（branch）・変化の段階の図（change）の描き方（Phase 8 区切り0.5）。
// 読み上げボタンはゲームの状態（Context）を使うので、ここでは印だけの部品に置き換える
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Figure as FigureData } from '../../data/types'
import { BRANCH_KIND_LABELS } from './branch'
import { Figure } from './Figure'

vi.mock('../SpeakButton', () => ({ SpeakButton: ({ text }: { text: string }) => <button data-speak={text}>読み上げ</button> }))
// 表の図は、マス全体を読み上げのボタンにするので、読み上げの状態を直接使う
vi.mock('../../app/hooks', () => ({ useSpeak: () => () => undefined, useSpeechStatus: () => ({ state: 'available' }) }))

const html = (figure: FigureData) => renderToStaticMarkup(<Figure figure={figure} />)
const count = (s: string, needle: string) => s.split(needle).length - 1

describe('分かれ道の図（branch）', () => {
  const vowel: FigureData = {
    type: 'branch',
    kind: 'vowel',
    questionJa: '語幹の最後の母音は？',
    routes: [
      { conditionJa: 'ㅏ・ㅗ', form: '아요', examples: [{ base: '가다', korean: '가요' }, { korean: '봐요', pronunciation: 'ブァヨ' }] },
      { conditionJa: 'それ以外', form: '어요', examples: [{ korean: '먹어요' }], noteJa: 'ひとこと' },
    ],
    noteJa: '図の下',
  }

  it('種類の札・問い・道・例（読み上げつき）を出す', () => {
    const s = html(vowel)
    expect(s).toContain('figure--branch branch--vowel')
    expect(s).toContain(`<p class="branch__kind">${BRANCH_KIND_LABELS.vowel}</p>`)
    expect(s).toContain('語幹の最後の母音は？')
    expect(s).toContain('branch__routes branch__routes--2')
    expect(count(s, 'class="branch__route"')).toBe(2)
    expect(count(s, 'class="branch__example"')).toBe(3)
    expect(['가요', '봐요', '먹어요'].map((k) => s.includes(`data-speak="${k}"`))).toEqual([true, true, true])
    // base があるときだけ「가다 → 가요」と出す。読みは書いたときだけ
    expect(s).toContain('<span lang="ko">가다</span>')
    expect(count(s, 'branch__example-reading')).toBe(1)
    // 読みの行は、空白の所だけで折る（語の途中で折らない）共通のクラス（Phase 9 区切り5 の Q1）
    expect(count(s, 'branch__example-reading figure__reading')).toBe(1)
    expect(s).toContain('<p class="branch__note">ひとこと</p>')
    expect(s).toContain('<p class="figure__caption">図の下</p>')
  })

  it('パッチムの分かれ道は別の札。kind がなければ札も色もない', () => {
    expect(html({ ...vowel, kind: 'batchim' })).toContain(`<p class="branch__kind">${BRANCH_KIND_LABELS.batchim}</p>`)
    const { kind: _kind, ...plain } = vowel as Extract<FigureData, { type: 'branch' }>
    const s = html(plain)
    expect(s).not.toContain('branch__kind')
    expect(s).not.toContain('branch--')
  })
})

describe('変化の段階の図（change）', () => {
  const change: FigureData = {
    type: 'change',
    stages: [{ parts: ['마시', '어요'] }, { korean: '마시어요', mark: '시어' }, { korean: '마셔요', mark: '셔', noteJa: 'ㅣ と ㅓ がくっついて ㅕ になる' }],
    resultPronunciation: 'マショヨ',
  }

  it('部品 → 途中 → 最後の形。矢印は段階の間だけ、ひとことは書いた矢印の下に', () => {
    const s = html(change)
    expect(count(s, 'change__step')).toBe(3 + 1) // 最後の段階は change__step--last も付く
    expect(count(s, 'class="change__arrow"')).toBe(2)
    expect(count(s, 'class="change__note"')).toBe(1)
    expect(s).toContain('<span class="formation__part" lang="ko">마시</span>')
    expect(s).toContain('<span class="formation__part" lang="ko">어요</span>')
    expect(s).toContain('マショヨ')
  })

  it('mark の文字に色を付ける（最初に出てくる所）。読み上げは最後の形だけ', () => {
    const s = html(change)
    expect(s).toContain('마<mark class="change__mark">시어</mark>요')
    expect(s).toContain('마<mark class="change__mark">셔</mark>요')
    expect(count(s, 'data-speak=')).toBe(1)
    expect(s).toContain('data-speak="마셔요"')
    // 最後の形は formation の答えと同じ枠
    expect(s).toContain('<span class="formation__result" lang="ko">마<mark')
  })

  it('mark がなければ色を付けない', () => {
    const s = html({ type: 'change', stages: [{ korean: '저는' }, { korean: '전' }] })
    expect(s).not.toContain('<mark')
    expect(s).not.toContain('formation__reading')
  })
})

describe('表の図（table。Phase 9 区切り0）', () => {
  const table: FigureData = {
    type: 'table',
    columns: ['ふつうの言葉', '尊敬の言葉', '意味'],
    rows: [
      [{ korean: '먹다', pronunciation: 'モクタ' }, { korean: '드시다', pronunciation: 'トゥシダ', mark: '드시' }, { textJa: '食べる → 召し上がる' }],
      [{ korean: '있다' }, { korean: '계시다' }, { textJa: 'いる → いらっしゃる' }],
    ],
    captionJa: '먹다 と 마시다 は、どちらも 드시다',
  }

  it('見出し・行・マスを表で出す。韓国語のマスは、マス全体が読み上げのボタン', () => {
    const s = html(table)
    expect(s).toContain('figure--table')
    expect(count(s, '<th scope="col">')).toBe(3)
    expect(count(s, '<tr>')).toBe(3)
    expect(count(s, 'class="table-fig__speak"')).toBe(4)
    expect(['먹다', '드시다', '있다', '계시다'].map((x) => s.includes(`aria-label="読み上げ：${x}"`))).toEqual([true, true, true, true])
    // mark の文字に色。読みは書いたときだけ
    expect(s).toContain('<mark class="change__mark">드시</mark>다')
    // 読みの行は、空白の所だけで折る共通のクラス（figure__reading。Phase 9 区切り5 の Q1）
    expect(count(s, 'class="muted small figure__reading"')).toBe(2)
    expect(count(s, 'class="table-fig__text"')).toBe(2)
    expect(s).toContain('figure__caption')
  })

  it('日本語と韓国語がまざる文の全体には lang="ko" を付けない（BUG-018）', () => {
    const s = html(table)
    expect(s).not.toMatch(/<p class="figure__caption" lang="ko"/)
    expect(s).toContain('<span lang="ko">먹다</span>')
  })
})

describe('比べる図（compare）', () => {
  const item = (korean: string) => ({ korean, pronunciation: 'ア' })
  it('項目がどれも10文字以下なら、今までどおり横に並べる（縦の印を付けない）', () => {
    const out = html({ type: 'compare', items: [item('영화를 보고 있어요'), item('시험을 볼 거예요')] })
    expect(out).toContain('class="compare compare--2"')
    expect(out).not.toContain('compare--stack')
  })

  it('11文字以上の項目が1つでもあれば、縦に並べる（Phase 10 区切り3 の Q2 の A）', () => {
    const out = html({ type: 'compare', items: [item('비가 와서 우산을 샀어요'), item('비가 왔기 때문에 우산을 샀어요')] })
    expect(out).toContain('class="compare compare--2 compare--stack"')
    expect(html({ type: 'compare', items: [item('추워요'), item('12345678901')] })).toContain('compare--stack')
    expect(html({ type: 'compare', items: [item('추워요'), item('1234567890')] })).not.toContain('compare--stack')
  })
})
