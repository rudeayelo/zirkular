import { describe, expect, it } from 'vitest'
import { EMPTY_REPLICA, type Member, type Replica } from '../replica/types'
import { mentionItems } from './issueMenus'

const member = (id: string, name: string, short: string): Member => ({
  id,
  kind: 'human',
  name,
  short,
  avatar: 'X',
  email: null,
  role: 'Member',
  created_at: 0,
  revoked_at: null,
})
const replica = (members: Member[]): Replica => ({ ...EMPTY_REPLICA, members: Object.fromEntries(members.map((m) => [m.id, m])) })

describe('mentionItems', () => {
  it('shows the short name of each person', () => {
    const labels = mentionItems(replica([member('a', 'Ane Goikoetxea', 'Ane'), member('u', 'Unai Esteibar', 'Unai')])).map((i) => i.label)
    expect(labels.sort()).toEqual(['Ane', 'Unai'])
  })

  it('shows full names when two people share a short name', () => {
    const labels = mentionItems(replica([member('a', 'Unai Esteibar', 'Unai'), member('b', 'Unai Garcia', 'Unai'), member('c', 'Ane Goikoetxea', 'Ane')])).map((i) => i.label)
    expect(labels.sort()).toEqual(['Ane', 'Unai Esteibar', 'Unai Garcia'])
  })
})
