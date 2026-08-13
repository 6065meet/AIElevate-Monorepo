import type { i18n } from 'i18next'
import { ArrowRightIcon } from 'lucide-react'
import { computed, makeObservable } from 'mobx'
import { TestSelectors } from '@/library-common-resources/testing'
import { ensureArray } from '@/library-common-resources/utils/guards/ensureArray'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { WelcomeKPIResponseEntity } from '@/src/entities/WelcomeKPIResponseEntity'
import type { RootStore } from '@/src/stores/RootStore'
import {
  getClaimDetailLocationByFlags,
  getClaimFlowEntryLocation,
  getClaimFlowHighConfidenceClaimsLocation,
  getClaimFlowServicesDenialDrilldownLocation
} from '@/src/utils/claimFlowNavigation'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'
import type {
  DashboardAction,
  DashboardButtonAction
} from './DashboardInterfacesAndEnums'

export const WELCOME_WIDGET_UNDEFINED_DISPLAY = '-'

/**
 * Base tokens available for all message types
 */
interface BaseMessageTokens {
  userNameFirst: string
  userNameLast: string
  userFullName: string
}

/**
 * Token interfaces for each message type
 */
interface NoEhrConnectionTokens extends BaseMessageTokens {
  messageType: 'no_ehr_connection'
}

interface HighestClaimTokens extends BaseMessageTokens {
  messageType: 'highest_claim'
  claimId: string
  claimAmount: number
}

interface ServicesDenialTokens extends BaseMessageTokens {
  messageType: 'services_denial'
  serviceCode: string
  count: number
}

interface HighestServiceTokens extends BaseMessageTokens {
  messageType: 'highest_service'
  claimId: string
  procedureCode: string
  potentialAmount: number
}

interface HighConfidenceClaimsTokens extends BaseMessageTokens {
  messageType: 'high_confidence_claims'
  count: number
}

/**
 * Discriminated union of all message token types
 */
export type MessageDescriptionTokens =
  | NoEhrConnectionTokens
  | HighestClaimTokens
  | ServicesDenialTokens
  | HighestServiceTokens
  | HighConfidenceClaimsTokens

/**
 * Options interface for DashboardKPIWidgetStore
 */
interface DashboardWelcomeWidgetStoreOptions {
  id: 'welcome'
}

/**
 * Dashboard Welcome Widget Store for managing welcome widget data and interactions
 */
export class DashboardWelcomeWidgetStore extends DashboardBaseWidgetStore<
  DashboardDomain.DashboardWelcomeKpiGetRequest,
  WelcomeKPIResponseEntity,
  DashboardWelcomeWidgetStoreOptions
