import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ClaimFlowServiceRecommendedActionsCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import {
  ActionCardSelectors,
  CardSelectors,
  MiscSelectors
} from '@/service-design-system/selectors/components'
import { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { ClaimFlowRecommendationFeedbackStore } from '@/src/stores/feedback/ClaimFlowRecommendationFeedbackStore'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimFlowServiceRecommendedActionsCard } from './ClaimFlowServiceRecommendedActionsCard'

function createService(
  overrides?: Partial<ServiceDomain.ServiceListItem>
): ServiceDomain.ServiceListItem {
  return {
    id: 'SVC-001',
    claimId: 'CLM-001',
    encounterId: 'ENC-001',
    description: 'Office visit, established patient, moderate complexity',
    procedureCode: '99214',
    procedureType: 'CPT',
    // Days Until Due is derived from appealDeadline (now() − appeal_deadline);
    // a future deadline yields a positive value so the appeal-deadline line renders.
    appealDeadline: '2099-06-15T00:00:00.000Z',
    billedAmount: 185,
    paidAmount: 0,
    deniedAmount: 185,
    potentialAmount: 185,
    appealStatus: 'created',
    serviceStart: '2026-02-15',
    serviceEnd: '2026-02-15',
    patientId: 'PAT-001',
    patientName: 'Jane Doe',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    ...overrides
  }
}

function createClaimSummary(
  overrides?: Partial<ClaimsV2Domain.ClaimsV2ListItem>
): ClaimsV2Domain.ClaimsV2ListItem {
  return ClaimsV2Domain.validators.ClaimsV2ListItemSchema.parse({
    id: 'claim-doc-001',
    claimId: 'CLM-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    // Days Until Due is derived from appealDeadline (now() − appeal_deadline);
    // a future deadline yields a positive value so the appeal-deadline line renders.
    appealDeadline: '2099-06-15T00:00:00.000Z',
    potentialAmount: 185,
    appealStatus: 'created',
    deniedServicesCount: 1,
    servicesCount: 2,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    patient: {
      id: 'patient-1',
      name: 'Jane Doe'
    },
    ...overrides
  })
}

function createClaimsResponse(
  data: ClaimsV2Domain.ClaimsV2ListItem[]
): ClaimsV2Domain.ClaimsV2GetListResponse {
  return {
    data,
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: 1,
        total: data.length,
        totalPages: Math.max(1, data.length),
        hasMore: false
      },
      sort: [],
      filter: []
    }
  }
}

function createClaimDetail(
  overrides?: Partial<ClaimDomain.ClaimDetail>
): ClaimDomain.ClaimDetail {
  return {
    organization_id: 'org-123',
    id: 'claim-doc-001',
    encounter: {
      id: 'ENC-001',
      checkin: '2026-02-15T08:00:00Z',
      checkout: '2026-02-15T09:00:00Z'
    },
    provider: {
      firstname: 'Ada',
      lastname: 'Lovelace',
      npi: '1234567890'
    },
    summary: 'Claim requires service-line review',
    status: 'in_progress',
    patient: {
      id: 'PAT-001',
      firstname: 'Jane',
      lastname: 'Doe'
    },
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    created_at: '2026-02-15T10:30:00Z',
    updated_at: '2026-02-15T10:30:00Z',
    source_modified_at: '2026-02-15T10:30:00Z',
    recommendation: {
      created_at: '2026-02-15T10:30:00Z',
      confidence_score: 0.97,
      summary: 'Claim-level recommendation summary'
    },
    has837: false,
    services: [
      {
        id: 'SVC-001',
        dates: {
          start: '2026-02-15T08:00:00Z',
          end: '2026-02-15T09:00:00Z'
        },
        procedure: {
          value: '99214',
          type: 'CPT',
          description: 'Office visit, established patient, moderate complexity'
        },
        payment: {
          billed_amount: 185,
          denied_amount: 185,
          allowed_amount: 0,
          paid_amount: 0,
          potential_amount: 185
        },
        adjustments: [
          {
            nature: 'denial',
            type: 'payment',
            created_at: '2026-02-15T10:30:00Z',
            amount: 185,
            carc_code: 'CO-16',
            rarc_code: 'M51',
            description: 'Missing or invalid information'
          }
        ],
        diagnosis: [],
        recommendation: {
          created_at: '2026-02-15T10:30:00Z',
          payment: {
            billed_amount: 185,
            denied_amount: 185,
            allowed_amount: 0,
            paid_amount: 0,
            potential_amount: 185
          },
          confidence_score: 0.97,
          summary: 'Submit a first-level appeal for 99214.',
          enhanced_recommendation: {
            reference_id: 'SVC-001',
            action_path: 'appeal_admin',
            denial_root_cause: 'medical_necessity',
            reasoning:
              'Attach an updated progress note that supports moderate-complexity decision making.',
            policy_evidence: ['UHC contract section 4.2'],
            clinical_support_points: ['Moderate complexity was documented'],
            recommended_icd10_codes: ['R51.9'],
            icd10_rationale: 'The documented symptoms support the diagnosis.',
            recommended_procedure_code: null,
            appeal_arguments: ['Diagnosis supports the billed visit level'],
            appeal_strength: 'moderate',
            documentation_needed: [
              'Progress note - 02/15/2026',
              'Diagnosis clarification letter'
            ],
            summary:
              'Submit a first-level appeal for 99214 - Office Visit, Moderate Complexity.',
            confidence_score: 0.97
          }
        }
      }
    ],
    ...overrides
  }
}

