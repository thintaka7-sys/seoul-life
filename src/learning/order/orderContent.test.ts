// 本物の教材の注文（カフェ・コンビニ・市場・服屋）で、注文の判定の分かれ方を確かめる（BUG-011）
import { describe, expect, it } from 'vitest'
import { content, findVocab } from '../../data'
import type { Order } from '../../data/types'
import { judgeOrder, nounChecker, type OrderContext } from './order'

const isNoun = nounChecker(content.vocabulary)

function contextOf(order: Order): OrderContext {
  const menu = content.menus.find((m) => m.id === order.menu)
  if (menu === undefined) throw new Error(`メニューがありません: ${order.menu}`)
  return { order, menu, vocab: findVocab, isNoun }
}

const kindOf = (input: string, ctx: OrderContext) => judgeOrder(input, ctx).kind
const orderById = (id: string) => {
  const o = content.orders.find((x) => x.id === id)
  if (o === undefined) throw new Error(id)
  return o
}

describe('本物の教材の注文の判定（BUG-011）', () => {
  it('4つの注文がある（カフェ・コンビニ・市場・服屋）', () => {
    expect(content.orders.map((o) => o.id).sort()).toEqual(['order_001', 'order_002', 'order_003', 'order_004'])
  })

  for (const order of content.orders) {
    const ctx = contextOf(order)
    describe(`${order.id}（${order.location}）`, () => {
      it('メニューのどの品物も、주세요・요／이요、数あり・なしで注文できる', () => {
        for (const item of ctx.menu.items) {
          const name = findVocab(item.vocab)?.korean ?? ''
          const count = order.counts.find((c) => c.counter === item.counter)
          const says = [`${name} 주세요`, `${name}요`, `${name}이요`]
          if (count !== undefined) says.push(`${name} ${count.korean} 주세요`, `${name} ${count.korean}이요`, `${name} ${count.korean}요`)
          for (const say of says) expect([say, judgeOrder(say, ctx)]).toMatchObject([say, { kind: 'ok', item: { key: item.key } }])
        }
      })

      it('ほかの店の品物（教材の名詞）は、주세요 でも 요 でも「メニューにない」', () => {
        const here = new Set(ctx.menu.items.map((i) => i.vocab))
        const others = content.menus.flatMap((m) => m.items).filter((i) => !here.has(i.vocab))
        expect(others.length).toBeGreaterThan(0)
        for (const item of others) {
          const name = findVocab(item.vocab)?.korean ?? ''
          for (const say of [`${name} 주세요`, `${name}요`]) expect([say, kindOf(say, ctx)]).toEqual([say, 'notOnMenu'])
        }
      })

      it('品物を頼んでいない言い方（모르겠어요 など）は「もう一度」', () => {
        for (const say of ['모르겠어요', '맛있어요', '감사해요', '안녕하세요', '네', '감사합니다', '한 개 주세요', '주세요', '요']) {
          expect([say, kindOf(say, ctx)]).toEqual([say, 'unclear'])
        }
      })
    })
  }

  it('服屋（order_004。第11章）：色（검은색・흰색）を品名の前に付けて買える。数は 하나・둘 でも 한 개・두 개 でもよい', () => {
    const ctx = contextOf(orderById('order_004'))
    const ok = (say: string, key: string, number: number | null) =>
      expect([say, judgeOrder(say, ctx)]).toMatchObject([say, { kind: 'ok', item: { key }, counterMismatch: false, ...(number === null ? { count: null } : { count: { number } }) }])
    ok('검은색 롱패딩 하나 주세요', 'long_padding', 1)
    ok('검은색 롱패딩 하나 주세요.', 'long_padding', 1)
    ok('흰색 목도리 두 개 주세요', 'muffler', 2)
    ok('검은색 장갑 둘이요', 'gloves', 2)
    ok('흰색 모자 한 개요', 'beanie', 1)
    ok('롱패딩 주세요', 'long_padding', null)
    // 教材の modifiers にない色は、品物が分からないので注文にならない
    expect(kindOf('빨간색 목도리 주세요', ctx)).not.toBe('ok')
  })

    it('市場（order_003）：依頼の分かれ方', () => {
    const ctx = contextOf(orderById('order_003'))
    const table = Object.fromEntries(
      ['커피 주세요', '커피요', '떡볶이요', '떡볶이 주세요', '모르겠어요', '맛있어요', '감사해요', '안녕하세요', '네'].map((s) => [s, kindOf(s, ctx)]),
    )
    expect(table).toEqual({
      '커피 주세요': 'notOnMenu',
      '커피요': 'notOnMenu',
      '떡볶이요': 'ok',
      '떡볶이 주세요': 'ok',
      '모르겠어요': 'unclear',
      '맛있어요': 'unclear',
      '감사해요': 'unclear',
      '안녕하세요': 'unclear',
      '네': 'unclear',
    })
  })
})
