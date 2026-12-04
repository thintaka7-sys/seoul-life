import { useCallback } from 'react'
import { useGame } from '../app/GameContext'
import { Button } from '../components/Button'
import { findBook, findLocation } from '../data'
import { BookReader } from './event/BookStep'

/** 施設の絵本コーナーから、読んだ絵本をもう一度読む（記録・経験値は変えない。最後まで読んだら施設の画面に戻る） */
export function BookReplayPage({ bookId }: { bookId: string }) {
  const { dispatch } = useGame()
  const book = findBook(bookId)
  const close = useCallback(() => dispatch({ type: 'closeStudyScene' }), [dispatch])
  return (
    <main className="screen">
      <header className="screen__header event-header">
        <div>
          <p className="screen__eyebrow">{findLocation(book?.location ?? null)?.nameJa ?? ''}の絵本コーナー</p>
          <h1 className="screen__title">{book?.titleJa ?? '絵本'}</h1>
        </div>
        <div className="event-header__actions">
          <button type="button" className="link-button" onClick={close}>
            閉じる
          </button>
        </div>
      </header>
      <div className="screen__body">
        {book === undefined ? (
          <div className="panel">
            <p>絵本が見つかりませんでした。</p>
            <Button onClick={close}>戻る</Button>
          </div>
        ) : (
          <BookReader book={book} onDone={close} doneLabel="読み終えて閉じる" />
        )}
      </div>
    </main>
  )
}