describe('ClaimFlowServiceRecommendedActionsCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('does not mark recommendation feedback as available without recommendation context', () => {
    const { rootStore } = testContext.createStores()
    const recommendationFeedback = new ClaimFlowRecommendationFeedbackStore(
      rootStore,
      () => ({
        serviceId: 'SVC-001',
        recommendation: null,
        claimRouteId: 'claim-doc-001',
        encounterId: 'ENC-001',
        organizationId: 'org-123'
      })
    )

    expect(recommendationFeedback.isAvailable).toBe(false)
  })

  it('hides the feedback footer when no recommendation is available yet', () => {
    const { rootStore } = testContext.createStores()
    const routeStore = new ClaimFlowServiceDetailsRouteStore(rootStore)

    render(<ClaimFlowServiceRecommendedActionsCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.queryByText('Was this helpful?')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Thumbs up' })
    ).not.toBeInTheDocument()
  })

  it('renders the schema-backed recommendation and uses FeedbackMechanism for the feedback footer', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const routeStore = new ClaimFlowServiceDetailsRouteStore(rootStore)
    const user = userEvent.setup()
    const submitFeedbackSpy = environment.spies.feedbackRestService
      .spyFor('submitFeedback')
      .mockResolvedValue({ status: 'success' })

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue({ matchType: 'unique', ...createService() })

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail())

    await routeStore.loadServiceDetails('SVC-001')

    render(<ClaimFlowServiceRecommendedActionsCard routeStore={routeStore} />, {
      wrapper
    })

    const card = screen.getByTestId(CardSelectors.container)
    const titleIcon = screen.getByTestId(MiscSelectors.styledIcon.container)

    expect(screen.getByText('Recommended Actions')).toBeInTheDocument()
    expect(card).toHaveAttribute(
      'data-testid-key',
      ClaimFlowServiceRecommendedActionsCardSelectors.containerKey
    )
    expect(card).not.toHaveAttribute('data-tone')
    expect(card).toHaveAttribute('data-variant', 'success')
    expect(card).not.toHaveClass('h-full')
    expect(titleIcon).toHaveAttribute(
      'data-testid-key',
      ClaimFlowServiceRecommendedActionsCardSelectors.titleIconKey
    )
    expect(titleIcon).toHaveAttribute('data-variant', 'outline')
    expect(titleIcon).toHaveAttribute('data-color', 'success')
    expect(titleIcon).toHaveAttribute('data-size', 'tiny')
    expect(
      screen.queryByTestId(ActionCardSelectors.container)
    ).not.toBeInTheDocument()
    expect(screen.getByText('97% Confidence')).toBeInTheDocument()
    expect(
      screen.queryByText('Appeal 99214', { exact: true })
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(
        'Submit a first-level appeal for 99214 - Office Visit, Moderate Complexity.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText(/The deadline for appeal submission is/i, {
        selector: 'strong'
      })
    ).toBeInTheDocument()
    expect(screen.getByText('Supporting documentation:')).toBeInTheDocument()
    expect(screen.getByText('Progress note - 02/15/2026')).toBeInTheDocument()
    expect(screen.getByText('Was this helpful?')).toBeInTheDocument()
    expect(
      screen.queryByText('Feedback submission coming soon')
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thumbs up' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Was this helpful?' }),
      'Useful summary'
    )

    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(submitFeedbackSpy).toHaveBeenCalledTimes(1)
    })

    const [submittedRequest] = submitFeedbackSpy.mock.calls[0] ?? []

    expect(submittedRequest).toEqual(
      expect.objectContaining({
        feedbackType: 'positive',
        feature: 'claim_flow_recommendation',
        comment: 'Useful summary',
        organizationIds: ['org-123'],
        target: {
          type: 'service',
          serviceId: 'SVC-001',
          claimId: 'claim-doc-001',
          encounterId: 'ENC-001'
        },
        metadata: expect.objectContaining({
          recommendationId: 'SVC-001-appeal_admin',
          serviceId: 'SVC-001'
        })
      })
    )
    expect(submittedRequest).not.toHaveProperty('submittedAt')
    expect(submittedRequest).not.toHaveProperty('pageContext')
    if (submittedRequest?.feature === 'claim_flow_recommendation') {
      expect(submittedRequest.metadata.recommendationText).toContain(
        'Submit a first-level appeal for 99214'
      )
      expect(submittedRequest.metadata.recommendationText).toContain(
        'Progress note - 02/15/2026'
      )
      expect(typeof submittedRequest.metadata.recommendationTitle).toBe(
        'string'
      )
    }

    expect(screen.getByText('Thank you for your feedback.')).toBeInTheDocument()
  })

  it('unwraps unsupported recommendation markdown nodes so their text still renders', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const routeStore = new ClaimFlowServiceDetailsRouteStore(rootStore)
    const claimDetail = createClaimDetail()
    const service = claimDetail.services?.[0]

    if (!service?.recommendation?.enhanced_recommendation) {
      throw new Error('Expected test claim detail to include a recommendation')
    }

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue({ matchType: 'unique', ...createService() })

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      createClaimDetail({
        services: [
          {
            ...service,
            recommendation: {
              ...service.recommendation,
              summary: '# Review appeal packet',
              enhanced_recommendation: {
                ...service.recommendation.enhanced_recommendation,
                summary: '# Review appeal packet',
                reasoning:
                  'See [payer guidance](https://example.com/payer-guidance) before filing.'
              }
            }
          }
        ]
      })
    )

    await routeStore.loadServiceDetails('SVC-001')

    render(<ClaimFlowServiceRecommendedActionsCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByText('Review appeal packet')).toBeInTheDocument()
    expect(
      screen.queryByText(/See payer guidance before filing/i)
    ).not.toBeInTheDocument()
  })
})
