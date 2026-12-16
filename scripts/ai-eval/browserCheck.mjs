// ブラウザから Gemini API を直接呼べるかの確認（docs/AI_CONVERSATION.md「Phase 7の最初に確認する」）。
// 公開URLと同じ条件（https のページからの fetch）で、ページの中から次の2つを呼ぶ：
//   1. モデルの一覧（GET。回数をほとんど使わない）
//   2. 短い会話を1回（POST・JSON。評価の文「안녕하세요.」を送る）
// 使い方：node --env-file=.env.local scripts/ai-eval/browserCheck.mjs https://thintaka7-sys.github.io/seoul-life/
// キーは .env.local から読み、ページの中の fetch のヘッダー（x-goog-api-key）にだけ渡す。
// 画面写真は撮らない。出力・記録にはキーを出さない（エラーの文からも消す）。

import { openBrowser } from '../e2e/browser.mjs'

const key = process.env.GEMINI_API_KEY ?? ''
if (key === '') {
  console.error('GEMINI_API_KEY がありません（.env.local）')
  process.exit(2)
}
const hide = (s) => String(s).split(key).join('***')

const b = await openBrowser('ai-browser-check')
await b.load()
const origin = await b.evaluate('location.origin')
const expr = (k) => `(async () => {
  const base = 'https://generativelanguage.googleapis.com/v1beta'
  const out = {}
  try {
    const r = await fetch(base + '/models?pageSize=5', { headers: { 'x-goog-api-key': ${JSON.stringify(k)} } })
    out.list = { status: r.status, ok: r.ok }
  } catch (e) { out.list = { error: String(e) } }
  try {
    const t0 = performance.now()
    const r = await fetch(base + '/models/gemma-4-26b-a4b-it:generateContent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': ${JSON.stringify(k)} },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: '안녕하세요.' }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 200 } }),
    })
    const body = await r.json().catch(() => null)
    out.generate = { status: r.status, ok: r.ok, ms: Math.round(performance.now() - t0), hasText: JSON.stringify(body ?? {}).includes('"text"') }
  } catch (e) { out.generate = { error: String(e) } }
  return out
})()`
let result
try {
  result = await b.evaluate(expr(key))
} catch (e) {
  result = { error: hide(e instanceof Error ? e.message : e) }
}
console.log(hide(JSON.stringify({ origin, ...result }, null, 2)))
const ok = result?.list?.ok === true && result?.generate?.ok === true && result?.generate?.hasText === true
console.log(ok ? 'OK  ページの中から Gemini API を呼べた' : 'NG  ページの中から Gemini API を呼べなかった')
process.exit(ok ? 0 : 1)
