// 送り先（20文の1文・台本の1往復）ごとに、AI への指示と、それまでのやり取りを組み立てる。

import type { Scene, TestCases } from './cases.ts'
import type { ChatTurn } from './gemini.ts'
import { buildSystemPrompt, type PromptMaterials } from './prompt.ts'
import type { ItemRef, RunRecord } from './records.ts'

export interface PreparedItem {
  scene: Scene
  system: string
  turns: ChatTurn[]
  /** 台本のときは goal_reached を頼む */
  withGoal: boolean
}

/**
 * 台本の i 番目の往復は、それより前の往復（学ぶ人の文と AI の返事の本文）を履歴として送る。
 * AI の返事が台本とずれても、台本の次の文をそのまま送る（区切り0 の依頼）。
 * 前の往復がまだ終わっていなければ null。
 */
export function prepareItem(tc: TestCases, item: ItemRef, materials: PromptMaterials, done: ReadonlyMap<string, RunRecord>): PreparedItem | null {
  if (item.type === 'case') {
    const c = tc.cases.find((x) => x.id === item.caseId)
    if (c === undefined) return null
    return { scene: c.scene, system: buildSystemPrompt({ scene: c.scene, materials }), turns: [{ role: 'user', text: c.input }], withGoal: false }
  }
  const s = tc.scenarios.find((x) => x.id === item.caseId)
  const index = item.turn ?? 0
  if (s === undefined || index >= s.turns.length) return null
  const turns: ChatTurn[] = []
  for (let j = 0; j < index; j++) {
    const prev = done.get(`${s.id}#${j}`)
    const input = s.turns[j]?.input
    if (prev?.raw === undefined || input === undefined) return null
    turns.push({ role: 'user', text: input }, { role: 'model', text: prev.raw })
  }
  const input = s.turns[index]?.input
  if (input === undefined) return null
  turns.push({ role: 'user', text: input })
  return {
    scene: s.scene,
    system: buildSystemPrompt({ scene: s.scene, materials, goalJa: s.goalJa, aiFirstLine: s.aiFirstLine }),
    turns,
    withGoal: true,
  }
}
