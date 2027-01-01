// 通話の枠（ビデオ通話とテレビの画面。Phase 10 区切り3）
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CallFrame } from './TeacherCall'

describe('通話の枠', () => {
  it('ふつうの枠（先生・ハナ）は、今までどおり「ビデオ通話」の帯と印を出す', () => {
    for (const characterId of ['teacher', 'friend']) {
      const html = renderToStaticMarkup(<CallFrame characterId={characterId} />)
      expect(html).toContain('aria-label="ビデオ通話"')
      expect(html).toContain('call-frame__bar')
      expect(html).toContain('call-frame__dot')
      expect(html).toContain('>ビデオ通話<')
      expect(html).not.toContain('call-frame--tv')
    }
  })

  it('テレビの画面（screen: tv）は、帯も文字も出さず、黒い縁と台だけ', () => {
    const html = renderToStaticMarkup(<CallFrame characterId="trainee" screen="tv" />)
    expect(html).toContain('call-frame--tv')
    expect(html).toContain('aria-label="テレビの画面"')
    expect(html).toContain('call-frame__stand')
    expect(html).not.toContain('call-frame__bar')
    expect(html).not.toContain('ビデオ通話')
    // 番組名などの文字は出さない（立ち絵の絵がないときの代わりの絵文字だけは出ることがある）
    expect(html.replace(/<[^>]*>/g, '')).not.toMatch(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}A-Za-z0-9]/u)
  })
})
