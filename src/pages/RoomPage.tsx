import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useGame, nowIso } from '../app/GameContext'
import { glossSpansOf } from '../app/glossary'
import { useFuriganaDisplay } from '../app/hooks'
import { formatDateTime } from '../app/saveSummary'
import { Button } from '../components/Button'
import { FurnitureThumb } from '../components/FurnitureThumb'
import { KoreanText } from '../components/KoreanText'
import { Notice } from '../components/Notice'
import { RoomScene } from '../components/scene/RoomScene'
import { ScreenLayout } from '../components/ScreenLayout'
import { SpeakButton } from '../components/SpeakButton'
import { useGlossPopup } from '../components/useGlossPopup'
import { backgroundImage, content, findVocab } from '../data'
import type { Furniture, RoomSlot } from '../data/types'
import { nextEvent } from '../game/events/events'
import { isInCatalog, placedFurniture, purchaseState, visibleSlots, type PurchaseState } from '../game/home/home'
import { levelOf } from '../game/progression/level'
import type { GlossSpan } from '../learning/gloss/resolve'
import type { SaveData } from '../storage/saveData'

type Tab = 'decorate' | 'catalog' | 'items'

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'decorate', label: '飾る' },
  { id: 'catalog', label: 'カタログ' },
  { id: 'items', label: '持ち物' },
]

function slotName(id: string): string {
  return content.balance.room.slots.find((s) => s.id === id)?.nameJa ?? id
}

/** 布団・カーテンの場所か（Phase 10。言葉を「置く」から「使う・替える」にする） */
function isCoverSlot(id: string): boolean {
  return content.balance.room.slots.find((s) => s.id === id)?.kind === 'cover'
}

/** 家具の韓国語の名前（単語があるものだけ。押すと意味が出て「覚える」で見かけた単語に入る） */
function FurnitureKorean({ item, chapter, onGloss }: { item: Furniture; chapter: number; onGloss: (span: GlossSpan) => void }) {
  const display = useFuriganaDisplay(chapter)
  const v = item.vocab === null ? undefined : findVocab(item.vocab)
  const spans = useMemo(() => (v === undefined ? undefined : glossSpansOf(v.korean, [{ text: v.korean, vocab: v.id }])), [v])
  if (v === undefined) return null
  return (
    <span className="furniture__korean" lang="ko">
      <KoreanText korean={v.korean} reading={v.pronunciation} display={display} glossSpans={spans} onGloss={onGloss} />
      <SpeakButton text={v.korean} />
    </span>
  )
}

function stateText(state: PurchaseState): string {
  switch (state.kind) {
    case 'owned':
      return '持っています'
    case 'milestone':
      return `スタンプ${state.days}個の節目でもらえます`
    // 次の2つはカタログに出さない（isInCatalog）。念のための言葉
    case 'gift':
      return 'おはなしの中でもらえます'
    case 'story':
      return 'おはなしを進めると、カタログに並びます'
    case 'level':
      return `Lv.${state.level} で買えます`
    case 'coins':
      return `コインが、あと ${state.short} 枚 足りません`
    case 'available':
      return `${state.price} コイン`
  }
}

interface PanelProps {
  save: SaveData
  chapter: number
  onGloss: (span: GlossSpan) => void
}

/** 買って、その場所に置く（試しに置いてみた家具を買うときは、置いてある物と入れかえる） */
function useBuy(setMessage: (m: string) => void) {
  const { dispatch } = useGame()
  return (save: SaveData, item: Furniture, replace: boolean) => {
    const placeNow = replace || save.home.placement[item.slot] === undefined
    const now = nowIso()
    dispatch({ type: 'buyFurniture', furnitureId: item.id, now })
    if (replace) dispatch({ type: 'placeFurniture', slot: item.slot, furnitureId: item.id, now })
    if (isCoverSlot(item.slot)) setMessage(placeNow ? `「${item.nameJa}」を買って、${slotName(item.slot)}を替えました。` : `「${item.nameJa}」を買いました。「飾る」で、${slotName(item.slot)}を替えられます。`)
    else setMessage(placeNow ? `「${item.nameJa}」を買って、${slotName(item.slot)}に置きました。` : `「${item.nameJa}」を買いました。「飾る」で、${slotName(item.slot)}の家具と入れかえられます。`)
  }
}

