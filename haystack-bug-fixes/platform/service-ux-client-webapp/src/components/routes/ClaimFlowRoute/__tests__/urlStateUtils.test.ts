import { parseDate } from '@internationalized/date'
import { describe, expect, it } from 'vitest'

import type { ClaimFlowUrlState } from '../schemas'

import {
  cleanUrlParams,
  dateRangeToUrlParams,
  getVisibleFiltersFromUrlState,
  sortModelToUrlParams,
  urlParamsToDateRange,
  urlParamsToSortModel
} from '../urlStateUtils'

describe('urlStateUtils', () => {
  describe('dateRangeToUrlParams', () => {
    it('should convert date range to URL parameters', () => {
      const range = {
        start: parseDate('2023-01-01'),
        end: parseDate('2023-01-31')
      }

      const result = dateRangeToUrlParams(range)

      expect(result).toEqual({
        lastUpdatedFrom: '2023-01-01',
        lastUpdatedTo: '2023-01-31'
      })
    })

    it('should return empty object for null range', () => {
      const result = dateRangeToUrlParams(null)
      expect(result).toEqual({})
    })
  })

  describe('urlParamsToDateRange', () => {
    it('should convert URL parameters to date range', () => {
      const result = urlParamsToDateRange('2023-01-01', '2023-01-31')

      expect(result).toEqual({
        start: parseDate('2023-01-01'),
        end: parseDate('2023-01-31')
      })
    })

    it('should return null for missing parameters', () => {
      expect(urlParamsToDateRange(undefined, undefined)).toBeNull()
      expect(urlParamsToDateRange('2023-01-01', undefined)).toBeNull()
      expect(urlParamsToDateRange(undefined, '2023-01-31')).toBeNull()
    })

    it('should return null for invalid dates', () => {
      const result = urlParamsToDateRange('invalid', 'invalid')
      expect(result).toBeNull()
    })
  })

  describe('getVisibleFiltersFromUrlState', () => {
    it('should make filters visible when they have values in URL', () => {
      const urlState: ClaimFlowUrlState = {
        patientNames: ['John Doe'],
        claimIds: ['123', '456'],
        payers: ['Insurance Co'],
        lastUpdatedFrom: '2023-01-01',
        lastUpdatedTo: '2023-01-31',
        potentialRevenueRange: 'high'
      }

      const result = getVisibleFiltersFromUrlState(urlState)

      expect(result).toEqual({
        patientName: true,
        id: true,
        payer: true,
        lastUpdated: true,
        potentialRevenue: true
      })
    })

    it('should return empty object when no filters have values', () => {
      const urlState: ClaimFlowUrlState = {
        page: 1
      }

      const result = getVisibleFiltersFromUrlState(urlState)

      expect(result).toEqual({})
    })

    it('should not make filters visible for empty arrays', () => {
      const urlState: ClaimFlowUrlState = {
        patientNames: [],
        claimIds: [],
        payers: []
      }

      const result = getVisibleFiltersFromUrlState(urlState)

      expect(result).toEqual({})
    })
  })

  describe('sortModelToUrlParams', () => {
    it('should convert sort model to URL parameters', () => {
      const sortModel = {
        field: 'patientName' as const,
        direction: 'asc' as const
      }

      const result = sortModelToUrlParams(sortModel)

      expect(result).toEqual({
        sort: 'patientName',
        sortOrder: 'asc'
      })
    })

    it('should return empty object for null sort model', () => {
      const result = sortModelToUrlParams(null)
      expect(result).toEqual({})
    })
  })

  describe('urlParamsToSortModel', () => {
    it('should convert URL parameters to sort model', () => {
      const result = urlParamsToSortModel('patientName', 'desc')

      expect(result).toEqual({
        field: 'patientName',
        direction: 'desc'
      })
    })

    it('should return null for missing parameters', () => {
      expect(urlParamsToSortModel(undefined, undefined)).toBeNull()
      expect(urlParamsToSortModel('patientName', undefined)).toBeNull()
      expect(urlParamsToSortModel(undefined, 'asc')).toBeNull()
    })
  })

  describe('cleanUrlParams', () => {
    it('should remove undefined and empty values', () => {
      const params: Partial<ClaimFlowUrlState> = {
        page: 1,
        sort: 'patientName',
        patientNames: [],
        claimIds: ['claim1', 'claim2'],
        payers: undefined
      }

      const result = cleanUrlParams(params)

      expect(result).toEqual({
        page: 1,
        sort: 'patientName',
        claimIds: ['claim1', 'claim2']
      })
    })

    it('should keep non-empty arrays', () => {
      const params: Partial<ClaimFlowUrlState> = {
        patientNames: [],
        claimIds: ['claim1', 'claim2']
      }

      const result = cleanUrlParams(params)

      expect(result).toEqual({
        claimIds: ['claim1', 'claim2']
      })
    })

    it('should preserve print parameter when true', () => {
      const params: Partial<ClaimFlowUrlState> = {
        page: 1,
        pageSize: 50,
        print: true
      }

      const result = cleanUrlParams(params)

      expect(result).toEqual({
        page: 1,
        pageSize: 50,
        print: true
      })
    })

    it('should remove print parameter when undefined', () => {
      const params: Partial<ClaimFlowUrlState> = {
        page: 1,
        pageSize: 50,
        print: undefined
      }

      const result = cleanUrlParams(params)

      expect(result).toEqual({
        page: 1,
        pageSize: 50
      })
    })
  })
})
