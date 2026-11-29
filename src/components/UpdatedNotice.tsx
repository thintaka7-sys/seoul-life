import { useSyncExternalStore } from 'react'
import { getPwaState, subscribePwa } from '../pwa/pwaState'
import { Notice } from './Notice'

/**
 * 新しい版に切り替えた直後の知らせ（PWA。GAME_SPEC 10-6）。タイトル画面と自宅に出す（ほかの画面に移ったら消す。src/app/App.tsx）。
 * 新しい版は自動で切り替える（src/pwa/register.ts）ので、押すボタンはない
 */
export function UpdatedNotice() {
  const { updated } = useSyncExternalStore(subscribePwa, getPwaState, getPwaState)
  if (updated === null) return null
  return (
    <Notice tone="info">
      <p role="status" className="update-notice">
        新しい版に切り替えました。
      </p>
    </Notice>
  )
}
