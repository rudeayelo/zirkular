import type { AgentRequest, AnswerBlock, Block, ViewBlock } from '../../replica/types'

const ANSWER_TYPES: ReadonlySet<Block['type']> = new Set(['choice', 'multi', 'number', 'range', 'variants', 'free_text', 'approval', 'draft'])

export const isAnswerBlock = (b: Block): b is AnswerBlock => ANSWER_TYPES.has(b.type)

/** What the request shows: text, pictures and demos, in the order the agent gave them. */
export const viewBlocks = (r: AgentRequest): ViewBlock[] => r.blocks.filter((b): b is ViewBlock => !isAnswerBlock(b))

/** What the human answers, in order. */
export const answerBlocks = (r: AgentRequest): AnswerBlock[] => r.blocks.filter(isAnswerBlock)

export type Decision = Extract<AnswerBlock, { type: 'approval' | 'draft' }>

/** The approval or draft, which is then the only answer block: Approve and Reject send it. */
export const approvalOf = (r: AgentRequest): Decision | undefined =>
  answerBlocks(r).find((b): b is Decision => b.type === 'approval' || b.type === 'draft')

/** A request whose only answer is one single choice sends on the pick. */
export const sendsOnPick = (r: AgentRequest) => {
  const a = answerBlocks(r)
  return a.length === 1 && a[0]!.type === 'choice'
}

export type Keyed = Extract<AnswerBlock, { options: unknown }>

const takesKeys = (b: AnswerBlock): b is Keyed => b.type === 'choice' || b.type === 'multi' || b.type === 'variants'

/** Every block that takes 1–9, in the order the agent gave them. */
export const keyedBlocks = (r: AgentRequest): Keyed[] => answerBlocks(r).filter(takesKeys)

/** The first with options: what a request is about, for the lists and the kind. */
export const keyedBlock = (r: AgentRequest): Keyed | undefined => keyedBlocks(r)[0]

/**
 * The block the keys 1–9 write into: the one being looked at — the last block touched (a pick, the
 * focus, the mouse over it) — else the first still missing a value, else the first with options.
 * So a key never lands in a question other than the one in front of you.
 */
export const keyTarget = (r: AgentRequest, active: string | null, missing: readonly string[]): Keyed | undefined => {
  const ks = keyedBlocks(r)
  return ks.find((b) => b.id === active) ?? ks.find((b) => missing.includes(b.id)) ?? ks[0]
}

/** Recommended options first, the rest as asked. */
export const ordered = <T extends { recommended?: boolean }>(options: T[]) => [...options.filter((o) => o.recommended), ...options.filter((o) => !o.recommended)]
