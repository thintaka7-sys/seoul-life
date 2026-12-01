import type { Order } from '../../data/types'

/** 注文の画面の言葉。kind: "shop"（店で品物を買う場面。コンビニなど）では「注文」の代わりに「買う」を使う */
export interface OrderWords {
  /** 画面の題・答える欄の名前 */
  title: string
  /** 施設の画面から開くボタン */
  open: string
  /** 言えたとき */
  done: string
  /** 言えたときに、言った文を見せる見出し */
  given: string
  /** 答えの例で進めるボタン */
  useExample: string
}

const ORDER: OrderWords = {
  title: '注文する',
  open: '注文する（メニューを見る）',
  done: '注文できました！',
  given: 'あなたの注文',
  useExample: 'この言い方で注文する',
}

const SHOP: OrderWords = {
  title: '買う',
  open: '買う（品物を見る）',
  done: '買えました！',
  given: 'あなたの言い方',
  useExample: 'この言い方で買う',
}

export function orderWords(order: Pick<Order, 'kind'> | undefined): OrderWords {
  return order?.kind === 'shop' ? SHOP : ORDER
}
