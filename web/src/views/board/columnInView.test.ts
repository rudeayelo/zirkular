// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { columnInView, statusInView } from './columnInView'

const heads = [
  { left: 14, status: 'backlog' as const },
  { left: 352, status: 'todo' as const },
  { left: 690, status: 'in_progress' as const },
  { left: 1028 }, // Done and Canceled take no new issue
]

describe('columnInView', () => {
  it('is the first column at the start of the board', () => {
    expect(columnInView(heads, 0)).toBe('backlog')
  })

  it('is the column scrolled to', () => {
    expect(columnInView(heads, 338)).toBe('todo')
  })

  it('is the nearest one between two columns', () => {
    expect(columnInView(heads, 500)).toBe('todo')
    expect(columnInView(heads, 520)).toBe('in_progress')
  })

  it('is none on a column that takes no new issue', () => {
    expect(columnInView(heads, 1014)).toBeUndefined()
  })
})

describe('statusInView', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('reads the column of the board on a phone', () => {
    vi.stubGlobal('innerWidth', 390)
    document.body.innerHTML = '<div id="board"><div class="kh" data-status="waiting"></div></div>'
    expect(statusInView()).toBe('waiting')
  })

  it('is none on a desktop', () => {
    vi.stubGlobal('innerWidth', 1280)
    document.body.innerHTML = '<div id="board"><div class="kh" data-status="waiting"></div></div>'
    expect(statusInView()).toBeUndefined()
  })

  it('is none on a page without a board', () => {
    vi.stubGlobal('innerWidth', 390)
    expect(statusInView()).toBeUndefined()
  })
})
