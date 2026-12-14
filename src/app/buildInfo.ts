// 版の番号（Phase 6 区切り5）。build のときに vite.config.ts が git から入れる（公開した日付・コミットの番号）。
// 不具合を知らせてもらうときに、どの版かが分かるように、設定の画面の下に出す。

export type BuildInfo = { date: string; commit: string }

declare const __BUILD_INFO__: BuildInfo

export const BUILD_INFO: BuildInfo = __BUILD_INFO__

/** 設定の画面に出す形：「版 2026-12-14・a890d9d」 */
export function versionLabel(info: BuildInfo): string {
  return `版 ${info.date}・${info.commit}`
}
