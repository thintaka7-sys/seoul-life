import type { CSSProperties } from 'react'
import { content, roomFurnitureImage } from '../../data'
import type { Furniture, ImageAsset, RoomBox, RoomCutAsset, RoomSlot } from '../../data/types'
import type { PlacedFurniture } from '../../game/home/home'
import { assetUrl } from './assetUrl'
import { placeholderArt } from './furnitureArt'

/** 仮の絵の幅（部屋の絵の幅に対する %）。高さは同じ長さ（正方形） */
const PLACEHOLDER_SIZE = 9

function rectStyle(r: RoomBox): CSSProperties {
  return { left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` }
}

/** 仮の絵の範囲：場所の (x, y) を中心にした正方形。roomAspect は部屋の絵の 高さ÷幅 */
function placeholderBox(slot: RoomSlot, roomAspect: number): RoomBox {
  const w = PLACEHOLDER_SIZE
  const h = w / roomAspect
  return { x: slot.x - w / 2, y: slot.y - h / 2, w, h }
}

/** その家具が部屋の絵の中で占める範囲（切り出した家具は家具そのものの範囲、まだなければ仮の絵の範囲） */
function furnitureBox(slot: RoomSlot, item: Furniture, roomAspect: number): RoomBox {
  return roomFurnitureImage(item.image)?.itemBox ?? placeholderBox(slot, roomAspect)
}

/** いくつかの範囲をすべて囲む範囲 */
function unionBox(boxes: readonly RoomBox[]): RoomBox | null {
  if (boxes.length === 0) return null
  const x0 = Math.min(...boxes.map((r) => r.x))
  const y0 = Math.min(...boxes.map((r) => r.y))
  const x1 = Math.max(...boxes.map((r) => r.x + r.w))
  const y1 = Math.max(...boxes.map((r) => r.y + r.h))
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * 部屋に描き込んで切り出した家具（docs/PHASE4_HOME_PLAN.md 2-6）。光・向き・影は部屋の絵の中で描かれているので、そのまま重ねる：
 * 影（乗算）→ 家具 → 光（スクリーン）。手前の物（冷蔵庫など）に隠れる所は、描き込んだ絵ですでに隠れている
 */
function CutPiece({ slot, item, cut }: PlacedFurniture & { cut: RoomCutAsset }) {
  const style: CSSProperties = { ...rectStyle(cut.box), zIndex: slot.layer }
  return (
    <span className="room__cut" data-furniture={item.id} aria-hidden="true">
      {cut.shadow !== null && <img className="room__layer room__layer--shadow" src={assetUrl(cut.shadow.src)} style={style} alt="" decoding="async" />}
      <img className="room__layer room__item" src={assetUrl(cut.item.src)} style={style} alt="" decoding="async" />
      {cut.glow !== null && <img className="room__layer room__layer--glow" src={assetUrl(cut.glow.src)} style={style} alt="" decoding="async" />}
    </span>
  )
}

/** 部屋に描き込んだ絵がまだない家具：場所の真ん中に仮の絵（絵文字） */
function Placeholder({ slot, item, roomAspect }: PlacedFurniture & { roomAspect: number }) {
  return (
    <span className="room__placeholder" style={{ ...rectStyle(placeholderBox(slot, roomAspect)), zIndex: slot.layer }} data-furniture={item.id} aria-hidden="true">
      {placeholderArt(item.id)}
    </span>
  )
}

/** 場所の番号（1から。room.slots の並び。布団・カーテンの場所を出していないときも、番号は変えない） */
function slotNumber(slot: RoomSlot): number {
  return content.balance.room.slots.findIndex((s) => s.id === slot.id) + 1
}

/** 場所の枠（部屋を飾る画面）：その場所に置ける家具の範囲をすべて囲む */
function slotArea(slot: RoomSlot, roomAspect: number): RoomBox | null {
  return unionBox(content.furniture.filter((f) => f.slot === slot.id).map((f) => furnitureBox(slot, f, roomAspect)))
}

interface RoomSceneProps {
  image: ImageAsset
  /** 置いてある家具（奥から順。placedFurniture） */
  placed: readonly PlacedFurniture[]
  /** 部屋の絵の img に付ける class（背景に敷くときは backdrop__sharp） */
  imageClassName?: string
  /** 枠を見せる場所（部屋を飾る画面）。selected の場所は濃く見せる */
  slots?: readonly RoomSlot[]
  selected?: string | null
  /** 置き場所の印（部屋を飾る画面）。あれば6か所それぞれに押せる印を出し、押した場所の ID を渡す */
  markers?: { slots: readonly RoomSlot[]; selected: string | null; onPick: (slotId: string) => void }
}

/**
 * 部屋の絵に、置いた家具を重ねたもの（docs/PHASE4_HOME_PLAN.md 2-6）。
 * 布団・カーテン（場所の kind が cover。Phase 10）も、切り出した絵として同じように重ねる。場所の layer がいちばん小さいので、部屋の絵と家具の間に入る。
 * 家具は、部屋に描き込んで切り出した絵（roomFurniture）をそのまま重ねる。その絵がまだない家具は、場所の真ん中に仮の絵を出す。
 * 大きさは親が決める（--room-aspect に絵の縦横の比を入れる）
 */
export function RoomScene({ image, placed, imageClassName, slots, selected = null, markers }: RoomSceneProps) {
  const src = assetUrl(image.src)
  const roomAspect = image.height / image.width
  const style = { '--room-aspect': `${image.width} / ${image.height}` } as CSSProperties
  return (
    <div className="room" style={style} data-room-items={placed.length}>
      <img className={`room__bg${imageClassName === undefined ? '' : ` ${imageClassName}`}`} src={src} alt="" decoding="async" />
      {placed.map((p) => {
        const cut = roomFurnitureImage(p.item.image)
        // 家具を替えたら絵を作り直す（同じ img の src だけを替えると、新しい絵が届くまで前の絵が新しい枠に引き伸ばされて見える）
        const key = `${p.slot.id}:${p.item.id}`
        return cut === undefined ? <Placeholder key={key} {...p} roomAspect={roomAspect} /> : <CutPiece key={key} {...p} cut={cut} />
      })}
      {slots?.map((s) => {
        const area = slotArea(s, roomAspect)
        if (area === null) return null
        return (
          <span key={s.id} className={`room__slot${s.id === selected ? ' room__slot--selected' : ''}`} style={rectStyle(area)} data-slot-area={s.id} aria-hidden="true">
            <span className="room__slot-number">{slotNumber(s)}</span>
          </span>
        )
      })}
      {/* 置き場所の印（GAME_SPEC 6-3）。場所の範囲は重なることがあるので、範囲ではなく、場所の中心の印を押して選ぶ */}
      {markers?.slots.map((s) => (
        <button
          key={s.id}
          type="button"
          className="room__marker"
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
          aria-label={`${slotNumber(s)}. ${s.nameJa}に${s.kind === 'cover' ? '使う物' : '置く家具'}を選ぶ`}
          aria-pressed={s.id === markers.selected}
          data-slot-marker={s.id}
          onClick={() => markers.onPick(s.id)}
        >
          <span className="room__marker-dot" aria-hidden="true">
            ＋
          </span>
        </button>
      ))}
    </div>
  )
}
