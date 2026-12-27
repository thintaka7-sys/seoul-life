import { useGame, nowIso } from '../app/GameContext'
import { Button } from '../components/Button'
import { ExportReminder } from '../components/ExportReminder'
import { Hud } from '../components/Hud'
import { Notice } from '../components/Notice'
import { Stage } from '../components/scene/Stage'
import { ScreenLayout } from '../components/ScreenLayout'
import { UpdatedNotice } from '../components/UpdatedNotice'
import { assetUrl } from '../components/scene/assetUrl'
import { backgroundImage, bookImage, content, findCharacter, findConversation, findLocation } from '../data'
import { personAtLocation } from '../game/characters/figure'
import { nextEventAt, replaysByChapter } from '../game/events/events'
import { isMovedIn } from '../game/home/home'
import { orderWords } from './event/orderWords'

export function LocationPage({ locationId }: { locationId: string }) {
  const { state, dispatch } = useGame()
  const location = findLocation(locationId)
  const save = state.save
  const next = save === null ? undefined : nextEventAt(content.events, save.progress, locationId)
  const resuming = next !== undefined && save?.progress.activeEvent?.id === next.id
  // もう一度遊ぶ：章ごとに分け、新しい章を上に。はじめは、いちばん新しい章だけを開く（開け閉めは保存しない）
  const replays = save === null ? [] : replaysByChapter(content.events, save.progress, locationId)
  // 注文の段階のあるイベントを終えたら（一度注文できたら）、ここから何度でも注文し直せる（GAME_SPEC 4-4）。
  // eventOnly の注文（第11章の服屋など）は、イベントの中だけで使うので出さない
  const orders =
    save === null
      ? []
      : content.orders.filter((o) => {
          if (o.location !== locationId || o.eventOnly === true) return false
          const event = content.events.find((e) => e.steps.some((s) => s.type === 'order' && s.id === o.id))
          return save.learning.orders[o.id] !== undefined || (event !== undefined && save.progress.completedEvents.includes(event.id))
        })
  // 絵本コーナー（GAME_SPEC 4-7）：この施設の絵本のうち、一度読んだもの
  const books = save === null ? [] : content.books.filter((b) => b.location === locationId && save.progress.booksRead[b.id] !== undefined)

  return (
    <ScreenLayout
      eyebrow="施設"
      title={location?.nameJa ?? locationId}
      back={{ label: 'マップへ', onClick: () => dispatch({ type: 'backToMap', now: nowIso() }) }}
      footer={
        <>
          <Button onClick={() => dispatch({ type: 'backToMap', now: nowIso() })}>外に出る（マップへ）</Button>
          <Button onClick={() => dispatch({ type: 'openSettings' })}>設定</Button>
        </>
      }
    >
      <Hud />
      {locationId === 'home' && (
        <>
          <UpdatedNotice />
          <ExportReminder />
        </>
      )}
      {save?.progress.notices.includes('storyRestructured') === true && (
        <Notice tone="info">
          <p>物語が新しくなりました（第1章「韓国に到着」から始まります）。覚えた単語・復習・スタンプ・経験値は、そのまま残っています。</p>
          <Button onClick={() => dispatch({ type: 'dismissNotice', notice: 'storyRestructured', now: nowIso() })}>わかりました</Button>
        </Notice>
      )}
      {save?.progress.notices.includes('progressionIntroduced') === true && (
        <Notice tone="info">
          <p>
            レベル・コイン・実績が加わりました。これまでの学習で、実績を{Object.keys(save.achievements).length}個達成し、コインを{save.stats.coins}枚もらっています。
          </p>
          <Button onClick={() => dispatch({ type: 'dismissNotice', notice: 'progressionIntroduced', now: nowIso() })}>わかりました</Button>
        </Notice>
      )}
      <Stage locationId={locationId} characterId={personAtLocation(location, next, findConversation, findCharacter)} hasBackground={backgroundImage(locationId) !== undefined} />

      <div className="panel actions">
        {next !== undefined ? (
          <Button variant="primary" onClick={() => dispatch({ type: 'startEvent', eventId: next.id, now: nowIso() })}>
            {next.actionJa}
            {resuming && '（つづきから）'}
          </Button>
        ) : (
          <p className="muted">いまは、ここですることはありません。</p>
        )}

        {orders.map((o) => (
          <Button key={o.id} onClick={() => dispatch({ type: 'openOrder', orderId: o.id })}>
            {orderWords(o).open}
          </Button>
        ))}

        {books.length > 0 && (
          <section className="book-corner" aria-label="絵本コーナー">
            <h2 className="section-title">絵本コーナー（読んだ絵本を、もう一度読めます）</h2>
            <ul className="book-corner__list">
              {books.map((b) => {
                const cover = bookImage(b.cover)
                return (
                  <li key={b.id}>
                    <Button className="book-corner__item" onClick={() => dispatch({ type: 'openBookReplay', bookId: b.id })}>
                      <span className="book-corner__cover" aria-hidden="true">
                        {cover !== undefined && <img src={assetUrl(cover.src)} width={cover.width} height={cover.height} alt="" loading="lazy" />}
                      </span>
                      <span className="book-corner__title">
                        <span>{b.titleJa}</span>
                        <span className="book-corner__ko" lang="ko">
                          {b.title.korean}
                        </span>
                      </span>
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {locationId === 'home' && (
          <>
            <Button onClick={() => dispatch({ type: 'openStudy' })}>
              {/* 幅320 で「ハング／ル）」と語の途中で折れないよう、かっこの所はまとめて折り返す（HUD の「（残りn）」と同じ） */}
              勉強する<span className="nowrap">（復習・練習・ハングル）</span>
            </Button>
            {save !== null && isMovedIn(save.progress, content.balance.room) && <Button onClick={() => dispatch({ type: 'openRoom' })}>部屋を飾る（家具）</Button>}
            <Button onClick={() => dispatch({ type: 'openDictionary' })}>図鑑を見る</Button>
            <Button onClick={() => dispatch({ type: 'openStamps' })}>スタンプカード</Button>
            <Button onClick={() => dispatch({ type: 'openAchievements' })}>実績</Button>
            <Button onClick={() => dispatch({ type: 'openAlbum' })}>おはなしのアルバム</Button>
          </>
        )}

        {replays.length > 0 && (
          <section className="replays" aria-label="もう一度遊ぶ">
            <h2 className="section-title">もう一度遊ぶ（経験値は、初めて正解した問題だけ）</h2>
            {replays.map((group, i) => {
              const title = content.chapters.find((c) => c.chapter === group.chapter)?.titleJa
              return (
                <details key={`${locationId}-${group.chapter}`} className="replays__chapter" open={i === 0}>
                  {/* 見出しはおはなしのアルバムと同じ書き方（章の番号と題名のあいだに全角の空白） */}
                  <summary className="replays__summary">
                    第{group.chapter}章{title !== undefined && `　${title}`}
                  </summary>
                  <div className="replays__list">
                    {group.events.map((e) => (
                      <Button key={e.id} onClick={() => dispatch({ type: 'startEvent', eventId: e.id, now: nowIso() })}>
                        {e.objectiveJa}
                      </Button>
                    ))}
                  </div>
                </details>
              )
            })}
          </section>
        )}
      </div>
    </ScreenLayout>
  )
}
