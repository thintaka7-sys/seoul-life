import type { ReactNode } from 'react'
import { Button } from './Button'

interface ScreenLayoutProps {
  title: ReactNode
  /** タイトルの上に出す小さな見出し（例：施設名の上の「施設」） */
  eyebrow?: string
  children: ReactNode
  /** 画面の下に並べるボタン */
  footer?: ReactNode
  /**
   * 画面の上（題の上）にも出す「戻る」ボタン。下のボタンと同じ動きにする。
   * 中身が長くなる一覧の画面に付ける（答えている途中の画面には付けない。指が当たって途中でやめないように）
   */
  back?: { label?: string; onClick: () => void }
}

export function ScreenLayout({ title, eyebrow, children, footer, back }: ScreenLayoutProps) {
  return (
    <main className="screen">
      <header className="screen__header">
        {back && (
          <Button className="screen__back" onClick={back.onClick}>
            <span aria-hidden="true">← </span>
            {back.label ?? '戻る'}
          </Button>
        )}
        {eyebrow && <p className="screen__eyebrow">{eyebrow}</p>}
        <h1 className="screen__title">{title}</h1>
      </header>
      <div className="screen__body">{children}</div>
      {footer && <footer className="screen__footer">{footer}</footer>}
    </main>
  )
}
