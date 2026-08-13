import { describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractEntity } from '@/src/entities/ContractEntity'

const makeContract = (
  overrides: Partial<ContractDomain.Contract> = {}
): ContractDomain.Contract => ({
  id: 'contract-1',
  contract_name: 'Test Contract',
  organization_ids: ['org-1'],
  effective_date_start: '2024-01-01',
  effective_date_end: '2024-12-31',
  payer_id: 'payer-1',
  status: 'draft',
  ...overrides
})

describe('ContractEntity', () => {
  describe('allow("activate")', () => {
    it('allows activation when status is draft and has organizations', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'draft', organization_ids: ['org-1'] })
      )
      expect(entity.allow('activate')).toBe(true)
    })

    it('allows activation when status is inactive and has organizations', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'inactive', organization_ids: ['org-1'] })
      )
      expect(entity.allow('activate')).toBe(true)
    })

    it('blocks activation when status is draft but has no organizations', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'draft', organization_ids: [] })
      )
      expect(entity.allow('activate')).toBe(false)
    })

    it('blocks activation when status is inactive but has no organizations', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'inactive', organization_ids: [] })
      )
      expect(entity.allow('activate')).toBe(false)
    })

    it('blocks activation when status is inactive and organization_ids is undefined', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'inactive', organization_ids: undefined })
      )
      expect(entity.allow('activate')).toBe(false)
    })

    it('blocks activation when status is active', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'active', organization_ids: ['org-1'] })
      )
      expect(entity.allow('activate')).toBe(false)
    })

    it('blocks activation when status is processing', () => {
      const entity = new ContractEntity(
        makeContract({ status: 'processing', organization_ids: ['org-1'] })
      )
      expect(entity.allow('activate')).toBe(false)
    })
  })

  describe('allow("deactivate")', () => {
    it('allows deactivation when status is active', () => {
      const entity = new ContractEntity(makeContract({ status: 'active' }))
      expect(entity.allow('deactivate')).toBe(true)
    })

    it('blocks deactivation when status is inactive', () => {
      const entity = new ContractEntity(makeContract({ status: 'inactive' }))
      expect(entity.allow('deactivate')).toBe(false)
    })

    it('blocks deactivation when status is draft', () => {
      const entity = new ContractEntity(makeContract({ status: 'draft' }))
      expect(entity.allow('deactivate')).toBe(false)
    })
  })

  describe('allow("delete")', () => {
    it('allows deletion when status is active', () => {
      const entity = new ContractEntity(makeContract({ status: 'active' }))
      expect(entity.allow('delete')).toBe(true)
    })

    it('allows deletion when status is draft', () => {
      const entity = new ContractEntity(makeContract({ status: 'draft' }))
      expect(entity.allow('delete')).toBe(true)
    })

    it('blocks deletion when status is processing', () => {
      const entity = new ContractEntity(makeContract({ status: 'processing' }))
      expect(entity.allow('delete')).toBe(false)
    })

    it('blocks deletion when status is uploading', () => {
      const entity = new ContractEntity(makeContract({ status: 'uploading' }))
      expect(entity.allow('delete')).toBe(false)
    })
  })

  describe('allow("edit")', () => {
    const editableStatuses: ContractDomain.ContractStatusEnum[] = [
      'draft',
      'active',
      'inactive',
      'expired'
    ]

    const nonEditableStatuses: ContractDomain.ContractStatusEnum[] = [
      'created',
      'uploading',
      'uploading-error',
      'processing',
      'processing-error'
    ]

    for (const status of editableStatuses) {
      it(`allows editing when status is ${status}`, () => {
        const entity = new ContractEntity(makeContract({ status }))
        expect(entity.allow('edit')).toBe(true)
      })
    }

    for (const status of nonEditableStatuses) {
      it(`blocks editing when status is ${status}`, () => {
        const entity = new ContractEntity(makeContract({ status }))
        expect(entity.allow('edit')).toBe(false)
      })
    }
  })
})
