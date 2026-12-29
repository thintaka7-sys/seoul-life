// 本物の教材の注文（カフェ・コンビニ・市場・服屋・大きなカフェ）で、注文の判定の分かれ方を確かめる（BUG-011）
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
  it('8つの注文がある（カフェ・コンビニ・市場・服屋・大きなカフェ・映画館の売店・第18章のコンビニの引っ越し祝いの買い物・第20章の市場の花見の買い物）', () => {
    expect(content.orders.map((o) => o.id).sort()).toEqual(['order_001', 'order_002', 'order_003', 'order_004', 'order_005', 'order_006', 'order_007', 'order_008'])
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

  it('映画館の売店（order_006。第17章）：数（한 개・두 잔・하나・둘）と終わり（주세요・요・이요・(으)로 할게요・할게요）は order_005 と同じ形', () => {
    const ctx = contextOf(orderById('order_006'))
    const ok = (say: string, key: string, number: number | null) =>
      expect([say, judgeOrder(say, ctx)]).toMatchObject([say, { kind: 'ok', item: { key }, counterMismatch: false, ...(number === null ? { count: null } : { count: { number } }) }])
    ok('팝콘 하나 주세요', 'popcorn', 1)
    ok('팝콘 한 개 주세요', 'popcorn', 1)
    ok('콜라 두 잔 주세요', 'cola', 2)
    ok('콜라 한 잔이요', 'cola', 1)
    ok('핫도그로 할게요', 'hot_dog', null)
    ok('오징어 두 개로 할게요', 'butter_squid', 2)
    ok('오징어 할게요', 'butter_squid', null)
    ok('팝콘이요', 'popcorn', null)
  })

  it('大きなカフェ（order_005。第12章）：〜(으)로 할게요・할게요 でも注文できる。주세요・요・이요 も今までどおり', () => {
    const ctx = contextOf(orderById('order_005'))
    const ok = (say: string, key: string, number: number | null) =>
      expect([say, judgeOrder(say, ctx)]).toMatchObject([say, { kind: 'ok', item: { key }, counterMismatch: false, ...(number === null ? { count: null } : { count: { number } }) }])
    // 届いた依頼の言い方
    ok('아메리카노로 할게요', 'americano', null)
    ok('핫초코로 할게요', 'hot_chocolate', null)
    ok('아이스 아메리카노 한 잔으로 할게요', 'americano', 1)
    ok('베이글 두 개로 할게요', 'bagel', 2)
    ok('딸기 스무디로 할게요', 'strawberry_smoothie', null)
    // 로 を付けない話し言葉（くっつけない 할게요。区切り2 の計画のあとに教材に足した）
    ok('아메리카노 할게요', 'americano', null)
    ok('아이스 아메리카노 한 잔 할게요', 'americano', 1)
    // 今までの言い方
    ok('아메리카노 주세요', 'americano', null)
    ok('아메리카노요', 'americano', null)
    ok('베이글이요', 'bagel', null)
    ok('따뜻한 카페라테 두 잔이요', 'cafe_latte', 2)
    ok('초코케이크 한 개 주세요', 'chocolate_cake', 1)
    // 로・으로 の選び間違いも、요・이요 と同じく通す（区切り2 の Q1 A。注文は通じたかを見る場面）
    ok('아메리카노으로 할게요', 'americano', null)
    // メニューにない品物・品物を言っていない言い方
    expect(kindOf('김밥으로 할게요', ctx)).toBe('notOnMenu')
    expect(kindOf('떡볶이로 할게요', ctx)).toBe('notOnMenu')
    for (const say of ['할게요', '한 잔으로 할게요', '한 잔 할게요', '모르겠어요']) expect([say, kindOf(say, ctx)]).toEqual([say, 'unclear'])
    // 「로 할게요」だけは、くっつけない 할게요 の前のハングル（로）を品名として読むので「メニューにない」（〇〇 주세요 と同じ決まり。BUG-011）
    expect(kindOf('로 할게요', ctx)).toBe('notOnMenu')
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
