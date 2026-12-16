// AI会話の試しの画面（Phase 7 区切り0。開発者が手元で話してみるだけ）。
// npm run ai:try で開く。ゲーム本体の build（vite.config.ts）とは別の設定なので、公開の版には入らない。
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../../..', import.meta.url))

export default defineConfig({
  root,
  // .env.local を読まない（キーは画面で入れる。VITE_ の付かない名前は、どのみち画面には渡らない）
  envDir: root,
  server: { port: 5180, strictPort: false, open: true, fs: { allow: [repo] } },
  build: { outDir: fileURLToPath(new URL('../../../node_modules/.tmp/ai-try', import.meta.url)) },
})
