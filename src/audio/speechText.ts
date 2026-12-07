// 読み上げる文の整え方（区切り5 の計画 Q2 の A）

/** 字母だけでできた語（ㅋㅋㅋ・ㅎㅎ・ㅠㅠ など。メッセージの笑い・泣きの書き方） */
const JAMO_ONLY = /^[\u3131-\u318E]+[.,!?~…]*$/u
const SYLLABLE = /[가-힣]/u

/**
 * 読み上げに渡す文。字母だけの語は、読み上げると字母の名前（키읔키읔…）で読まれるため省く。
 * 画面の文字はそのまま。音節を含まない文（ハングルのレッスンの字母など）は、そのまま返す
 */
export function speechText(text: string): string {
  if (!SYLLABLE.test(text)) return text
  const words = text.split(/\s+/u).filter((w) => w !== '' && !JAMO_ONLY.test(w))
  return words.join(' ')
}
