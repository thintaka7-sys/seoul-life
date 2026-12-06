import type { Character, Conversation, GameEvent, Location } from '../../data/types'

/**
 * キャラクターの出し方（GAME_SPEC 2-3）
 * - portrait：名前のある人物。立ち絵を出す（絵がまだ届いていなければ、テーマカラーの仮の絵）
 * - silhouette：名札だけの人物（名前のない人物。通行人・タクシーの運転手など）。落ち着いた色の人影を出す
 * - none：声だけで出るもの（館内放送など）。人影も出さず、名札だけ
 */
export type Figure = 'portrait' | 'silhouette' | 'none'

export function figureOf(character: Character | undefined): Figure {
  if (character === undefined) return 'silhouette'
  if (character.voiceOnly === true) return 'none'
  return character.name === undefined ? 'silhouette' : 'portrait'
}

/** 名前と立ち絵のある人物か（施設の画面・紹介カードに出してよい人物） */
export function hasPortrait(character: Character | undefined): boolean {
  return figureOf(character) === 'portrait'
}

/**
 * 施設の画面に立つ人。
 * 1. 次のイベントがこの施設にあり、その最初の会話が施設の中で話すもの（会話のときに、background の段階で施設の外に切り替えていない）なら、その相手。
 *    ただし名札だけの人物なら、2 にする
 * 2. そこで働いている人（施設の staff）
 * 3. どちらもいなければ null
 */
export function personAtLocation(
  location: Location | undefined,
  next: GameEvent | undefined,
  findConversation: (id: string) => Conversation | undefined,
  findCharacter: (id: string) => Character | undefined,
): string | null {
  const partner = firstPartnerInside(next, findConversation)
  if (partner !== null && hasPortrait(findCharacter(partner))) return partner
  const staff = location?.staff
  return staff !== undefined && hasPortrait(findCharacter(staff)) ? staff : null
}

/**
 * イベントの最初の会話の相手。最初の会話のときに、background の段階で施設の外（玄関・通りなど）に切り替えている
 * （施設の外で話す）とき・会話がないときは null
 */
function firstPartnerInside(event: GameEvent | undefined, findConversation: (id: string) => Conversation | undefined): string | null {
  if (event === undefined) return null
  let background = event.location
  for (const step of event.steps) {
    if (step.type === 'background') background = step.id
    if (step.type === 'conversation') return background === event.location ? (findConversation(step.id)?.character ?? null) : null
  }
  return null
}
