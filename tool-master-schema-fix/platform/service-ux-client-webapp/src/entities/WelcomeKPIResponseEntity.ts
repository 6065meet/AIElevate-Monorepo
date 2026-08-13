import type { Nullable } from '@/library-common-resources/types/helpers'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'

/**
 * Encapsulates Welcome KPI response data and logic, providing convenient getters and helpers.
 */
export class WelcomeKPIResponseEntity {
  protected _data: DashboardDomain.DashboardWelcomeKpiGetResponse

  constructor(data: DashboardDomain.DashboardWelcomeKpiGetResponse) {
    this._data = data
  }

  /**
   * Returns the full response.
   */
  public get kpiWelcomeResponse(): DashboardDomain.DashboardWelcomeKpiGetResponse {
    return this._data
  }

  /**
   * Returns the message type of the welcome KPI response.
   */
  public get messageType(): DashboardDomain.DashboardWelcomeKPIMessageType {
    return this._data.messageType
  }

  /**
   * Returns the raw data object.
   */
  public get data(): DashboardDomain.DashboardWelcomeKpiGetResponse['data'] {
    return this._data.data
  }

  /**
   * Returns the business claim number (shown to users) if this is a highest
   * claim or highest service message.
   */
  public get claimId(): string | undefined {
    if (this.isHighestClaim) {
      return this.highestClaimData?.claimId
    }
    if (this.isHighestService) {
      return this.highestServiceData?.claimId
    }
    return undefined
  }

  /**
   * Returns the Elasticsearch document id used to navigate to the claim detail
   * page (distinct from the business `claimId` shown to users).
   */
  public get claimEsId(): string | undefined {
    if (this.isHighestClaim) {
      return this.highestClaimData?.claimEsId
    }
    if (this.isHighestService) {
      return this.highestServiceData?.claimEsId
    }
    return undefined
  }

  /**
   * Returns true if this is a missing EHR connection message.
   */
  public get isMissingEhrConnection(): boolean {
    return this._data.messageType === 'no_ehr_connection'
  }

  /**
   * Returns true if this is a highest claim message.
   */
  public get isHighestClaim(): boolean {
    return this._data.messageType === 'highest_claim'
  }

  /**
   * Returns true if this is a denied services summary message.
   */
  public get isServicesDenial(): boolean {
    return this._data.messageType === 'services_denial'
  }

  /**
   * Returns true if this is a highest service message.
   */
  public get isHighestService(): boolean {
    return this._data.messageType === 'highest_service'
  }

  /**
   * Returns true if this is a high confidence claims message.
   */
  public get isHighConfidenceClaims(): boolean {
    return this._data.messageType === 'high_confidence_claims'
  }

  /**
   * Returns the highest claim data if this is a highest claim message.
   */
  public get highestClaimData(): {
    claimId: string
    claimEsId: string
    claimAmount: number
  } | null {
    if (this.isHighestClaim && 'highestClaim' in this._data.data) {
      return this._data.data.highestClaim
    }
    return null
  }

  /**
   * Returns the most denied service data if this is a denied services summary message.
   */
  public get mostDeniedServiceData(): {
    serviceCode: string
    count: number
  } | null {
    if (this.isServicesDenial && 'mostDeniedService' in this._data.data) {
      return this._data.data.mostDeniedService
    }
    return null
  }

  /**
   * Returns the potential revenue data if it was returned.
   * Potential revenue data exists on most message types (but not the missing EHR connections one)
   */
  public get potentialRevenueData(): Nullable<DashboardDomain.DashboardWelcomeKpiGetPotentialRevenue> {
    if ('potentialRevenue' in this._data.data) {
      return this._data.data.potentialRevenue
    }
    return null
  }

  /**
   * Returns the highest service data if this is a highest service message.
   */
  public get highestServiceData(): {
    claimId: string
    claimEsId: string
    procedureCode: string
    potentialAmount: number
  } | null {
    if (this.isHighestService && 'highestService' in this._data.data) {
      return this._data.data.highestService
    }
    return null
  }

  /**
   * Returns the highest confidence claims data if this is a high confidence claims message.
   */
  public get highestConfidenceClaims(): {
    count: number
  } | null {
    if (this.isHighConfidenceClaims && 'count' in this._data.data) {
      return { count: this._data.data.count }
    }
    return null
  }

  /**
   * Returns the selected date range potential revenue amount.
   */
  public get selectedDateRangePotentialRevenue(): number | null {
    return this.potentialRevenueData?.selectedDateRangeAmount.amount ?? null
  }

  /**
   * Returns the last year potential revenue amount.
   */
  public get lastYearPotentialRevenue(): number | null {
    return this.potentialRevenueData?.lastYearAmount.amount ?? null
  }

  /**
   * Returns the last year date range for potential revenue.
   */
  public get lastYearDateRange(): DateRange | null {
    return this.potentialRevenueData?.lastYearAmount.dateRange ?? null
  }

  /**
   * Returns true if this message type contains actionable data.
   */
  public get hasActionableData(): boolean {
    return this._data.messageType !== 'no_ehr_connection'
  }

  /**
   * Static factory method to create a new WelcomeKPIResponseEntity.
   */
  public static createEntity(
    response: DashboardDomain.DashboardWelcomeKpiGetResponse
  ): WelcomeKPIResponseEntity {
    return new WelcomeKPIResponseEntity(response)
  }
}
