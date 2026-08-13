import { describe, expect, it } from 'vitest'
import { testsFixtures } from '@/library-common-resources/testing/fixtures'
import { ClaimSummaryEntity } from '../ClaimSummaryEntity'

describe('ClaimSummaryEntity', () => {
  const mockClaimSummaryData = testsFixtures.claim.dataset.summary[0]
  const claimSummaryEntity = new ClaimSummaryEntity(mockClaimSummaryData)

  describe('id getter', () => {
    it('should return the claim ID', () => {
      expect(claimSummaryEntity.id).toBe(mockClaimSummaryData.id)
    })
  })

  describe('patientName getter', () => {
    it('should return the patient name', () => {
      expect(claimSummaryEntity.patientName).toBe(
        mockClaimSummaryData.patient.firstname +
          ' ' +
          mockClaimSummaryData.patient.lastname
      )
    })
  })

  describe('patientId getter', () => {
    it('should return the patient ID', () => {
      expect(claimSummaryEntity.patientId).toBe(mockClaimSummaryData.patient.id)
    })
  })

  describe('payer getter', () => {
    it('should return the payer name', () => {
      expect(claimSummaryEntity.payer).toBe(mockClaimSummaryData.payer.name)
    })

    it('should handle payer with only name', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        payer: { id: '123', name: 'Basic Insurance' }
      })
      expect(entity.payer).toBe('Basic Insurance')
    })
  })

  describe('potentialAmount getter', () => {
    it('should return the potential amount', () => {
      expect(claimSummaryEntity.potentialAmount).toBe(
        mockClaimSummaryData.potentialAmount
      )
    })

    it('should return undefined when potentialAmount is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        potentialAmount: undefined
      })
      expect(entity.potentialAmount).toBe(undefined)
    })
  })

  describe('lastUpdated getter', () => {
    it('should return lastUpdated date as a Date object', () => {
      const source_modified_at = '2024-01-15T10:30:00.000Z'
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        source_modified_at
      })
      expect(entity.lastUpdated).toBeInstanceOf(Date)
      expect(entity.lastUpdated?.toISOString()).toBe(source_modified_at)
    })
  })

  describe('claimStatus getter', () => {
    it('should return the claim status', () => {
      expect(claimSummaryEntity.claimStatus).toBe(mockClaimSummaryData.status)
    })
  })

  describe('allowedAmount getter', () => {
    it('should return the allowed amount', () => {
      expect(claimSummaryEntity.totals.allowed_amount).toBe(
        mockClaimSummaryData.allowedAmount
      )
    })

    it('should return undefined when allowedAmount is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        allowedAmount: undefined
      })
      expect(entity.totals.allowed_amount).toBe(undefined)
    })
  })

  describe('billedAmount getter', () => {
    it('should return the billed amount', () => {
      expect(claimSummaryEntity.totals.billed_amount).toBe(
        mockClaimSummaryData.billedAmount
      )
    })

    it('should return undefined when billedAmount is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        billedAmount: undefined
      })
      expect(entity.totals.billed_amount).toBe(undefined)
    })
  })

  describe('paidAmount getter', () => {
    it('should return the paid amount', () => {
      expect(claimSummaryEntity.totals.paid_amount).toBe(
        mockClaimSummaryData.paidAmount
      )
    })

    it('should return undefined when paidAmount is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        paidAmount: undefined
      })
      expect(entity.totals.paid_amount).toBe(undefined)
    })
  })

  describe('deniedAmount getter', () => {
    it('should return the denied amount', () => {
      expect(claimSummaryEntity.totals.denied_amount).toBe(
        mockClaimSummaryData.deniedAmount
      )
    })

    it('should return undefined when deniedAmount is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        deniedAmount: undefined
      })
      expect(entity.totals.denied_amount).toBe(undefined)
    })
  })

  describe('actions getter', () => {
    it('should return undefined as it is for column declaration', () => {
      expect(claimSummaryEntity.actions).toBe(undefined)
    })
  })

  describe('has837 getter', () => {
    it('should return the has837 value', () => {
      expect(claimSummaryEntity.has837).toBe(mockClaimSummaryData.has837)
    })
  })

  describe('createEntity static method', () => {
    it('should create a new ClaimSummaryEntity instance', () => {
      const entity = ClaimSummaryEntity.createEntity(mockClaimSummaryData)
      expect(entity).toBeInstanceOf(ClaimSummaryEntity)
      expect(entity.id).toBe(mockClaimSummaryData.id)
    })
  })
})
