import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { PolicyChangeEntity } from '@/src/entities/PolicyChangeEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { PolicyChangeRow } from './PolicyChangeRow'
import { PolicyChangesWidgetSelectors } from './PolicyChangesWidget.constants'

/* Builds a policy entity through the production response validator. */
function buildPolicyChangeEntity(payerName?: string): PolicyChangeEntity {
  const response =
    EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema.parse(
      {
        data: {
          total_new_changes: 1,
          new_policies_count: 0,
          policies_updated_count: 1,
          policies: [
            {
              type: 'update',
              name: 'Outpatient Mental Health Benefit Expansion',
              description: 'Medicare Advantage HMO',
              policy_id: 1001,
              payer_name: payerName,
              plan_name: 'Medicare Advantage HMO'
            }
          ]
        }
      }
    )

  if (!response.data) {
    throw new Error('Expected policy-change response data')
  }

  return new PolicyChangeEntity(response.data.policies[0])
}

describe('PolicyChangeRow', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    localStorage.clear()
  })

  it('renders the payer and plan as a combined label', () => {
    render(<PolicyChangeRow policy={buildPolicyChangeEntity('Aetna')} />, {
      wrapper
    })

    expect(
      screen.getByTestId(PolicyChangesWidgetSelectors.policyPlanName)
    ).toHaveTextContent('Aetna · Medicare Advantage HMO')
  })

  it('renders only the plan when the payer is unavailable', () => {
    render(<PolicyChangeRow policy={buildPolicyChangeEntity()} />, { wrapper })

    expect(
      screen.getByTestId(PolicyChangesWidgetSelectors.policyPlanName)
    ).toHaveTextContent('Medicare Advantage HMO')
    expect(screen.queryByText(/·/)).not.toBeInTheDocument()
  })
})
