import { describe, expect, it } from 'vitest'
import { ICONS } from './icon-paths'
import { DEFAULT_PROJECT_ICON, findProjectIcons, PROJECT_ICONS } from './projectIcons'

describe('project icons', () => {
  it('draws every icon of the set, and the default is one of them', () => {
    for (const name of PROJECT_ICONS) expect(ICONS[name], name).toBeTruthy()
    expect(PROJECT_ICONS).toContain(DEFAULT_PROJECT_ICON)
  })

  it('finds an icon by its name, by an alias, and by several words together', () => {
    expect(findProjectIcons('home')).toContain('house')
    expect(findProjectIcons('rock')).toEqual(['rocket'])
    expect(findProjectIcons('travel plane')).toEqual(['plane'])
    expect(findProjectIcons('flask')).toEqual(['flask-conical'])
  })

  it('lists the whole set for an empty search and nothing for a miss', () => {
    expect(findProjectIcons('  ')).toEqual([...PROJECT_ICONS])
    expect(findProjectIcons('zzzz')).toEqual([])
  })
})
