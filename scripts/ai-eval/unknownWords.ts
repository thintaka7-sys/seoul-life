// 返事の中の「教材にない言葉」の目安。
// その章までの教材の韓国語の文から、空白で区切った言葉（語節）を集めておき、返事の語節がどれとも合わなければ「教材にない」とする。
// 助詞・語尾が付いたり、活用で形が変わったりするので、字母（ㅁ ㅏ ㄴ …）に分けて、先頭から同じ字母が
// 「その語節の字母の数か5のうち小さいほう」以上続く教材の語節があれば、知っている言葉とみなす。
//   例：만났어요 と 만나요 は ㅁㅏㄴㄴㅏ の5字母が同じ → 知っている／사이즈 と 사이 は4字母 → 知らない
// あくまで目安（数字・固有名詞・短い言葉で外れることがある）。

import { splitSyllable } from '../../src/learning/hangul/jamo.ts'

const MATCH_JAMO = 5

export function toJamo(word: string): string {
  let out = ''
  for (const ch of word) {
    const s = splitSyllable(ch)
    out += s === null ? ch : `${s.initial}${s.medial}${s.final ?? ''}`
  }
  return out
}

/** 文を語節に分ける（ハングルを含むものだけ。前後の記号は取り除く） */
export function words(text: string): string[] {
  return text
    .split(/\s+/)
    .map((w) => w.replace(/^[^가-힣0-9A-Za-z]+|[^가-힣0-9A-Za-z]+$/g, ''))
    .filter((w) => /[가-힣]/.test(w))
}

export class KnownWords {
  private readonly jamo: string[]
  private readonly exact: Set<string>

  constructor(texts: Iterable<string>) {
    this.exact = new Set()
    for (const t of texts) for (const w of words(t)) this.exact.add(w)
    this.jamo = [...this.exact].map(toJamo)
  }

  get size(): number {
    return this.exact.size
  }

  isKnown(word: string): boolean {
    if (this.exact.has(word)) return true
    const j = toJamo(word)
    const need = Math.min(j.length, MATCH_JAMO)
    const head = j.slice(0, need)
    return this.jamo.some((k) => k.length >= need && k.startsWith(head))
  }

  /** 返事の中で教材にない語節（重ねて出さない） */
  unknownIn(text: string): string[] {
    return [...new Set(words(text).filter((w) => !this.isKnown(w)))]
  }
}
