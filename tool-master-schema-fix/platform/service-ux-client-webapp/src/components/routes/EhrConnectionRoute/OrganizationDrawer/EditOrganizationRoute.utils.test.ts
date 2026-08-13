import { describe, expect, it } from 'vitest'
import {
  getAutoLatchKey,
  getEffectiveEditingSections,
  getSectionsToAutoLatch,
  type SectionState
} from './EditOrganizationRoute.utils'
import type { EditableSection } from './OrganizationSummary.types'

const NO_SECTIONS: SectionState = {
  details: false,
  database: false,
  apiConnection: false,
  fileShare: false
}

function sectionState(sections: readonly EditableSection[] = []): SectionState {
  return {
    details: sections.includes('details'),
    database: sections.includes('database'),
    apiConnection: sections.includes('apiConnection'),
    fileShare: sections.includes('fileShare')
  }
}

describe('EditOrganizationRoute utilities', () => {
  it('expands the section with an error without expanding unrelated sections', () => {
    expect(
      getEffectiveEditingSections(
        [],
        sectionState(['fileShare']),
        NO_SECTIONS,
        'org-1',
        new Set()
      )
    ).toEqual(['fileShare'])
  })

  it('returns a canceled persisted-only error section to read-only mode', () => {
    const latchedSectionKeys = new Set([getAutoLatchKey('org-1', 'fileShare')])

    expect(
      getEffectiveEditingSections(
        [],
        sectionState(['fileShare']),
        NO_SECTIONS,
        'org-1',
        latchedSectionKeys
      )
    ).toEqual([])
  })

  it('keeps live validation errors editable after a persisted error was canceled', () => {
    const latchedSectionKeys = new Set([getAutoLatchKey('org-1', 'fileShare')])

    expect(
      getEffectiveEditingSections(
        [],
        sectionState(['fileShare']),
        sectionState(['fileShare']),
        'org-1',
        latchedSectionKeys
      )
    ).toEqual(['fileShare'])
  })

  it('does not relatch persisted section errors after the user has canceled once', () => {
    const latchedSectionKeys = new Set([getAutoLatchKey('org-1', 'fileShare')])

    expect(
      getSectionsToAutoLatch(
        'org-1',
        NO_SECTIONS,
        sectionState(['fileShare']),
        NO_SECTIONS,
        latchedSectionKeys
      )
    ).toEqual([])
  })

  it('relatches live validation errors even when a persisted error was already canceled', () => {
    const latchedSectionKeys = new Set([getAutoLatchKey('org-1', 'fileShare')])

    expect(
      getSectionsToAutoLatch(
        'org-1',
        NO_SECTIONS,
        sectionState(['fileShare']),
        sectionState(['fileShare']),
        latchedSectionKeys
      )
    ).toEqual(['fileShare'])
  })
})
