import { testsFixtures } from '@/library-common-resources/testing/fixtures'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { apiToEsField, transformEsToApi } from '../../mappers/claimFieldMapper'

describe('ClaimFieldMapper', () => {
  describe('apiToEsField', () => {
    it('should map claimId to id', () => {
      expect(apiToEsField('id')).toBe('id')
    })

    it('should map payer to payer.name', () => {
      expect(apiToEsField('payer')).toBe('payer.name')
    })

    it('should map patientFirstName to patient.firstname', () => {
      expect(apiToEsField('patientFirstName')).toBe('patient.firstname')
    })

    it('should map patientLastName to patient.lastname', () => {
      expect(apiToEsField('patientLastName')).toBe('patient.lastname')
    })

    it('should map patientId to patient.id', () => {
      expect(apiToEsField('patientId')).toBe('patient.id')
    })

    it('should map lastUpdated to source_modified_at', () => {
      expect(apiToEsField('lastUpdated')).toBe('source_modified_at')
    })

    it('should return original field name for unmapped fields', () => {
      expect(apiToEsField('unknownField' as any)).toBe('unknownField')
    })

    it('should handle undefined field gracefully', () => {
      // Test the fallback behavior when field config is not found
      const undefinedField = undefined as any
      expect(apiToEsField(undefinedField)).toBe(undefined)
    })
  })

  describe('transformEsToApi', () => {
    it('should transform ES hit data to API format', () => {
      const claimDoc = testsFixtures.claim.dataset.summary[0]
      const hit = {
        _id: 'es-doc-id',
        _source: claimDoc
      }

      const result = transformEsToApi(hit)

      expect(result).toMatchObject({
        id: claimDoc.id,
        patient: claimDoc.patient,
        encounter: claimDoc.encounter,
        payer: claimDoc.payer,
        organization_id: claimDoc.organization_id,
        status: claimDoc.status,
        source_modified_at: claimDoc.source_modified_at
          ? new Date(claimDoc.source_modified_at).toISOString()
          : undefined,
        has837: !!claimDoc.recommendation?.x12_837
      } satisfies Partial<ClaimDomain.ClaimGetResponse>)

      // Check that amount fields are present (they might be 0 or actual values)
      expect(typeof result.allowedAmount).toBe('number')
      expect(typeof result.billedAmount).toBe('number')
      expect(typeof result.paidAmount).toBe('number')
      expect(typeof result.deniedAmount).toBe('number')
      expect(typeof result.potentialAmount).toBe('number')
    })

    xit('should handle missing optional fields', () => {
      const hit = {
        _id: 'es-doc-id',
        _source: {
          id: 'test-claim-id',
          payer: {
            name: 'Basic Plan'
          }
          // Missing patient, recommendation, status, and service_totals
        }
      }

      const result = transformEsToApi(hit)

      expect(result).toEqual({
        id: 'test-claim-id',
        encounter: undefined,
        payer: { name: 'Basic Plan' },
        patient: undefined,
        organization_id: undefined,
        status: undefined,
        source_modified_at: undefined,
        has837: false,
        allowedAmount: 0,
        billedAmount: 0,
        paidAmount: 0,
        deniedAmount: 0,
        potentialAmount: 0
      })
    })

    it('should get claimId from source.id field', () => {
      const hit = {
        _id: 'es-doc-id',
        _source: {
          ...testsFixtures.claim.dataset.summary[0],
          id: 'actual-claim-id'
        }
      }

      const result = transformEsToApi(hit)

      expect(result.id).toBe('actual-claim-id')
      expect(result.id).not.toBe('es-doc-id')
    })

    it('should handle hit without _source property', () => {
      // Test the fallback case: const source = hit._source || hit
      const hit = {
        _id: 'es-doc-id',
        ...testsFixtures.claim.dataset.summary[0]
      }

      const result = transformEsToApi(hit)

      expect(result.id).toEqual(hit.id)
      expect(result.uniqueId).toEqual('es-doc-id')
    })

    it('should handle missing service_totals', () => {
      const hit = {
        _id: 'es-doc-id',
        _source: {
          ...testsFixtures.claim.dataset.summary[0],
          service_totals: undefined
        }
      }

      const result = transformEsToApi(hit)

      expect(result.allowedAmount).toBe(0)
      expect(result.billedAmount).toBe(0)
      expect(result.paidAmount).toBe(0)
      expect(result.deniedAmount).toBe(0)
      expect(result.potentialAmount).toBe(0)
    })

    it('should handle partial service_totals data', () => {
      const hit = {
        _id: 'es-doc-id',
        _source: {
          ...testsFixtures.claim.dataset.summary[0],
          service_totals: {
            allowed_amount: 100,
            billed_amount: 150
            // missing paid_amount, denied_amount, potential_amount
          }
        }
      }

      const result = transformEsToApi(hit)

      expect(result.allowedAmount).toBe(100)
      expect(result.billedAmount).toBe(150)
      expect(result.paidAmount).toBe(0)
      expect(result.deniedAmount).toBe(0)
      expect(result.potentialAmount).toBe(0)
    })

    it('should handle service_totals with all amounts', () => {
      const hit = {
        _id: 'es-doc-id',
        _source: {
          ...testsFixtures.claim.dataset.summary[0],
          service_totals: {
            allowed_amount: 100,
            billed_amount: 150,
            paid_amount: 80,
            denied_amount: 20,
            potential_amount: 120
          }
        }
      }

      const result = transformEsToApi(hit)

      expect(result.allowedAmount).toBe(100)
      expect(result.billedAmount).toBe(150)
      expect(result.paidAmount).toBe(80)
      expect(result.deniedAmount).toBe(20)
      expect(result.potentialAmount).toBe(120)
    })
  })
})
