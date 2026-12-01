import { describe, expect, it } from 'vitest'
import { orderWords } from './orderWords'

describe('orderWords', () => {
  it('ふつうの注文は「注文」、kind: "shop" は「買う」の言葉にする', () => {
    expect(orderWords({}).done).toBe('注文できました！')
    expect(orderWords(undefined).open).toBe('注文する（メニューを見る）')
    expect(orderWords({ kind: 'shop' }).done).toBe('買えました！')
    expect(orderWords({ kind: 'shop' }).open).toBe('買う（品物を見る）')
  })
})
