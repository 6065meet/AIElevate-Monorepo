import { describe, expect, it } from 'vitest'
import { testsFixtures } from '@/library-common-resources/testing/fixtures'
import { ClaimSummaryEntity } from '../ClaimSummaryEntity'

describe('ClaimSummaryEntity', () => {
  const mockClaimSummaryData = testsFixtures.claim.dataset.summary[0]
  const claimSummaryEntity = new ClaimSummaryEntity(mockClaimSummaryData)

  describe('uniqueId getter', () => {
    it('should return the unique ID', () => {
      expect(claimSummaryEntity.uniqueId).toBe(mockClaimSummaryData.uniqueId)
    })
  })

  describe('id getter', () => {
    it('should return the claim ID', () => {
      expect(claimSummaryEntity.id).toBe(mockClaimSummaryData.id)
    })
  })

  describe('encounterId getter', () => {
    it('should return the encounter ID', () => {
      expect(claimSummaryEntity.encounterId).toBe(
        mockClaimSummaryData.encounter.id
      )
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

  describe('lastUpdatedDisplay getter', () => {
    it('should return formatted lastUpdated date string', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        source_modified_at: '2024-01-15T10:30:00.000Z'
      })
      expect(typeof entity.lastUpdatedDisplay).toBe('string')
      expect(entity.lastUpdatedDisplay).toBeTruthy()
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

  describe('totals getter', () => {
    it('should return payment breakdown object', () => {
      const totals = claimSummaryEntity.totals
      expect(totals).toBeDefined()
      expect(totals.billed_amount).toBe(
        mockClaimSummaryData.service_totals?.billed_amount
      )
      expect(totals.allowed_amount).toBe(
        mockClaimSummaryData.service_totals?.allowed_amount
      )
      expect(totals.paid_amount).toBe(
        mockClaimSummaryData.service_totals?.paid_amount
      )
      expect(totals.denied_amount).toBe(
        mockClaimSummaryData.service_totals?.denied_amount
      )
      expect(totals.potential_amount).toBe(
        mockClaimSummaryData.service_totals?.potential_amount
      )
    })
  })

  describe('allowedAmount getter', () => {
    it('should return the allowed amount', () => {
      expect(claimSummaryEntity.allowedAmount).toBe(
        mockClaimSummaryData.service_totals?.allowed_amount
      )
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        service_totals: undefined
      })
      expect(entity.allowedAmount).toBe(undefined)
    })
  })

  describe('billedAmount getter', () => {
    it('should return the billed amount', () => {
      expect(claimSummaryEntity.billedAmount).toBe(
        mockClaimSummaryData.service_totals?.billed_amount
      )
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        service_totals: undefined
      })
      expect(entity.billedAmount).toBe(undefined)
    })
  })

  describe('paidAmount getter', () => {
    it('should return the paid amount', () => {
      expect(claimSummaryEntity.paidAmount).toBe(
        mockClaimSummaryData.service_totals?.paid_amount
      )
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        service_totals: undefined
      })
      expect(entity.paidAmount).toBe(undefined)
    })
  })

  describe('deniedAmount getter', () => {
    it('should return the denied amount', () => {
      expect(claimSummaryEntity.deniedAmount).toBe(
        mockClaimSummaryData.service_totals?.denied_amount
      )
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        service_totals: undefined
      })
      expect(entity.deniedAmount).toBe(undefined)
    })
  })

  describe('denialCodes getter', () => {
    it('should return denial codes array', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        denialCodes: ['CO-45', 'PR-1']
      })
      expect(entity.denialCodes).toEqual(['CO-45', 'PR-1'])
    })

    it('should return empty array when denialCodes is undefined', () => {
      const entity = new ClaimSummaryEntity({
        ...mockClaimSummaryData,
        denialCodes: undefined
      })
      expect(entity.denialCodes).toEqual([])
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

  describe('ediFile getter', () => {
    it('should return EDI file object with correct structure', () => {
      const ediFile = claimSummaryEntity.ediFile
      expect(ediFile).toBeDefined()
      expect(ediFile.claimId).toBe(claimSummaryEntity.uniqueId)
      expect(ediFile.type).toBe('EDI')
      expect(ediFile.filename).toBe(`Claim_${claimSummaryEntity.id}.edi`)
      expect(ediFile.url).toBe('')
      expect(ediFile.uploadedAt).toBe('N/A')
      expect(ediFile.x12_837).toBe(null)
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
