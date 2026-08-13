import { QueryClientProvider } from '@tanstack/react-query'
import { RouterContextProvider } from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import ContextStores from '@/src/contexts/ContextStores'
import { ClaimEntity } from '@/src/entities/ClaimEntity'
import { createTestContext } from '@/src/test/createTestContext'
import ClaimDetailsRecommendation from './ClaimDetailsRecommendation'
import ClaimDetailsRecommendationPrint, {
  PrintTabEnum
} from './ClaimDetailsRecommendationPrint'

const exportPageMock = vi.fn()

// Keep the export hook as the seam: these tests assert the filename and URL
// contract without starting the browser download pipeline.
vi.mock('@/src/hooks/usePageExport', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/src/hooks/usePageExport')>()

  return {
    ...actual,
    usePageExport: () => ({ exportPage: exportPageMock })
  }
})

function createClaimEntity(): ClaimEntity {
  const payment = {
    billed_amount: 125,
    denied_amount: 125,
    allowed_amount: 0,
    paid_amount: 0,
    potential_amount: 125
  }

  const claim = ClaimDomain.validators.ClaimGetResponseSchema.parse({
    organization_id: 'org-123',
    id: '2355800',
    encounter: {
      id: 'enc-123',
      checkin: '2026-05-01T08:00:00Z',
      checkout: '2026-05-01T09:00:00Z'
    },
    provider: {
      firstname: 'Ada',
      lastname: 'Lovelace',
      npi: '1234567890'
    },
    summary: 'Claim summary',
    status: 'in_progress',
    patient: {
      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      firstname: 'Jane',
      lastname: 'Doe'
    },
    payer: {
      id: 'payer-123',
      name: 'Aetna'
    },
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    source_modified_at: '2026-05-01T10:00:00Z',
    recommendation: {
      created_at: '2026-05-01T10:00:00Z',
      confidence_score: 0.95,
      summary: 'Recommendation summary'
    },
    has837: false,
    services: [
      {
        id: 'svc-123',
        dates: {
          start: '2026-05-01T08:00:00Z',
          end: '2026-05-01T09:00:00Z'
        },
        procedure: {
          value: '99214',
          type: 'CPT',
          description: 'Office visit'
        },
        payment,
        adjustments: [
          {
            nature: 'denial',
            type: 'payment',
            created_at: '2026-05-01T10:00:00Z',
            amount: 125,
            carc_code: 'CO-16',
            rarc_code: 'M51',
            description: 'Missing or invalid information'
          }
        ],
        diagnosis: [],
        recommendation: {
          created_at: '2026-05-01T10:00:00Z',
          payment,
          confidence_score: 0.95,
          summary: 'Submit an appeal.'
        }
      }
    ]
  })

  return new ClaimEntity(claim, 'WiV9Tp4Bt43Pmil2mz7u')
}

describe('Claim recommendation download filename', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  function renderWithTestRouter(ui: ReactNode) {
    const stores = testContext.createStores()

    return render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={stores.rootStore.environment.router}>
            {ui}
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )
  }

  it('uses the display claim ID in the claim details tab export filename', async () => {
    const user = userEvent.setup()

    renderWithTestRouter(
      <ClaimDetailsRecommendation claimEntity={createClaimEntity()} />
    )

    await user.click(screen.getByRole('button', { name: 'Download' }))

    await waitFor(() => {
      expect(exportPageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          fileName: 'Claim2355800_Recommendation',
          url: expect.stringContaining(
            '/print/claim-flow/WiV9Tp4Bt43Pmil2mz7u/recommendation'
          )
        })
      )
      // A single claim is addressed by id, so the export forces "all organizations"
      // (`organizationIds=`) to guarantee it is never filtered out of the headless render.
      expect(exportPageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringMatching(/[?&]organizationIds=(&|$)/)
        })
      )
    })
  })

  it('uses the display claim ID in the print page export filename', async () => {
    const user = userEvent.setup()

    renderWithTestRouter(
      <ClaimDetailsRecommendationPrint
        claimEntity={createClaimEntity()}
        printTab={PrintTabEnum.RECOMMENDATION}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Print' }))

    await waitFor(() => {
      // The print page forces "all organizations" onto the current URL so the single
      // claim is never filtered out of the headless render by an inherited org scope.
      expect(exportPageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          fileName: 'Claim2355800_Recommendation',
          url: expect.stringMatching(/[?&]organizationIds=(&|$)/)
        })
      )
    })
  })
})