/**
 * 飾る：場所を選んで、持っている家具を置く・外す。
 * 布団・カーテンの場所（kind が cover。Phase 10）は、どれか1つを選ぶ。「何も置かない」の代わりに、最初の布団・カーテンに戻すボタンを先頭に出す
 */
function DecoratePanel({
  save,
  slot,
  slots,
  onSlot,
  onCatalog,
  pickRef,
}: PanelProps & { slot: RoomSlot; slots: readonly RoomSlot[]; onSlot: (id: string) => void; onCatalog: () => void; pickRef: RefObject<HTMLElement | null> }) {
  const { dispatch } = useGame()
  const room = content.balance.room
  const owned = content.furniture.filter((f) => f.slot === slot.id && save.home.owned[f.id] !== undefined)
  const current = save.home.placement[slot.id]
  const isCover = slot.kind === 'cover'
  return (
    <>
      <section className="panel" aria-label="場所">
        <h2 className="section-title">場所を選ぶ</h2>
        <div className="slot-tabs" role="group" aria-label="家具を置く場所">
          {slots.map((s) => {
            const placed = content.furniture.find((f) => f.id === save.home.placement[s.id])
            return (
              <button key={s.id} type="button" className="slot-tab" aria-pressed={s.id === slot.id} data-slot={s.id} onClick={() => onSlot(s.id)}>
                <span className="slot-tab__name">
                  {room.slots.findIndex((r) => r.id === s.id) + 1}. {s.nameJa}
                </span>
                <span className="slot-tab__item">{placed?.nameJa ?? s.defaultNameJa ?? 'なし'}</span>
              </button>
            )
          })}
        </div>
      </section>
      <section className="panel" aria-label={`${slot.nameJa}に${isCover ? '使う物' : '置く家具'}`} ref={pickRef}>
        <h2 className="section-title">{isCover ? `${slot.nameJa}を選ぶ` : `${slot.nameJa}に置く`}</h2>
        {isCover ? (
          <div className="furniture-choices">
            <Button
              className="furniture-choice"
              aria-pressed={current === undefined}
              data-furniture="default"
              onClick={() => dispatch({ type: 'placeFurniture', slot: slot.id, furnitureId: null, now: nowIso() })}
            >
              {current === undefined ? '✓ ' : ''}
              {slot.defaultNameJa}
            </Button>
            {owned.map((f) => (
              <Button
                key={f.id}
                className="furniture-choice"
                aria-pressed={current === f.id}
                data-furniture={f.id}
                onClick={() => dispatch({ type: 'placeFurniture', slot: slot.id, furnitureId: f.id, now: nowIso() })}
              >
                {current === f.id ? '✓ ' : ''}
                {f.nameJa}
              </Button>
            ))}
          </div>
        ) : owned.length === 0 ? (
          <>
            <p>この場所に置ける家具を、まだ持っていません。</p>
            <Button onClick={onCatalog}>カタログを見る</Button>
          </>
        ) : (
          <div className="furniture-choices">
            {owned.map((f) => (
              <Button
                key={f.id}
                className="furniture-choice"
                aria-pressed={current === f.id}
                data-furniture={f.id}
                onClick={() => dispatch({ type: 'placeFurniture', slot: slot.id, furnitureId: f.id, now: nowIso() })}
              >
                {current === f.id ? '✓ ' : ''}
                {f.nameJa}
              </Button>
            ))}
            <Button disabled={current === undefined} onClick={() => dispatch({ type: 'placeFurniture', slot: slot.id, furnitureId: null, now: nowIso() })}>
              何も置かない
            </Button>
          </div>
        )}
      </section>
    </>
  )
}

/**
 * カタログ：コインで家具を買う。節目専用の家具も、もらえる節目を見せる。
 * まだ持っていない家具は「試しに置いてみる」で、買う前に部屋に置いた見た目を見られる（買えない家具も）
 */
