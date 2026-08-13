import { describe, expect, it } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { PolicyChangeEntity } from '@/src/entities/PolicyChangeEntity'

/* Builds a valid policy-change record with focused overrides for each test. */
function buildPolicyChange(
  overrides: Partial<EmailDigestDomain.PolicyChangeResponse> = {}
): EmailDigestDomain.PolicyChangeResponse {
  return {
    type: 'update',
    name: 'Outpatient Mental Health Benefit Expansion',
    description: 'Medicare Advantage HMO',
    policy_id: 1001,
    payer_name: 'Aetna',
    plan_name: 'Medicare Advantage HMO',
    ...overrides
  }
}

describe('PolicyChangeEntity', () => {
  it('combines the payer and plan names and resolves the payer identity', () => {
    const entity = new PolicyChangeEntity(buildPolicyChange())

    expect(entity.payerName).toBe('Aetna')
    expect(entity.planName).toBe('Medicare Advantage HMO')
    expect(entity.payerPlanLabel).toBe('Aetna · Medicare Advantage HMO')
    expect(entity.parentPayer).toBe('aetna')
  })

  it('falls back to the plan when a payer name is unavailable', () => {
    const entity = new PolicyChangeEntity(
      buildPolicyChange({
        payer_name: undefined,
        plan_name: 'Aetna Medicare Advantage HMO'
      })
    )

    expect(entity.payerPlanLabel).toBe('Aetna Medicare Advantage HMO')
    expect(entity.parentPayer).toBe('aetna')
  })
})
