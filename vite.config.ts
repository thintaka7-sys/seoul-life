import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'

// 版の番号（設定の画面の下に出す。src/app/buildInfo.ts）：最後のコミットの日付と番号。
// 手元でコミットしていない変更があるときは、番号に「+」を付ける（公開する版は GitHub Actions がコミットから作るので付かない）
function buildInfo(): { date: string; commit: string } {
  try {
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
    const [commit, date] = git('log', '-1', '--format=%h %cd', '--date=format:%Y-%m-%d').split(' ')
    const dirty = git('status', '--porcelain', '--untracked-files=no') !== ''
    return { date, commit: dirty ? `${commit}+` : commit }
  } catch {
    return { date: '不明', commit: '不明' }
  }
}

// GitHub Pages では https://<ユーザー名>.github.io/seoul-life/ で公開されるため、base をリポジトリ名に合わせる。
export default defineConfig({
  base: '/seoul-life/',
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo()),
  },
  plugins: [
    react(),
    // PWA（ホーム画面への追加・オフラインでの起動。GAME_SPEC 10-1・10-6。Phase 4 計画 Q10〜Q13）
    VitePWA({
      // 新しい版を受け取ったら、すぐに受け持つ（skipWaiting・clientsClaim）。ページは、やりかけの物の途中でなければ読み直す（src/pwa/register.ts）。
      // 2026-11-30 に 'prompt'（「更新する」を押すまで切り替えない）から変えた。iPhone で、押さないまま古い版の絵が残ったため
      registerType: 'autoUpdate',
      // 登録は src/pwa/pwa.ts で行う（更新の知らせを画面に出すため）
      injectRegister: false,
      manifest: {
        name: '서울에서 살기 — ソウルで暮らそう！',
        short_name: '서울에서 살기',
        description: 'ソウルの街で暮らしながら韓国語を身につける、日本語話者向けのライフシミュレーションゲーム',
        lang: 'ja',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f8f3ec',
        theme_color: '#f8f3ec',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // ゲーム本体・絵・効果音を端末に保存する。BGM（約15MB）は保存しない（Q11。オフラインでは BGM なしで遊ぶ）
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico}', 'audio/sfx/*.mp3'],
        // アイコンは manifest の分を vite-plugin-pwa が足すので、ここでは数えない（二重に入れない）。ほかは vite-plugin-pwa の初期値
        globIgnores: ['**/node_modules/**', 'sw.js', 'workbox-*.js', 'icons/**'],
        // 中身の印（revision）を付けずに保存してよいのは、名前に中身の印が入っている Vite のゲーム本体（assets/index-XXXXXXXX.js など）だけ。
        // vite-plugin-pwa の初期値は assets/ の下すべてで、差し替えても名前の変わらない絵（assets/room/…・assets/fur/…・assets/bg/… など）まで
        // 印なしになり、新しい版でも前に保存した古い絵を使い続けていた（2026-11-30。iPhone で木の引き出しが古いまま）
        dontCacheBustURLsMatching: /^assets\/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css)$/,
        // 絵・音の URL には、差し替えたときのための ?v=… が付いている。保存したファイルと同じものとして扱う
        // （保存したファイルには上の印が付くので、新しい版の Service Worker は、変わった絵を必ず取り直す）
        ignoreURLParametersMatching: [/^v$/],
        cleanupOutdatedCaches: true,
        // 新しい版を受け取ったら、待たずに受け持つ（registerType: 'autoUpdate' でも、登録を自分で行う injectRegister: false のときは、ここで指定しないと付かない）
        skipWaiting: true,
        clientsClaim: true,
        // ゲーム本体（JS）は 1MB 近いので、上限を上げる
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
})
