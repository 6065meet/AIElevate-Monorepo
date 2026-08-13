import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

type FakeEncounterSeed = Omit<
  EncounterDomain.EncounterListItem,
  'daysUntilDue'
> & {
  dueDate: string
}

/**
 * Handles encounters endpoints with temporary fake data.
 */
export class EncounterController extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Returns encounters list using validated ListParams.
   */
  async getEncountersWithListParams(
    listParams: EncounterDomain.EncounterGetListParams,
    _userContext: UserDomain.UserContext
  ): Promise<EncounterDomain.EncounterGetListResponse> {
    EncounterDomain.validators.EncounterGetListParamsSchema.parse(listParams)

    // NOTE: Keep fake data active for now.
    // Index-backed implementation kept here for quick re-enable:
    //
    // const results = await this.environment.dataService.searchDocumentsByListParams(
    //   this.appConfigEntity.getEsIndex('claim_encounters'),
    //   listParams,
    //   _userContext
    // )
    //
    // const parsedResponse =
    //   results.parseHitsWithMetadata<
    //     {
    //       data: Schemas.ClaimEncounters[]
    //       metadata: EncounterDomain.EncounterGetListResponse['metadata']
    //     }
    //   >(Schemas.validators.claimEncounters, {
    //     strategy: 'filter'
    //   })
    //
    // return EncounterDomain.validators.EncounterGetListResponseSchema.parse({
    //   data: parsedResponse.data.map(this._mapClaimEncounterToListItem),
    //   metadata: parsedResponse.metadata
    // })

    const encounters = this._buildFakeEncounters()

    return EncounterDomain.validators.EncounterGetListResponseSchema.parse({
      data: encounters,
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: encounters.length,
          total: encounters.length,
          totalPages: 1,
          hasMore: false
        }
      }
    })
  }

  /**
   * Returns a single encounter by id.
   */
  async getEncounter(
    encounterId: string,
    _requestId?: string,
    _userId?: string
  ): Promise<EncounterDomain.EncounterGetResponse> {
    // NOTE: Keep fake data active for now.
    // Index-backed implementation kept here for quick re-enable:
    //
    // const searchResults = await this.environment.dataService.searchDocuments(
    //   this.appConfigEntity.getEsIndex('claim_encounters'),
    //   {
    //     size: 1,
    //     query: {
    //       term: {
    //         id: encounterId
    //       }
    //     }
    //   },
    //   _requestId,
    //   _userId
    // )
    //
    // const encounter = searchResults.selectFirstParsedHit(
    //   Schemas.validators.claimEncounters
    // )
    //
    // if (!encounter) {
    //   throw new NotFoundError(
    //     `Encounter not found for encounterId=${encounterId}`
    //   )
    // }
    //
    // return EncounterDomain.validators.EncounterGetResponseSchema.parse(
    //   this._mapClaimEncounterToListItem(encounter)
    // )

    const encounter = this._buildFakeEncounters().find(
      item => item.id === encounterId
    )

    if (!encounter) {
      throw new NotFoundError(
        `Encounter not found for encounterId=${encounterId}`
      )
    }

    return EncounterDomain.validators.EncounterGetResponseSchema.parse(
      encounter
    )
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Private Implementation
   */

  /**
   * Creates fake encounter records and computes days until due.
   */
  private _buildFakeEncounters(): EncounterDomain.EncounterListItem[] {
    const seededEncounters: FakeEncounterSeed[] = [
      {
        id: 'ENC-102938',
        payer: {
          id: 'payer-uhc',
          name: 'UnitedHealthcare'
        },
        dateOfService: '2026-02-15T00:00:00.000Z',
        dueDate: '2026-05-05T00:00:00.000Z',
        potentialAmount: 792,
        lastUpdated: '2026-01-05T00:00:00.000Z',
        deniedServicesCount: 2,
        servicesCount: 6,
        status: 'mixed',
        patientId: 'PAT-3001'
      },
      {
        id: 'ENC-001157',
        payer: {
          id: 'payer-aetna',
          name: 'Aetna'
        },
        dateOfService: '2026-02-15T00:00:00.000Z',
        dueDate: '2026-05-10T00:00:00.000Z',
        potentialAmount: 200,
        lastUpdated: '2026-01-05T00:00:00.000Z',
        deniedServicesCount: 1,
        servicesCount: 3,
        status: 'approved',
        patientId: 'PAT-3002'
      }
    ]

    return seededEncounters.map(({ dueDate, ...encounter }) => ({
      ...encounter,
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
