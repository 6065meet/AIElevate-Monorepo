import { describe, expect, it } from 'vitest'
import {
  parseOrganizationIdsParam,
  serializeOrganizationIdsParam,
  urlWithAllOrganizations
} from './organizationIdsSearchParam'

describe('parseOrganizationIdsParam', () => {
  it('treats null/undefined as absent', () => {
    expect(parseOrganizationIdsParam(null)).toEqual({ kind: 'absent' })
    expect(parseOrganizationIdsParam(undefined)).toEqual({ kind: 'absent' })
  })

  it('treats an empty string as "all"', () => {
    expect(parseOrganizationIdsParam('')).toEqual({ kind: 'all' })
  })

  it('parses a comma-separated list', () => {
    expect(parseOrganizationIdsParam('a,b,c')).toEqual({
      kind: 'list',
      ids: ['a', 'b', 'c']
    })
  })

  it('trims whitespace and drops empty segments', () => {
    expect(parseOrganizationIdsParam(' a , ,b ,')).toEqual({
      kind: 'list',
      ids: ['a', 'b']
    })
  })

  it('treats a value that reduces to no ids as "all"', () => {
    expect(parseOrganizationIdsParam(' , , ')).toEqual({ kind: 'all' })
  })
})

describe('serializeOrganizationIdsParam', () => {
  it('joins a non-empty list', () => {
    expect(serializeOrganizationIdsParam(['a', 'b'], false)).toBe('a,b')
  })

  it('prefers the list even when isExplicitAll is true', () => {
    expect(serializeOrganizationIdsParam(['a'], true)).toBe('a')
  })

  it('emits an empty string for an explicit "all" selection', () => {
    expect(serializeOrganizationIdsParam(null, true)).toBe('')
    expect(serializeOrganizationIdsParam([], true)).toBe('')
  })

  it('omits the param (undefined) for the default/preferences case', () => {
    expect(serializeOrganizationIdsParam(null, false)).toBeUndefined()
    expect(serializeOrganizationIdsParam([], false)).toBeUndefined()
  })
})

describe('urlWithAllOrganizations', () => {
  it('forces organizationIds= (all) onto a URL with no param', () => {
    expect(
      urlWithAllOrganizations(
        'https://app.test/print/claim-flow/c1/recommendation'
      )
    ).toBe(
      'https://app.test/print/claim-flow/c1/recommendation?organizationIds='
    )
  })

  it('overrides an inherited organizationIds value, preserving other params', () => {
    const result = new URL(
      urlWithAllOrganizations(
        'https://app.test/claim-flow/1/c1/recommendation?organizationIds=org-a&print=true'
      )
    )

    expect(result.searchParams.get('organizationIds')).toBe('')
    expect(result.searchParams.get('print')).toBe('true')
  })
})
