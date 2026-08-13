import { describe, expect, it } from 'vitest'
import { Schemas } from '../../../schemas'
import { createFixture } from '../../../testing/utils'
import { ClaimSchema, ClaimSummarySchema } from './entities'

describe('ClaimSchema', () => {
  // Generate a base claim that matches the schema
  const baseClaim = createFixture(Schemas.validators.claim, { seed: 123 })

  it('normalizes raw snake_case denial code items without emitting the legacy camelCase field', () => {
    const result = ClaimSchema.parse({
      ...baseClaim,
      denialCodeItems: [
        {
          code: 'CO97',
          count: 1,
          description: 'Legacy camelCase item'
        }
      ],
      denial_code_items: [
        {
          code: 'CO16',
          count: 1,
          description: 'Missing authorization'
        }
      ]
    })

    expect(result.denial_code_items).toEqual([
      {
        code: 'CO16',
        count: 1,
        description: 'Missing authorization'
      }
    ])
    expect(result).not.toHaveProperty('denialCodeItems')
  })

  it('does not recompute denial codes from service adjustments (ingest owns aggregation)', () => {
    // Denial-code aggregation lives entirely at ingest now; ClaimSchema passes
    // the stored denial_code_items through unchanged and never re-derives it at
    // read time. With the field absent, the claim simply has no denial codes.
    const result = ClaimSchema.parse({
      ...baseClaim,
      denial_code_items: undefined,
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
              carc_code: 'CO45',
              description: 'Charge exceeds fee schedule'
            }
          ]
        }
      ]
    })

    expect(result.denial_code_items).toBeUndefined()
  })

  it('should accept naive ISO datetimes without timezone offset', () => {
    // Pipeline writes timestamps like '2025-11-02T01:46:09.651059' (no Z / +HH:MM)
    const result = ClaimSchema.parse({
      ...baseClaim,
      created_at: '2025-11-02T01:46:09.651059',
      updated_at: '2025-11-02T01:46:09.651059',
      source_created_at: '2025-11-02T01:46:09.651059',
      source_modified_at: '2025-11-02T01:46:09.651059',
      created_at_dt: '2025-11-02T01:46:09.651059',
      updated_at_dt: '2025-11-02T01:46:09.651059',
      appeal_deadline: '2025-12-31T23:59:59'
    })

    expect(result.created_at).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.updated_at).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.source_created_at).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.source_modified_at).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.created_at_dt).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.updated_at_dt).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.appeal_deadline).toBe('2025-12-31T23:59:59Z')
  })

  it('should still accept datetimes with proper timezone offsets', () => {
    const result = ClaimSchema.parse({
      ...baseClaim,
      created_at: '2025-11-02T01:46:09.651059Z',
      updated_at: '2025-11-02T01:46:09.651059+00:00',
      appeal_deadline: '2025-12-31T23:59:59-05:00'
    })

    expect(result.created_at).toBe('2025-11-02T01:46:09.651059Z')
    expect(result.updated_at).toBe('2025-11-02T01:46:09.651059+00:00')
    expect(result.appeal_deadline).toBe('2025-12-31T23:59:59-05:00')
  })

  it('should accept date-only strings (YYYY-MM-DD) and normalize to midnight UTC', () => {
    const result = ClaimSchema.parse({
      ...baseClaim,
      created_at: '2025-11-02',
      appeal_deadline: '2025-12-31'
    })

    expect(result.created_at).toBe('2025-11-02T00:00:00Z')
    expect(result.appeal_deadline).toBe('2025-12-31T00:00:00Z')
  })
})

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

  it('should accept naive ISO datetimes in source_modified_at', () => {
    const result = ClaimSummarySchema.parse({
      ...baseClaimSummary,
      source_modified_at: '2025-11-02T01:46:09.651059' // no timezone
    })

    expect(result.source_modified_at).toBe('2025-11-02T01:46:09.651Z')
  })
})
