import { describe, expect, it } from 'vitest'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { createColumnDefinitions } from './ClaimFlowServicesTabColumnDefinitions'

describe('createColumnDefinitions', () => {
  // Kept cast: the typed `t` is an overloaded function keyed to the generated
  // translation-key union; a key-echoing stub cannot satisfy those overloads
  // without an assertion, and the column definitions only need `t`'s output as
  // opaque header text.
  const t = ((key: string) => key) as UseTypedI18n['t']

  it('defaults to procedure columns pinned before an unpinned description and hides service id', () => {
    const columnDefs = createColumnDefinitions(t)
    const visibleFields = columnDefs
      .filter(
        (
          columnDef
        ): columnDef is (typeof columnDefs)[number] & { field: string } =>
          typeof columnDef.field === 'string' && columnDef.hide !== true
      )
      .map(columnDef => columnDef.field)

    const procedureTypeColumn = columnDefs.find(
      columnDef => columnDef.field === 'procedureType'
    )
    const procedureCodeColumn = columnDefs.find(
      columnDef => columnDef.field === 'procedureCode'
    )
    const descriptionColumn = columnDefs.find(
      columnDef => columnDef.field === 'description'
    )
    const idColumn = columnDefs.find(columnDef => columnDef.field === 'id')

    expect(visibleFields.slice(0, 3)).toEqual([
      'procedureCode',
      'procedureType',
      'description'
    ])

    expect(procedureTypeColumn?.pinned).toBe('left')
    expect(procedureCodeColumn?.pinned).toBe('left')
    expect(descriptionColumn?.pinned).toBeUndefined()
    expect(idColumn?.hide).toBe(true)
    expect(idColumn?.pinned).toBeUndefined()
    expect(procedureTypeColumn?.headerName).toBe(
      'routes.claimFlow.2.tabs.services.columns.procedureType'
    )
    expect(procedureCodeColumn?.headerName).toBe(
      'routes.claimFlow.2.tabs.services.columns.procedureCode'
    )
  })
})
