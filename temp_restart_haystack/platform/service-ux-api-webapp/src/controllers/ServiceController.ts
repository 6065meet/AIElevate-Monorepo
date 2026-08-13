import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

type FakeServiceSeed = Omit<ServiceDomain.ServiceListItem, 'daysUntilDue'> & {
  dueDate: string
}

/**
 * Handles services endpoints with temporary fake data.
 */
export class ServiceController extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Returns services list using validated ListParams.
   */
  async getServicesWithListParams(
    listParams: ServiceDomain.ServiceGetListParams,
    _userContext: UserDomain.UserContext
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    ServiceDomain.validators.ServiceGetListParamsSchema.parse(listParams)

    // NOTE: Keep fake data active for now.
    // Index-backed implementation kept here for quick re-enable:
    //
    // const results = await this.environment.dataService.searchDocumentsByListParams(
    //   this.appConfigEntity.getEsIndex('claim_services'),
    //   listParams,
    //   _userContext
    // )
    //
    // const parsedResponse =
    //   results.parseHitsWithMetadata<
    //     {
    //       data: Schemas.ClaimServices[]
    //       metadata: ServiceDomain.ServiceGetListResponse['metadata']
    //     }
    //   >(Schemas.validators.claimServices, {
    //     strategy: 'filter'
    //   })
    //
    // return ServiceDomain.validators.ServiceGetListResponseSchema.parse({
    //   data: parsedResponse.data.map(this._mapClaimServiceToListItem),
    //   metadata: parsedResponse.metadata
    // })

    const services = this._buildFakeServices()

    return ServiceDomain.validators.ServiceGetListResponseSchema.parse({
      data: services,
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: services.length,
          total: services.length,
          totalPages: 1,
          hasMore: false
        }
      }
    })
  }

  /**
   * Returns a single service by id.
   */
  async getService(
    serviceId: string,
    _requestId?: string,
    _userId?: string
  ): Promise<ServiceDomain.ServiceGetResponse> {
    // NOTE: Keep fake data active for now.
    // Index-backed implementation kept here for quick re-enable:
    //
    // const searchResults = await this.environment.dataService.searchDocuments(
    //   this.appConfigEntity.getEsIndex('claim_services'),
    //   {
    //     size: 1,
    //     query: {
    //       term: {
    //         id: serviceId
    //       }
    //     }
    //   },
    //   _requestId,
    //   _userId
    // )
    //
    // const service = searchResults.selectFirstParsedHit(
    //   Schemas.validators.claimServices
    // )
    //
    // if (!service) {
    //   throw new NotFoundError(`Service not found for serviceId=${serviceId}`)
    // }
    //
    // return ServiceDomain.validators.ServiceGetResponseSchema.parse(
    //   this._mapClaimServiceToListItem(service)
    // )

    const service = this._buildFakeServices().find(
      item => item.id === serviceId
    )

    if (!service) {
      throw new NotFoundError(`Service not found for serviceId=${serviceId}`)
    }

    return ServiceDomain.validators.ServiceGetResponseSchema.parse(service)
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Private Implementation
   */

  /**
   * Creates fake service records and computes days until due.
   */
  private _buildFakeServices(): ServiceDomain.ServiceListItem[] {
    const seededServices: FakeServiceSeed[] = [
      {
        id: 'SL-92214',
        description: 'Office visit, established patient, moderate complexity',
        serviceLine: 'E/M',
        denialCode: 'CO-4',
        dueDate: '2026-05-05T00:00:00.000Z',
        potentialAmount: 185,
        appealStatus: 'created',
        patientId: 'PAT-3001',
        patientName: 'Alex Carter',
        payer: {
          id: 'payer-uhc',
          name: 'UnitedHealthcare'
        }
      },
      {
        id: 'SL-93000',
        description: 'Electrocardiogram (ECG), routine',
        serviceLine: 'E/M',
        denialCode: 'CO-76',
        dueDate: '2026-05-10T00:00:00.000Z',
        potentialAmount: 62,
        appealStatus: 'created',
        patientId: 'PAT-3002',
        patientName: 'Morgan Lee',
        payer: {
          id: 'payer-aetna',
          name: 'Aetna'
        }
      },
      {
        id: 'SL-85035',
        description: 'Complete blood count (CBC) with differential',
        serviceLine: 'Lab',
        denialCode: null,
        dueDate: '2026-05-30T00:00:00.000Z',
        potentialAmount: null,
        appealStatus: 'submitted',
        patientId: 'PAT-3003',
        patientName: 'Sam Rivera',
        payer: {
          id: 'payer-bcbs',
          name: 'Blue Cross Blue Shield'
        }
      }
    ]

    return seededServices.map(({ dueDate, ...service }) => ({
      ...service,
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
