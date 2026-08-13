import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'

const baseConfig: BuildListParamsQueryConfig = {
  startRow: 0,
  pageSize: 50,
  selectedFilters: {},
  fieldMapping: {
    columnIdToField: {},
    fieldToColumnId: {}
  }
}

describe('buildListParamsQuery (app wrapper)', () => {
  afterEach(() => {
    window.localStorage.removeItem('DEBUG')
    vi.resetModules()
  })

  async function importBuildListParamsQuery() {
    return import('./buildListParamsQuery')
  }

  it('injects debug=true when the DEBUG toggle is enabled', async () => {
    window.localStorage.setItem('DEBUG', 'true')
    const { buildListParamsQuery } = await importBuildListParamsQuery()

    expect(buildListParamsQuery(baseConfig).get('debug')).toBe('true')
  })

  it('does not send debug when the DEBUG toggle is disabled', async () => {
    const { buildListParamsQuery } = await importBuildListParamsQuery()

    expect(buildListParamsQuery(baseConfig).get('debug')).toBeNull()
  })

  it('lets an explicit debug on the config override the toggle', async () => {
    window.localStorage.setItem('DEBUG', 'true')
    const { buildListParamsQuery } = await importBuildListParamsQuery()

    expect(
      buildListParamsQuery({ ...baseConfig, debug: false }).get('debug')
    ).toBeNull()
  })
})
