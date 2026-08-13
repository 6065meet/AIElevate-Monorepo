import { describe, expect, it } from 'vitest'
import { Schemas } from '../../../schemas'
import { createFixture } from '../../../testing/utils'
import { ClaimSummarySchema } from './entities'

describe('ClaimSummarySchema', () => {
  // Generate a base claim that matches the schema
  const baseClaim = createFixture(Schemas.validators.claim, { seed: 123 })

  const baseClaimSummary = {
    _id: baseClaim.id,
    id: baseClaim.id,
    patient: baseClaim.patient,
    encounter: baseClaim.encounter,
    payer: baseClaim.payer,
    organization_id: baseClaim.organization_id,
    status: baseClaim.status,
    source_modified_at: '2024-01-15T10:30:00.000Z'
  }

  it('should transform has837 based on recommendation.x12_837', () => {
    // Test with x12_837 present
    const claimWithRecommendation = {
      ...baseClaimSummary,
      recommendation: {
        created_at: new Date().toISOString(),
        x12_837: 'mock_837_data'
      }
    }
    const resultWith837 = ClaimSummarySchema.parse(claimWithRecommendation)
    expect(resultWith837.has837).toBe(true)

    // Test without recommendation
    const resultWithout837 = ClaimSummarySchema.parse(baseClaimSummary)
    expect(resultWithout837.has837).toBe(false)
  })

  it('should transform source_modified_at to ISO string', () => {
    const result = ClaimSummarySchema.parse(baseClaimSummary)

    expect(result.source_modified_at).toBeDefined()
    expect(typeof result.source_modified_at).toBe('string')

    expect(() => {
      if (!result.source_modified_at) {
        throw new Error('source_modified_at is undefined')
      }
      return new Date(result.source_modified_at)
    }).not.toThrow()
  })

  it('should extract denialCodes from service adjustments', () => {
    // Test with CARC and RARC codes
    const claimWithCodes = {
      ...baseClaimSummary,
      services: [
        {
          ...(baseClaim.services?.[0] ??
            createFixture(Schemas.validators.service)),
          adjustments: [
            {
              nature: 'contractual',
              type: 'CARC',
              created_at: '2024-01-16T12:00:00Z',
              amount: 100,
              carc_code: 'CO-45',
              rarc_code: 'N123'
            }
          ]
        }
      ]
    }
    const resultWithCodes = ClaimSummarySchema.parse(claimWithCodes)
    expect(resultWithCodes.denialCodes).toEqual(['CO-45', 'N123'])

    // Test without codes
    const resultWithoutCodes = ClaimSummarySchema.parse(baseClaimSummary)
    expect(resultWithoutCodes.denialCodes).toBeUndefined()
  })
})