> {
  /**
   * Constructs a new DashboardWelcomeWidgetStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, { id: 'welcome' })
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Returns a list of buttons for the welcome widget
   */
  public getButtons(i18n: i18n): DashboardAction[] {
    if (!this.entity) return []

    if (this.entity.isMissingEhrConnection) {
      return this._createEhrConnectionButton(i18n)
    }
    if (!this.hasDataRequiredForMessage) return []

    // Navigate using the claim's Elasticsearch id (claim-detail lookups are by
    // `_id`), not the business `claimId` shown in the message text.
    const claimEsId = this.entity.claimEsId
    if (claimEsId) {
      return this._createGoToClaimButton(i18n, claimEsId)
    }

    if (this.entity.isServicesDenial) {
      return this._createViewServicesButton(i18n)
    }

    if (this.entity.isHighConfidenceClaims) {
      return this._createViewHighConfidenceClaimsButton(i18n)
    }

    return this._createViewClaimsButton(i18n)
  }

  /**
   * Returns the potential revenue label
   */
  public getPotentialRevenueLabel(i18n: i18n): string {
    return i18n.t(`${this.translationNS}.potentialRevenueDetected`)
  }

  /**
   * Returns the potential revenue label when printing
   */
  public getPrintPotentialRevenueLabel(i18n: i18n): string {
    return i18n.t(`${this.translationNS}.systemHasSavedYou`)
  }

  /**
   * Returns the selected date range revenue fact
   */
  public getPotentialRevenueSelectedDateRange(i18n: i18n): string {
    if (
      this.selectedDateRangePotentialRevenue === undefined ||
      typeof this.selectedDateRangePotentialRevenue !== 'number'
    ) {
      return WELCOME_WIDGET_UNDEFINED_DISPLAY
    }

    return i18n.t('common.currencyCompact', {
      amount: this.selectedDateRangePotentialRevenue
    })
  }

  /**
   * Returns the last year potential revenue fact
   */
  public getPotentialRevenueLastYearFact(i18n: i18n): string {
    if (this.lastYearPotentialRevenue === undefined) {
      return WELCOME_WIDGET_UNDEFINED_DISPLAY
    }

    return i18n.t('common.currencyCompact', {
      amount: this.lastYearPotentialRevenue
    })
  }

  /**
   * Returns the last year potential revenue details
   */
  public getPotentialRevenueLastYearDetails(i18n: i18n): string {
    return i18n.t(`${this.translationNS}.inTheLastYear`)
  }

  /**
   * Computed Properties
   */

  /**
   * Returns the last month potential revenue amount
   */
  @computed
  public get selectedDateRangePotentialRevenue(): number | undefined {
    return this.entity?.potentialRevenueData?.selectedDateRangeAmount?.amount
  }

  /**
   * Returns the last year potential revenue amount
   */
  @computed
  public get lastYearPotentialRevenue(): number | undefined {
    return this.entity?.potentialRevenueData?.lastYearAmount?.amount
  }

  /**
   * Returns the namespace for the message translation
   */
  @computed
  protected get messageTranslationNS(): string {
    if (!this.entity) return ''
    const messageType = this.entity?.messageType
    return messageType ? `${this.translationNS}.messages.${messageType}` : ''
  }

  /**
   * Returns the key to the message title translation
   */
  @computed
  public get messageTitleTranslationKey(): string {
    return this.messageTranslationNS ? `${this.messageTranslationNS}.title` : ''
  }

  /**
   * Returns the key to the default title translation
   */
  @computed
  public get defaultTitleTranslationKey(): string {
    return `${this.translationNS}.messages.default.title`
  }

  /**
   * Returns the tokens for the message title
   */
  @computed
  public get messageTitleTokens(): MessageDescriptionTokens {
    return this.messageDescriptionTokens
  }

  /**
   * Returns the key to the message description translation
   */
  @computed
  public get messageDescriptionTranslationKey(): string {
    if (!this.messageTranslationNS) return ''
    // if the tokens cannot be determined, return an empty string to avoid showing a partial message
    if (!this.hasDataRequiredForMessage) return ''
    return `${this.messageTranslationNS}.message`
  }

  /**
   * Returns true if the entity has the required data for the message, false otherwise
   */
  @computed
  public get hasDataRequiredForMessage(): boolean {
    if (!this.entity?.kpiWelcomeResponse) {
      return true // no_ehr_connection requires no additional tokens
    }
    const kpiWelcomeResponse = this.entity.kpiWelcomeResponse

    switch (kpiWelcomeResponse.messageType) {
      case 'no_ehr_connection':
        return true

      case 'highest_claim':
        return (
          !!kpiWelcomeResponse.data.highestClaim?.claimId &&
          !!kpiWelcomeResponse.data.highestClaim?.claimAmount
        )

      case 'services_denial':
        return (
          !!kpiWelcomeResponse.data.mostDeniedService?.serviceCode &&
          !!kpiWelcomeResponse.data.mostDeniedService?.count
        )

      case 'highest_service':
        return (
          !!kpiWelcomeResponse.data.highestService?.claimId &&
          !!kpiWelcomeResponse.data.highestService?.procedureCode &&
          !!kpiWelcomeResponse.data.highestService?.potentialAmount
        )

      case 'high_confidence_claims':
        return !!kpiWelcomeResponse.data.highConfidenceClaims?.count

      default: {
        const _: never = kpiWelcomeResponse
        return false
      }
    }
  }

  /**
   * Returns the tokens for the message description. Coalesces undefined values to safe defaults. Ideally check hasDataRequiredForMessage before using this.
   */
  @computed
  public get messageDescriptionTokens(): MessageDescriptionTokens {
    const baseTokens = {
      userNameFirst: this.stores.userStore.userNameFirst,
      userNameLast: this.stores.userStore.userNameLast,
      userFullName: this.stores.userStore.userFullName
    }

    if (!this.entity?.kpiWelcomeResponse) {
      // Default to NO_EHR_CONNECTION when no response data is available
      return {
        ...baseTokens,
        messageType: 'no_ehr_connection'
      }
    }

    const kpiWelcomeResponse = this.entity.kpiWelcomeResponse

    switch (kpiWelcomeResponse.messageType) {
      case 'no_ehr_connection':
        return {
          ...baseTokens,
          messageType: 'no_ehr_connection'
        }

      case 'highest_claim':
        return {
          ...baseTokens,
          messageType: 'highest_claim',
          claimId:
            kpiWelcomeResponse.data.highestClaim?.claimId ??
            WELCOME_WIDGET_UNDEFINED_DISPLAY,
          claimAmount: kpiWelcomeResponse.data.highestClaim?.claimAmount ?? 0
        }
      case 'services_denial':
        return {
          ...baseTokens,
          messageType: 'services_denial',
          serviceCode:
            kpiWelcomeResponse.data.mostDeniedService?.serviceCode ??
            WELCOME_WIDGET_UNDEFINED_DISPLAY,
          count: kpiWelcomeResponse.data.mostDeniedService?.count ?? 0
        }

      case 'highest_service':
        return {
          ...baseTokens,
          messageType: 'highest_service',
          claimId:
            kpiWelcomeResponse.data.highestService?.claimId ??
            WELCOME_WIDGET_UNDEFINED_DISPLAY,
          procedureCode:
            kpiWelcomeResponse.data.highestService?.procedureCode ??
            WELCOME_WIDGET_UNDEFINED_DISPLAY,
          potentialAmount:
            kpiWelcomeResponse.data.highestService?.potentialAmount ?? 0
        }

      case 'high_confidence_claims':
        return {
          ...baseTokens,
          messageType: 'high_confidence_claims',
          count: kpiWelcomeResponse.data.highConfidenceClaims?.count ?? 0
        }

      default: {
        // Exhaustive check - this should never happen, but if it does, we want typescript to catch it
        const _exhaustiveCheck: never = kpiWelcomeResponse
        return {
          ...baseTokens,
          messageType: 'no_ehr_connection'
        }
      }
    }
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */

  /**
   * Creates the request body for the KPI API
   */
  protected _createRequest(): DashboardDomain.DashboardWelcomeKpiGetRequest {
    const organizationIds = ensureArray(this.stores.organizationsStore.ids)

    const request: DashboardDomain.DashboardWelcomeKpiGetRequest = {
      dateRange: this.stores.dashboardStore.dateRangeForStorage,
      organizationIds
    }

    return request
  }

  /**
   * Fetches the widget data from the API
   */
  protected async _fetchWidgetData(
    request: DashboardDomain.DashboardWelcomeKpiGetRequest
  ): Promise<WelcomeKPIResponseEntity> {
    return await this.stores.dashboardStore.loadWelcomeData(request)
  }

  /**
   * Creates the EHR connection button action
   */
  private _createEhrConnectionButton(i18n: i18n): DashboardAction[] {
    const action: DashboardButtonAction = 'add_an_ehr_connection'
    const label = this._getButtonLabel(i18n, action)

    if (!label) {
      this.logger.error(`Cannot find a button label translation for ${action}`)
      return []
    }

    return [
      {
        key: action,
        variant: 'outline',
        subVariant: 'primary',
        href: '/ehr-connection',
        label: label,
        iconAfterType: ArrowRightIcon,
        testidKey:
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .buttonActions.addEhrConnection
      }
    ]
  }

  /**
   * Creates the go to claim button action
   */
  private _createGoToClaimButton(
    i18n: i18n,
    claimId: string
  ): DashboardAction[] {
    const action: DashboardButtonAction = 'go_to_claim'
    const label = this._getButtonLabel(i18n, action)

    if (!label) {
      this.logger.error(`Cannot find a button label translation for ${action}`)
      return []
    }

    const href = this.rootStore.router.buildLocation(
      getClaimDetailLocationByFlags(claimId, this.stores.rbacStore)
    ).href

    return [
      {
        key: action,
        variant: 'outline',
        subVariant: 'primary',
        href,
        label: label,
        iconAfterType: ArrowRightIcon,
        testidKey:
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .buttonActions.goToClaim
      }
    ]
  }

  /**
   * Creates the view claims button action for the high_confidence_claims scenario.
   * Navigates to the Claims tab pre-filtered to services with confidence_score >= 0.8,
   * matching the same threshold used to compute the count shown in the message.
   */
  private _createViewHighConfidenceClaimsButton(i18n: i18n): DashboardAction[] {
    const action: DashboardButtonAction = 'view_claims'
    const label = this._getButtonLabel(i18n, action)

    if (!label) {
      this.logger.error(`Cannot find a button label translation for ${action}`)
      return []
    }

    const href = this.rootStore.router.buildLocation(
      getClaimFlowHighConfidenceClaimsLocation(this.stores.rbacStore)
    ).href

    return [
      {
        key: action,
        variant: 'outline',
        subVariant: 'primary',
        href,
        label,
        iconAfterType: ArrowRightIcon,
        testidKey:
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .buttonActions.viewClaims
      }
    ]
  }

  /**
   * Creates the view claims button action
   */
  private _createViewClaimsButton(i18n: i18n): DashboardAction[] {
    const action: DashboardButtonAction = 'view_claims'
    const label = this._getButtonLabel(i18n, action)

    if (!label) {
      this.logger.error(`Cannot find a button label translation for ${action}`)
      return []
    }

    const href = this.rootStore.router.buildLocation(
      getClaimFlowEntryLocation()
    ).href

    return [
      {
        key: action,
        variant: 'outline',
        subVariant: 'primary',
        href: href,
        label: label,
        iconAfterType: ArrowRightIcon,
        testidKey:
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .buttonActions.viewClaims
      }
    ]
  }

  /**
   * Creates the view services button action for the services_denial scenario.
   * Navigates to the Services tab pre-filtered by the CARC denial code shown in the message.
   */
  private _createViewServicesButton(i18n: i18n): DashboardAction[] {
    const action: DashboardButtonAction = 'view_services'
    const label = this._getButtonLabel(i18n, action)

    if (!label) {
      this.logger.error(`Cannot find a button label translation for ${action}`)
      return []
    }

    const carcCode = this.entity?.mostDeniedServiceData?.serviceCode
    if (!carcCode) {
      this.logger.error(
        'Cannot build view services button: missing serviceCode'
      )
      return []
    }

    const href = this.rootStore.router.buildLocation(
      getClaimFlowServicesDenialDrilldownLocation(
        carcCode,
        this.stores.rbacStore
      )
    ).href

    return [
      {
        key: action,
        variant: 'outline',
        subVariant: 'primary',
        href,
        label,
        iconAfterType: ArrowRightIcon,
        testidKey:
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .buttonActions.viewServices
      }
    ]
  }

  /**
   * Retrieves the button label for a given action
   */
  private _getButtonLabel(
    i18n: i18n,
    action: DashboardButtonAction
  ): string | undefined {
    const labelOverrideKey = `${this.messageTranslationNS}.buttons.${action}`
    const labelDefaultKey = `${this.translationNS}.messages.default.buttons.${action}`
    const labelKey = i18n.exists(labelOverrideKey)
      ? labelOverrideKey
      : labelDefaultKey

    if (i18n.exists(labelKey)) {
      return i18n.t(labelKey)
    }

    return undefined
  }

  /**
   * Static Methods
   */
}
