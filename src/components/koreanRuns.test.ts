import { describe, expect, it } from 'vitest'
import { content } from '../data'
import { splitKoreanRuns } from './koreanRuns'

const show = (text: string) => splitKoreanRuns(text).map((r) => (r.korean ? `[${r.text}]` : r.text)).join('')

describe('splitKoreanRuns（文法カードの題。BUG-018）', () => {
  it('韓国語のかたまり（かっこ・空白・/ を含む）だけを分け、日本語はそのまま', () => {
    expect(show('〜(으)ㄹ 거예요（〜するつもりです・〜でしょう）')).toBe('〜[(으)ㄹ 거예요]（〜するつもりです・〜でしょう）')
    expect(show('〜(으)러 가요・와요（〜しに行きます・来ます）')).toBe('〜[(으)러 가요]・[와요]（〜しに行きます・来ます）')
    expect(show('〜아야/어야 해요（〜しなければなりません）')).toBe('〜[아야/어야 해요]（〜しなければなりません）')
    expect(show('해요 の形の作り方（아요・어요）')).toBe('[해요] の形の作り方（[아요]・[어요]）')
    expect(show('形容詞の連体形 -(으)ㄴ（大きい〜・温かい〜）')).toBe('形容詞の連体形 [-(으)ㄴ]（大きい〜・温かい〜）')
    expect(show('時刻の言い方（〜시 〜분）')).toBe('時刻の言い方（〜[시] 〜[분]）')
    expect(show('〜(으)ㄹ까요?（〜しましょうか）')).toBe('〜[(으)ㄹ까요?]（〜しましょうか）')
    expect(show('〇〇을／를 좋아해요（〜が好きです）')).toBe('〇〇[을]／[를 좋아해요]（〜が好きです）')
  })

  it('韓国語だけの題は、1つのかたまり', () => {
    expect(splitKoreanRuns('뭐예요? / 어디예요? / 누구예요?')).toEqual([{ text: '뭐예요? / 어디예요? / 누구예요?', korean: true }])
  })

  it('どの文法カードの題も、分けてつなぐと元に戻り、日本語の文字は韓国語のかたまりに入らない', () => {
    for (const g of content.grammar) {
      const runs = splitKoreanRuns(g.title)
      expect(runs.map((r) => r.text).join(''), g.id).toBe(g.title)
      for (const r of runs.filter((x) => x.korean)) expect(r.text, g.id).not.toMatch(/[\u3000-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]/)
    }
  })
})
