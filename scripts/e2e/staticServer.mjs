// e2e 用の小さなサーバー（pwa-update.mjs から、別の処理として起動する）。GitHub Pages と同じく /seoul-life/ の下に置き、10分の HTTP キャッシュを付ける。
// 出すフォルダは /__e2e/serve?dir=<フォルダ> で入れ替える。起動したら、待ち受けの番号を1行で出す。
// （同じ処理の中でサーバーと DevTools の接続を動かすと、Windows の Node 24 が落ちることがあったため、別の処理にしている）

import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' }
let servedDir = resolve(process.argv[2] ?? '.')

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (url.pathname === '/__e2e/serve') {
    servedDir = resolve(url.searchParams.get('dir') ?? servedDir)
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(servedDir)
    return
  }
  const path = decodeURIComponent(url.pathname)
  if (!path.startsWith('/seoul-life/')) {
    res.writeHead(404).end()
    return
  }
  let file = join(servedDir, path.slice('/seoul-life/'.length))
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!file.startsWith(servedDir) || !existsSync(file)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' })
  res.end(readFileSync(file))
})
server.listen(0, '127.0.0.1', () => console.log(String(server.address().port)))
