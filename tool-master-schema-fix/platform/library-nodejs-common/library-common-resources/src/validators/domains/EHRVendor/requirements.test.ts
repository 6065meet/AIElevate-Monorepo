import { describe, expect, it } from 'vitest'
import {
  getMissingRequiredConnectionTypes,
  getRequiredApiAuthType,
  getRequiredConnectionTypes,
  vendorRequiresDatabase,
  vendorRequiresFileShare,
  vendorSupportsAiNoteWorkflows
} from './requirements'

describe('EHR vendor connection requirements', () => {
  describe('getRequiredConnectionTypes', () => {
    it('returns SQL + SMB for nextgen', () => {
      expect(getRequiredConnectionTypes('nextgen')).toEqual(['sql', 'smb'])
    })

    it('returns API for athena and paragon', () => {
      expect(getRequiredConnectionTypes('athena')).toEqual(['api'])
      expect(getRequiredConnectionTypes('paragon')).toEqual(['api'])
    })

    it('normalizes case and whitespace before lookup', () => {
      expect(getRequiredConnectionTypes('NextGen')).toEqual(['sql', 'smb'])
      expect(getRequiredConnectionTypes('  nextgen  ')).toEqual(['sql', 'smb'])
    })

    it('returns an empty list for vendors without a declared requirement', () => {
      expect(getRequiredConnectionTypes('epic')).toEqual([])
    })

    it('returns an empty list for missing vendor ids', () => {
      expect(getRequiredConnectionTypes(undefined)).toEqual([])
      expect(getRequiredConnectionTypes(null)).toEqual([])
      expect(getRequiredConnectionTypes('')).toEqual([])
    })
  })

  describe('getMissingRequiredConnectionTypes', () => {
    it('reports SMB missing when only SQL is present for nextgen', () => {
      expect(getMissingRequiredConnectionTypes('nextgen', ['sql'])).toEqual([
        'smb'
      ])
    })

    it('reports SQL missing when only SMB is present for nextgen', () => {
      expect(getMissingRequiredConnectionTypes('nextgen', ['smb'])).toEqual([
        'sql'
      ])
    })

    it('reports nothing missing when both required types are present', () => {
      expect(
        getMissingRequiredConnectionTypes('nextgen', ['sql', 'smb'])
      ).toEqual([])
    })

    it('reports every required type when none are present', () => {
      expect(getMissingRequiredConnectionTypes('nextgen', [])).toEqual([
        'sql',
        'smb'
      ])
    })

    it('reports nothing missing for unconstrained vendors', () => {
      expect(getMissingRequiredConnectionTypes('epic', [])).toEqual([])
      expect(getMissingRequiredConnectionTypes('epic', ['smb'])).toEqual([])
    })
  })

  describe('vendorRequiresDatabase', () => {
    it('is true for nextgen regardless of casing', () => {
      expect(vendorRequiresDatabase('nextgen')).toBe(true)
      expect(vendorRequiresDatabase('NextGen')).toBe(true)
    })

    it('is false for API-only vendors like athena and paragon', () => {
      expect(vendorRequiresDatabase('athena')).toBe(false)
      expect(vendorRequiresDatabase('paragon')).toBe(false)
    })

    it('is false for vendors that do not require SQL', () => {
      expect(vendorRequiresDatabase('epic')).toBe(false)
      expect(vendorRequiresDatabase(undefined)).toBe(false)
    })
  })

  describe('vendorRequiresFileShare', () => {
    it('is true for nextgen regardless of casing', () => {
      expect(vendorRequiresFileShare('nextgen')).toBe(true)
      expect(vendorRequiresFileShare('NextGen')).toBe(true)
    })

    it('is false for vendors that do not require SMB', () => {
      expect(vendorRequiresFileShare('epic')).toBe(false)
      expect(vendorRequiresFileShare(undefined)).toBe(false)
    })
  })

  describe('getRequiredApiAuthType', () => {
    it('requires OAuth2 client credentials for athena regardless of casing/whitespace', () => {
      expect(getRequiredApiAuthType('athena')).toBe('oauth2_client_credentials')
      expect(getRequiredApiAuthType('Athena')).toBe('oauth2_client_credentials')
      expect(getRequiredApiAuthType('  athena  ')).toBe(
        'oauth2_client_credentials'
      )
    })

    // Requiring an api connection does not imply OAuth2 - paragon requires one but its
    // integration's auth scheme is not confirmed, so it stays unconstrained.
    it('leaves api vendors without a declared auth type unconstrained', () => {
      expect(getRequiredApiAuthType('paragon')).toBeUndefined()
    })

    it('is undefined for vendors that do not use an api connection', () => {
      expect(getRequiredApiAuthType('nextgen')).toBeUndefined()
      expect(getRequiredApiAuthType('epic')).toBeUndefined()
    })

    it('is undefined for missing vendor ids', () => {
      expect(getRequiredApiAuthType(undefined)).toBeUndefined()
      expect(getRequiredApiAuthType(null)).toBeUndefined()
      expect(getRequiredApiAuthType('')).toBeUndefined()
    })
  })

  describe('vendorSupportsAiNoteWorkflows', () => {
    it('is false for athena regardless of casing/whitespace', () => {
      expect(vendorSupportsAiNoteWorkflows('athena')).toBe(false)
      expect(vendorSupportsAiNoteWorkflows('Athena')).toBe(false)
      expect(vendorSupportsAiNoteWorkflows('  athena  ')).toBe(false)
    })

    it('is false for paragon', () => {
      expect(vendorSupportsAiNoteWorkflows('paragon')).toBe(false)
    })

    it('is true for vendors without a declared AI note workflow gap', () => {
      expect(vendorSupportsAiNoteWorkflows('nextgen')).toBe(true)
      expect(vendorSupportsAiNoteWorkflows('epic')).toBe(true)
    })

    it('is true for missing vendor ids', () => {
      expect(vendorSupportsAiNoteWorkflows(undefined)).toBe(true)
      expect(vendorSupportsAiNoteWorkflows(null)).toBe(true)
      expect(vendorSupportsAiNoteWorkflows('')).toBe(true)
    })
  })
})
