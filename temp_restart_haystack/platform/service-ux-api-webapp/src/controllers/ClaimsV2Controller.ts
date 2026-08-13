import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

type FakeClaimSeed = Omit<ClaimsV2Domain.ClaimsV2ListItem, 'daysUntilDue'> & {
  dueDate: string
}

/**
 * Handles claims v2 endpoints with temporary fake data.
 */
export class ClaimsV2Controller extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Returns claims v2 list using validated ListParams.
   */
  async getClaimsWithListParams(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams,
    _userContext: UserDomain.UserContext
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse(listParams)

    const fakeClaims = this._buildFakeClaims()

    return ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema.parse({
      data: fakeClaims,
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: fakeClaims.length,
          total: fakeClaims.length,
          totalPages: 1,
          hasMore: false
        }
      }
    })
  }

  async getClaim(
    claimId: string,
    requestId?: string,
    userId?: string
  ): Promise<ClaimsV2Domain.ClaimsV2GetResponse> {
    return this.environment.claimController.getClaim(claimId, requestId, userId)
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Private Implementation
   */

  /**
   * Creates fake claims records and computes days until due.
   */
  private _buildFakeClaims(): ClaimsV2Domain.ClaimsV2ListItem[] {
    const seededClaims: FakeClaimSeed[] = [
      {
        id: 'CLM-78421',
        payer: {
          id: 'payer-uhc',
          name: 'UnitedHealthcare'
        },
        dateOfService: '2026-04-15T00:00:00.000Z',
        dueDate: '2026-05-05T00:00:00.000Z',
        potentialAmount: 50,
        appealStatus: 'created',
        deniedServicesCount: 1,
        servicesCount: 3,
        lastUpdated: '2026-04-15T00:00:00.000Z',
        patient: {
          id: 'PAT-1001',
          name: 'Alex Carter'
        }
      },
      {
        id: 'CLM-12345',
        payer: {
          id: 'payer-aetna',
          name: 'Aetna'
        },
        dateOfService: '2026-04-15T00:00:00.000Z',
        dueDate: '2026-05-10T00:00:00.000Z',
        potentialAmount: 247,
        appealStatus: 'approved',
        deniedServicesCount: 2,
        servicesCount: 5,
        lastUpdated: '2026-04-16T00:00:00.000Z',
        patient: {
          id: 'PAT-1002',
          name: 'Morgan Lee'
        }
      }
    ]

    return seededClaims.map(({ dueDate, ...claim }) => ({
      ...claim,
      daysUntilDue: this._calculateDaysUntilDue(dueDate)
    }))
  }

  /**
   * Calculates whole-day difference between today and due date in UTC.
   */
  private _calculateDaysUntilDue(dueDateIso: string): number {
    const parsedDueDate = new Date(dueDateIso)

    if (Number.isNaN(parsedDueDate.getTime())) {
      return 0
    }

    const now = new Date()
    const todayUtc = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    )

    const dueDateUtc = Date.UTC(
      parsedDueDate.getUTCFullYear(),
      parsedDueDate.getUTCMonth(),
      parsedDueDate.getUTCDate()
    )

    const millisecondsInDay = 24 * 60 * 60 * 1000

    return Math.floor((dueDateUtc - todayUtc) / millisecondsInDay)
  }
}
