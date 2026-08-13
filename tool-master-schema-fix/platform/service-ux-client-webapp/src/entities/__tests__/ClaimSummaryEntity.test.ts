import { describe, expect, it } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { createConfiguration } from '@/src/environment/config'
import { configureI18nForTest } from '@/src/libs/i18n/configureInitI18nForTest'
import { ClaimSummaryEntity } from '../ClaimSummaryEntity'
import { MISSING_FROM_SOURCE_VALUE } from '../utils'

describe('ClaimSummaryEntity', () => {
  const { t } = configureI18nForTest(createConfiguration()).i18nHelpers
  const mockClaimSummaryData = createFixture(
    ClaimDomain.validators.ClaimSummarySchema
  )
  const claimSummaryEntity = new ClaimSummaryEntity(mockClaimSummaryData, t)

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
    it('should return the patient ID when it is a valid UUID', () => {
      const validUuid = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          patient: { ...mockClaimSummaryData.patient, id: validUuid }
        },
        t
      )
      expect(entity.patientId).toBe(validUuid)
    })
    it('should return the patient ID when it is some unknown format string', () => {
      const patientId = 'asdfasfsadfadf'
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          patient: { ...mockClaimSummaryData.patient, id: patientId }
        },
        t
      )
      expect(entity.patientId).toBe(patientId)
    })

    it('should return null when patient ID is an empty string', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          patient: { ...mockClaimSummaryData.patient, id: '' }
        },
        t
      )
      expect(entity.patientId).toBeNull()
    })
    it('should return null when patient ID is MISSING_FROM_SOURCE_VALUE', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          patient: {
            ...mockClaimSummaryData.patient,
            id: MISSING_FROM_SOURCE_VALUE
          }
        },
        t
      )
      expect(entity.patientId).toBeNull()
    })
  })

  describe('payer getter', () => {
    it('should return the payer name', () => {
      expect(claimSummaryEntity.payer).toBe(mockClaimSummaryData.payer.name)
    })

    it('should handle payer with only name', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          payer: { id: '123', name: 'Basic Insurance' }
        },
        t
      )
      expect(entity.payer).toBe('Basic Insurance')
    })
  })

  describe('potentialAmount getter', () => {
    it('should return the potential amount from service_totals', () => {
      expect(claimSummaryEntity.potentialAmount).toBe(
        mockClaimSummaryData.service_totals?.potential_amount
      )
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
      expect(entity.potentialAmount).toBe(undefined)
    })

    it('should return undefined when potential_amount is undefined', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          service_totals: { potential_amount: undefined }
        },
        t
      )
      expect(entity.potentialAmount).toBe(undefined)
    })
  })

  describe('potentialAmountDisplay getter', () => {
    it('should return a formatted currency string from service_totals.potential_amount', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          service_totals: { potential_amount: 1234.56 }
        },
        t
      )
      expect(entity.potentialAmountDisplay).toBe('$1,234.56')
    })

    it('should return undefined when service_totals is undefined', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
      expect(entity.potentialAmountDisplay).toBeUndefined()
    })

    it('should return undefined when potential_amount is undefined', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          service_totals: { potential_amount: undefined }
        },
        t
      )
      expect(entity.potentialAmountDisplay).toBeUndefined()
    })

    it('should return undefined when potential_amount is NaN', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: { potential_amount: NaN } },
        t
      )
      expect(entity.potentialAmountDisplay).toBeUndefined()
    })

    it('should return $0.00 when potential_amount is zero', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: { potential_amount: 0 } },
        t
      )
      expect(entity.potentialAmountDisplay).toBe('$0.00')
    })
  })

  describe('lastUpdatedDisplay getter', () => {
    it('should return formatted lastUpdated date string', () => {
      const entity = new ClaimSummaryEntity(
        {
          ...mockClaimSummaryData,
          source_modified_at: '2024-01-15T10:30:00.000Z'
        },
        t
      )
      expect(typeof entity.lastUpdatedDisplay).toBe('string')
      expect(entity.lastUpdatedDisplay).toBeTruthy()
    })
  })

  describe('lastUpdated getter', () => {
    it('should return lastUpdated date as a Date object', () => {
      const source_modified_at = '2024-01-15T10:30:00.000Z'
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, source_modified_at },
        t
      )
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
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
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
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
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
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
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
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, service_totals: undefined },
        t
      )
      expect(entity.deniedAmount).toBe(undefined)
    })
  })

  describe('denialCodes getter', () => {
    it('should return denial codes array', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, denialCodes: ['CO-45', 'PR-1'] },
        t
      )
      expect(entity.denialCodes).toEqual(['CO-45', 'PR-1'])
    })

    it('should return empty array when denialCodes is undefined', () => {
      const entity = new ClaimSummaryEntity(
        { ...mockClaimSummaryData, denialCodes: undefined },
        t
      )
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
      const expectedContent =
        mockClaimSummaryData.recommendation?.x12_837 || null
      const expectedUploadedAt =
        mockClaimSummaryData.recommendation?.created_at || 'N/A'

      expect(ediFile).toBeDefined()
      expect(ediFile.claimId).toBe(claimSummaryEntity.uniqueId)
      expect(ediFile.type).toBe('EDI')
      expect(ediFile.name).toBe(`Claim_${claimSummaryEntity.id}.edi`)
      expect(ediFile.filename).toBe(`Claim_${claimSummaryEntity.id}.edi`)
      expect(ediFile.url).toBe('')
      expect(ediFile.dateUploaded).toBe(expectedUploadedAt)
      expect(ediFile.uploadedAt).toBe(expectedUploadedAt)
      expect(ediFile.content).toBe(expectedContent)
      expect(ediFile.x12_837).toBe(expectedContent)
    })
  })

  describe('createEntity static method', () => {
    it('should create a new ClaimSummaryEntity instance', () => {
      const entity = ClaimSummaryEntity.createEntity(mockClaimSummaryData, t)
      expect(entity).toBeInstanceOf(ClaimSummaryEntity)
      expect(entity.id).toBe(mockClaimSummaryData.id)
    })
  })
})