function CatalogPanel({ save, chapter, onGloss, message, setMessage, onTrial }: PanelProps & { message: string | null; setMessage: (m: string) => void; onTrial: (item: Furniture) => void }) {
  const levels = content.balance.levels
  // 物語の中でもらう家具と、まだ物語が進んでいない家具は出さない（話の先取りになるので。GAME_SPEC 6-3）
  const listed = content.furniture.filter((f) => isInCatalog(f, save.progress.completedEvents))
  const sold = listed.filter((f) => f.milestone === null).sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
  const gifts = listed.filter((f) => f.milestone !== null).sort((a, b) => (a.milestone ?? 0) - (b.milestone ?? 0))
  const buy = useBuy(setMessage)

  const row = (f: Furniture) => {
    const state = purchaseState(f, save, levels)
    return (
      <li key={f.id} className={`catalog-item catalog-item--${state.kind}`} data-id={f.id}>
        <FurnitureThumb item={f} size="small" />
        <div className="catalog-item__body">
          <p className="catalog-item__name">{f.nameJa}</p>
          <FurnitureKorean item={f} chapter={chapter} onGloss={onGloss} />
          <p className="catalog-item__meta">
            {slotName(f.slot)}
            {f.price !== null && (
              <>
                ・<span className="catalog-item__price">{f.price} コイン</span>
              </>
            )}
          </p>
          {state.kind !== 'available' && <p className="catalog-item__state">{stateText(state)}</p>}
        </div>
        {/* ボタンは行の下に並べる（絵・名前・説明と重ねない。幅が足りなければボタンごとに次の行へ） */}
        {state.kind !== 'owned' && (
          <div className="catalog-item__action">
            <Button className="catalog-item__trial" onClick={() => onTrial(f)}>
              試しに置いてみる
            </Button>
            {state.kind === 'available' && (
              <Button variant="primary" onClick={() => buy(save, f, false)}>
                買う
              </Button>
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <>
      {message !== null && (
        <Notice tone="info">
          <p role="status">{message}</p>
        </Notice>
      )}
      <section className="panel" aria-label="カタログ">
        <h2 className="section-title">カタログ（コインで買う）</h2>
        <ul className="catalog-list">{sold.map(row)}</ul>
      </section>
      <section className="panel" aria-label="節目のごほうびの家具">
        <h2 className="section-title">スタンプの節目でもらえる家具</h2>
        <ul className="catalog-list">{gifts.map(row)}</ul>
        <p className="muted small">集めたスタンプの合計が節目の数になると、もらえます（スタンプカード）。</p>
      </section>
    </>
  )
}

/** 持ち物：持っている家具（GAME_SPEC 6-3 のアイテムの確認） */
function ItemsPanel({ save, chapter, onGloss }: PanelProps) {
  const owned = content.furniture.filter((f) => save.home.owned[f.id] !== undefined)
  return (
    <section className="panel" aria-label="持ち物">
      <h2 className="section-title">
        持っている家具：{owned.length} / {content.furniture.length}
      </h2>
      {owned.length === 0 ? (
        <p>まだ家具を持っていません。カタログで買うか、スタンプの節目でもらえます。</p>
      ) : (
        <ul className="catalog-list">
          {owned.map((f) => {
            const placed = save.home.placement[f.slot] === f.id
            const at = save.home.owned[f.id]?.at
            return (
              <li key={f.id} className="catalog-item" data-id={f.id}>
                <FurnitureThumb item={f} size="large" />
                <div className="catalog-item__body">
                  <p className="catalog-item__name">{f.nameJa}</p>
                  <FurnitureKorean item={f} chapter={chapter} onGloss={onGloss} />
                  <p className="catalog-item__meta">
                    {isCoverSlot(f.slot)
                      ? placed
                        ? `${slotName(f.slot)}に使っています`
                        : `しまってあります（${slotName(f.slot)}に使えます）`
                      : placed
                        ? `${slotName(f.slot)}に置いています`
                        : `しまってあります（${slotName(f.slot)}に置けます）`}
                    {at !== undefined && `・${formatDateTime(at)} に手に入れた`}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** 試しに置いている家具：名前と、買えるか（買えなければ理由）。「買う」「やめる」 */
function TrialBar({ save, item, onBuy, onEnd }: { save: SaveData; item: Furniture; onBuy: () => void; onEnd: () => void }) {
  const state = purchaseState(item, save, content.balance.levels)
  return (
    <section className="trial-bar" aria-label="試しに置いてみる" data-trial={item.id}>
      <p className="trial-bar__text">
        <span className="trial-bar__label">試しに置いています</span>
        <strong>{item.nameJa}</strong>（{slotName(item.slot)}）
        {state.kind !== 'available' && <span className="trial-bar__state">{stateText(state)}</span>}
      </p>
      <div className="trial-bar__actions">
        {state.kind === 'available' && (
          <Button variant="primary" onClick={onBuy}>
            買う（{state.price} コイン）
          </Button>
        )}
        <Button onClick={onEnd}>やめる</Button>
      </div>
    </section>
  )
}

/** 部屋を飾る（GAME_SPEC 6-3。Phase 4）：部屋の絵と、飾る・カタログ・持ち物 */
export function RoomPage() {
  const { state, dispatch } = useGame()
  const room = content.balance.room
  const [tab, setTab] = useState<Tab>('decorate')
  const [slotId, setSlotId] = useState(room.slots[0]?.id ?? '')
  const [trialId, setTrialId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const pickRef = useRef<HTMLElement>(null)
  // 部屋の絵の印を押したら、その場所の家具を選ぶところ（「○○に置く」）が見えるようにする
  const [picked, setPicked] = useState(0)
  useEffect(() => {
    if (picked === 0) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    pickRef.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [picked])
  const save = state.save
  const chapter = save === null ? 1 : (nextEvent(content.events, save.progress)?.chapter ?? content.events.at(-1)?.chapter ?? 1)
  const gloss = useGlossPopup(chapter)
  const buy = useBuy(setMessage)
  if (save === null) return null
  const image = backgroundImage('home')
  // 試しに置けるのは、まだ持っていない家具だけ（買ったら試しは終わり）
  const trial = content.furniture.find((f) => f.id === trialId && save.home.owned[f.id] === undefined) ?? null
  const placed = placedFurniture(save, room, content.furniture, trial)
  // 布団・カーテンの場所は、1つでも持ってから出す（GAME_SPEC 6-3。Phase 10）
  const shown = visibleSlots(save, room, content.furniture)
  const slot = shown.find((s) => s.id === slotId) ?? shown[0]
  const level = levelOf(save.stats.xp, content.balance.levels)
  const props: PanelProps = { save, chapter, onGloss: gloss.onGloss }
  const showSlots = tab === 'decorate' && trial === null

  function startTrial(item: Furniture) {
    setTrialId(item.id)
    setMessage(null)
    viewRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <ScreenLayout eyebrow="自宅" title="部屋を飾る" back={{ onClick: () => dispatch({ type: 'closeStudyScene' }) }} footer={<Button onClick={() => dispatch({ type: 'closeStudyScene' })}>戻る</Button>}>
      <p className="panel room-status">
        <span>Lv.{level}</span>
        <span>
          コイン <strong className="room-status__coins">{save.stats.coins}</strong>
        </span>
      </p>
      <div className="room-view" ref={viewRef}>
        {image === undefined ? (
          <p className="muted">部屋の絵がまだありません。</p>
        ) : (
          <RoomScene
            image={image}
            placed={placed}
            slots={showSlots ? shown : undefined}
            selected={showSlots ? (slot?.id ?? null) : null}
            markers={
              trial === null
                ? {
                    slots: shown,
                    selected: tab === 'decorate' ? (slot?.id ?? null) : null,
                    onPick: (id) => {
                      setTab('decorate')
                      setSlotId(id)
                      setPicked((n) => n + 1)
                    },
                  }
                : undefined
            }
          />
        )}
      </div>
      {trial !== null && (
        <TrialBar
          save={save}
          item={trial}
          onBuy={() => {
            buy(save, trial, true)
            setTrialId(null)
          }}
          onEnd={() => setTrialId(null)}
        />
      )}
      <div className="mode-tabs mode-tabs--3" role="group" aria-label="表示">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="mode-tab"
            aria-pressed={tab === t.id}
            onClick={() => {
              setTab(t.id)
              setTrialId(null)
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'decorate' && slot !== undefined && <DecoratePanel {...props} slot={slot} slots={shown} onSlot={setSlotId} onCatalog={() => setTab('catalog')} pickRef={pickRef} />}
      {tab === 'catalog' && <CatalogPanel {...props} message={message} setMessage={setMessage} onTrial={startTrial} />}
      {tab === 'items' && <ItemsPanel {...props} />}
      {gloss.popup}
    </ScreenLayout>
  )
}
