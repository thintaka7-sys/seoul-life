import { describe, expect, it } from 'vitest'
import type { Character, Conversation, GameEvent, Location } from '../../data/types'
import { figureOf, hasPortrait, personAtLocation } from './figure'

const name = { korean: '이름', pronunciation: 'イルム', reviewed: true }
const characters: Character[] = [
  { id: 'clerk', roleJa: '店員', name },
  { id: 'friend', roleJa: '友人', name },
  { id: 'passerby', roleJa: '通行人' },
  { id: 'announcement', roleJa: '館内放送', voiceOnly: true },
]
const findCharacter = (id: string) => characters.find((c) => c.id === id)
const conversation = (id: string, character: string) => ({ id, character }) as Conversation
const conversations = [conversation('talk_friend', 'friend'), conversation('talk_passerby', 'passerby'), conversation('talk_clerk', 'clerk')]
const findConversation = (id: string) => conversations.find((c) => c.id === id)
const shop: Location = { id: 'shop', nameJa: '店', district: 'town', staff: 'clerk' }
const park: Location = { id: 'park', nameJa: '公園', district: 'town' }
const event = (location: string, steps: GameEvent['steps']) => ({ id: 'e', chapter: 1, location, requires: [], objectiveJa: '目標', actionJa: '行く', steps }) as GameEvent
const at = (location: Location, next: GameEvent | undefined) => personAtLocation(location, next, findConversation, findCharacter)

describe('キャラクターの出し方', () => {
  it('名前のある人物は立ち絵、名前のない人物は人影、声だけのものは何も出さない', () => {
    expect(figureOf(findCharacter('clerk'))).toBe('portrait')
    expect(figureOf(findCharacter('passerby'))).toBe('silhouette')
    expect(figureOf(findCharacter('announcement'))).toBe('none')
    expect(hasPortrait(findCharacter('passerby'))).toBe(false)
    expect(hasPortrait(undefined)).toBe(false)
  })
})

describe('施設の画面に立つ人', () => {
  it('次のイベントの最初の会話を施設の中で話すなら、その相手', () => {
    expect(at(shop, event('shop', [{ type: 'message', textJa: 'a' }, { type: 'conversation', id: 'talk_friend' }]))).toBe('friend')
    // 外に出てから戻って話すときも、施設の中
    expect(at(shop, event('shop', [{ type: 'background', id: 'street' }, { type: 'background', id: 'shop' }, { type: 'conversation', id: 'talk_friend' }]))).toBe('friend')
  })

  it('最初の会話を施設の外（background の段階で切り替えた所）で話すなら、働いている人。いなければだれも立たない', () => {
    const outside = (location: string) => event(location, [{ type: 'background', id: 'street' }, { type: 'conversation', id: 'talk_friend' }])
    expect(at(shop, outside('shop'))).toBe('clerk')
    expect(at(park, outside('park'))).toBeNull()
  })

  it('最初の会話の相手が名札だけの人物なら、働いている人', () => {
    expect(at(shop, event('shop', [{ type: 'conversation', id: 'talk_passerby' }]))).toBe('clerk')
    expect(at(park, event('park', [{ type: 'conversation', id: 'talk_passerby' }]))).toBeNull()
  })

  it('次のイベントがない・会話がないときは、働いている人', () => {
    expect(at(shop, undefined)).toBe('clerk')
    expect(at(shop, event('shop', [{ type: 'message', textJa: 'a' }]))).toBe('clerk')
    expect(at(park, undefined)).toBeNull()
  })
})
