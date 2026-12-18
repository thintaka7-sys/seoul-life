// 分かれ道の図（branch）・変化の段階の図（change）の描き方（Phase 8 区切り0.5）。
// 読み上げボタンはゲームの状態（Context）を使うので、ここでは印だけの部品に置き換える
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Figure as FigureData } from '../../data/types'
import { BRANCH_KIND_LABELS } from './branch'
import { Figure } from './Figure'

vi.mock('../SpeakButton', () => ({ SpeakButton: ({ text }: { text: string }) => <button data-speak={text}>読み上げ</button> }))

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
