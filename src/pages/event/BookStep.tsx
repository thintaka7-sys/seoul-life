import { useEffect, useMemo, useRef, useState } from 'react'
import { nowIso, useGame } from '../../app/GameContext'
import { glossSpansOf } from '../../app/glossary'
import { useCanSpeak, useFuriganaDisplay, useSpeak } from '../../app/hooks'
import { bgmOverride } from '../../app/overrides'
import { playSceneSound } from '../../audio/sceneSounds'
import { Button } from '../../components/Button'
import { DraftBadge } from '../../components/DraftBadge'
import { KoreanText } from '../../components/KoreanText'
import { assetUrl } from '../../components/scene/assetUrl'
import { SpeakButton } from '../../components/SpeakButton'
import { useGlossPopup } from '../../components/useGlossPopup'
import { bookImage } from '../../data'
import type { Book, ReadingLine } from '../../data/types'
import type { FuriganaDisplay } from '../../learning/furigana/furigana'

/** 本文の1文（読み物の本文と同じ：フリガナ・単語のタップ・読み上げ） */
function BookLine({ line, display, showJapanese, onGloss }: { line: ReadingLine; display: FuriganaDisplay; showJapanese: boolean; onGloss: ReturnType<typeof useGlossPopup>['onGloss'] }) {
  const spans = useMemo(() => glossSpansOf(line.korean, line.glosses), [line])
  return (
    <li className="book__line">
      <div className="ko-row">
        <KoreanText korean={line.korean} reading={line.pronunciation} display={display} glossSpans={spans} onGloss={onGloss} />
        <SpeakButton text={line.korean} />
      </div>
      {showJapanese && <p className="book__ja">{line.japanese}</p>}
    </li>
  )
}

/** ページの絵（横長 4:3）。絵がまだないときは、仮の絵（色の板と「絵」の文字）を出す */
function BookPicture({ imageKey, alt }: { imageKey: string; alt: string }) {
  const image = bookImage(imageKey)
  return (
    <div className="book__picture" data-book-image={imageKey}>
      {image === undefined ? <span className="book__picture-placeholder">絵（{imageKey}）</span> : <img src={assetUrl(image.src)} width={image.width} height={image.height} alt={alt} />}
    </div>
  )
}

/**
 * 絵本を読む（GAME_SPEC 4-7）。1ページずつ、上に絵、下に本文。
 * 日本語訳はページごとに「日本語訳を見る」で出す（問題がないので隠さなくてよい）。ページをめくると効果音 page、読んでいる間は BGM book。
 * 最後のページの「読み終える」で onDone（初めて読み終えたときの経験値・記録は、呼ぶ側の処理）
 */
export function BookReader({ book, onDone, doneLabel = '読み終える' }: { book: Book; onDone: () => void; doneLabel?: string }) {
  const display = useFuriganaDisplay(book.chapter)
  const gloss = useGlossPopup(book.chapter)
  const speak = useSpeak()
  const canSpeak = useCanSpeak()
  const [index, setIndex] = useState(0)
  const [showJapanese, setShowJapanese] = useState(false)
  const top = useRef<HTMLElement>(null)
  const page = book.pages[index]
  const last = index === book.pages.length - 1

  // 読んでいる間は絵本の曲。閉じたら元の曲に戻す
  useEffect(() => {
    bgmOverride.set('book')
    return () => bgmOverride.set(null)
  }, [])
  // 次のページの絵を先に読み込んでおく（めくったときに絵が遅れて出ないように）
  useEffect(() => {
    const next = book.pages[index + 1]
    const image = next === undefined ? undefined : bookImage(next.image)
    if (image !== undefined) new Image().src = assetUrl(image.src)
  }, [book, index])

  function turn(to: number) {
    if (to < 0 || to >= book.pages.length || to === index) return
    playSceneSound('page')
    setIndex(to)
    setShowJapanese(false)
    top.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  if (page === undefined) return null
  return (
    <div className="book-step">
      <section ref={top} className="book" aria-label={`絵本「${book.titleJa}」`} data-book={book.id} data-page={index + 1}>
        <header className="book__header">
          {!book.reviewed && <DraftBadge />}
          <div className="ko-row book__title">
            <KoreanText korean={book.title.korean} reading={book.title.pronunciation} display={display} />
            <SpeakButton text={book.title.korean} />
          </div>
          <p className="book__page-count" aria-live="polite">
            {index + 1} / {book.pages.length} ページ
          </p>
        </header>
        <BookPicture key={page.image} imageKey={page.image} alt={`${book.titleJa}の絵（${index + 1}ページ目）`} />
        <ul className="book__lines">
          {page.lines.map((line, i) => (
            <BookLine key={`${index}-${i}`} line={line} display={display} showJapanese={showJapanese} onGloss={gloss.onGloss} />
          ))}
        </ul>
        <div className="book__tools">
          <Button
            className="book__listen"
            disabled={!canSpeak}
            onClick={() => speak(page.lines.map((l) => l.korean).join(' '))}
            title={canSpeak ? undefined : 'この端末では読み上げが使えません'}
          >
            このページを聞く
          </Button>
          <Button className="book__translation" aria-pressed={showJapanese} onClick={() => setShowJapanese((s) => !s)}>
            {showJapanese ? '日本語訳を隠す' : '日本語訳を見る'}
          </Button>
        </div>
      </section>
      <nav className="book__nav" aria-label="ページをめくる">
        <Button className="book__prev" sound={null} disabled={index === 0} onClick={() => turn(index - 1)}>
          ← 前のページ
        </Button>
        {last ? (
          <Button
            variant="primary"
            className="book__done"
            onClick={onDone}
          >
            {doneLabel}
          </Button>
        ) : (
          <Button variant="primary" className="book__next" sound={null} onClick={() => turn(index + 1)}>
            次のページ →
          </Button>
        )}
      </nav>
      {gloss.popup}
    </div>
  )
}

/** イベントの book の段階：絵本を最後まで読む。読み終えたら記録（初めてなら経験値）して次の段階へ */
export function BookStep({ book }: { book: Book }) {
  const { dispatch } = useGame()
  return <BookReader book={book} onDone={() => dispatch({ type: 'bookDone', now: nowIso() })} />
}
