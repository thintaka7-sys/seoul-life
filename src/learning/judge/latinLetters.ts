// 韓国語の文の中の英字1文字（映画館の席の列 G열 など。第17章）の扱い（Phase 9 区切り2 の計画 Q3）。
// - 読み上げ：英字1文字のすぐ後ろにハングルが続くときは、韓国語の読み（G → 지）にして読ませる（画面の文字はそのまま）。
// - 話した答えの判定：英字1文字を、その読みにそろえて比べる（音声認識が「지열」と返しても「G열」と返しても同じにする）。
// 書いた答えの判定で大文字・小文字をそろえるのは judgeAnswer.ts。

/** 英字の韓国語での読み（アルファベットの名前） */
const LETTER_NAMES: Readonly<Record<string, string>> = {
  a: '에이',
  b: '비',
  c: '씨',
  d: '디',
  e: '이',
  f: '에프',
  g: '지',
  h: '에이치',
  i: '아이',
  j: '제이',
  k: '케이',
  l: '엘',
  m: '엠',
  n: '엔',
  o: '오',
  p: '피',
  q: '큐',
  r: '알',
  s: '에스',
  t: '티',
  u: '유',
  v: '브이',
  w: '더블유',
  x: '엑스',
  y: '와이',
  z: '제트',
}

const nameOf = (letter: string): string => LETTER_NAMES[letter.toLowerCase()] ?? letter

/** 前後に英字のない英字1文字で、すぐ後ろにハングルが続くもの（G열 の G。KTX などの続いた英字は含めない） */
const LETTER_BEFORE_HANGUL = /(?<![A-Za-z])[A-Za-z](?=[가-힣])/g

/** 前後に英字のない英字1文字 */
const SINGLE_LETTER = /(?<![A-Za-z])[A-Za-z](?![A-Za-z])/g

/** 読み上げ用：英字1文字のすぐ後ろにハングルが続くときだけ、読みにする（G열 → 지열） */
export function spellOutLetterBeforeHangul(text: string): string {
  return text.replace(LETTER_BEFORE_HANGUL, nameOf)
}

/** 話した答えの判定用：前後に英字のない英字1文字を、すべて読みにする（G열・G 열・g열 → 지열・지 열） */
export function spellOutSingleLetters(text: string): string {
  return text.replace(SINGLE_LETTER, nameOf)
}
