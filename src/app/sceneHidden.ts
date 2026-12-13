import { createContext, useContext } from 'react'

/**
 * 設定を今の画面の上に重ねて出している間、下の画面は消さずに隠しておく（Phase 6 区切り3。やりかけを続きから出すため）。
 * 隠れている画面の中では true。早送り・マイク・重ねて出す板（Overlay）は、これを見て止める・出さない。
 */
export const SceneHiddenContext = createContext(false)

export function useSceneHidden(): boolean {
  return useContext(SceneHiddenContext)
}
