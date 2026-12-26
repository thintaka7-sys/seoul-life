import { splitKoreanRuns } from './koreanRuns'

/**
 * 韓国語と日本語がまざった文を出す。韓国語のかたまりだけに lang="ko" を付ける。
 * 文全体に lang="ko" を付けると、韓国語のための「語の途中で折らない」（:lang(ko) の word-break: keep-all）が日本語にも効き、
 * iPhone の Safari では日本語の部分が折れずに、枠の右にはみ出す（BUG-018）。日本語の部分は、ページの lang="ja" のまま折れるようにする
 */
export function MixedKoreanText({ text }: { text: string }) {
  return (
    <>
      {splitKoreanRuns(text).map((r, i) =>
        r.korean ? (
          <span key={i} lang="ko">
            {r.text}
          </span>
        ) : (
          r.text
        ),
      )}
    </>
  )
}
