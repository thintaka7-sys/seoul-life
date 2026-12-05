import { describe, expect, it } from 'vitest'
import type { District, Location } from '../../data/types'
import { districtOf, initialDistrict, openDistricts } from './districts'

const town: District = { id: 'town', nameJa: '家の近く', map: 'town', exits: [] }
const downtown: District = { id: 'downtown', nameJa: '繁華街', map: 'downtown', exits: [{ nameJa: '地下鉄の駅（家の近くへ）', to: 'town', mapArea: { x: 0, y: 0, w: 10, h: 10 } }] }
const districts = [town, downtown]
const locations: Location[] = [
  { id: 'home', nameJa: '自宅', district: 'town' },
  { id: 'station', nameJa: '駅', district: 'town' },
  { id: 'market', nameJa: '市場', district: 'downtown' },
]

describe('地区の切り替え（GAME_SPEC 6-1）', () => {
  it('地区は、そこにある施設が1つでも開いたら出る（並びはデータの順）', () => {
    expect(openDistricts(districts, locations, new Set(['home', 'station'])).map((d) => d.id)).toEqual(['town'])
    expect(openDistricts(districts, locations, new Set(['market', 'home'])).map((d) => d.id)).toEqual(['town', 'downtown'])
    expect(openDistricts(districts, locations, new Set())).toEqual([])
  })

  it('施設の地区', () => {
    expect(districtOf(locations, 'market')).toBe('downtown')
    expect(districtOf(locations, 'nowhere')).toBeUndefined()
    expect(districtOf(locations, null)).toBeUndefined()
  })

  it('マップを開いたら、次のイベントの場所がある地区を先に出す（event_025 の後は市場、event_028 は自宅）', () => {
    expect(initialDistrict(districts, locations, 'market', 'station')).toBe('downtown')
    expect(initialDistrict(districts, locations, 'home', 'market')).toBe('town')
  })

  it('目標がない・目標の地区がまだ出ていないときは、最後にいた施設の地区。それもなければ最初の地区', () => {
    expect(initialDistrict(districts, locations, undefined, 'market')).toBe('downtown')
    expect(initialDistrict([town], locations, 'market', 'station')).toBe('town')
    expect(initialDistrict(districts, locations, undefined, null)).toBe('town')
    expect(initialDistrict([], locations, 'home', 'home')).toBeUndefined()
  })
})
