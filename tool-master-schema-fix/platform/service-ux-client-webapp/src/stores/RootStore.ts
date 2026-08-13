import type { RegisteredRouter } from '@tanstack/react-router'
import { computed, makeObservable } from 'mobx'
import { SiteMode } from '@/src/enums/SiteMode'
import type { Environment } from '@/src/environment/createEnvironment'
import { AccountsStore } from '@/src/stores/AccountsStore'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import { AuthMethodStatusStore } from '@/src/stores/AuthMethodStatusStore'
import { BreadcrumbStore } from '@/src/stores/BreadcrumbStore'
import { ClaimDetailsStore } from '@/src/stores/ClaimDetailsStore'
import { ClaimFlowClaimDetailsRouteStore } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { ClaimFlowClaimsV2Store } from '@/src/stores/ClaimFlowClaimsV2Store'
import { ClaimFlowEncountersV2Store } from '@/src/stores/ClaimFlowEncountersV2Store'
import { ClaimFlowServicesV2Store } from '@/src/stores/ClaimFlowServicesV2Store'
import { ClaimFlowStore } from '@/src/stores/ClaimFlowStore'
import { ClaimFlowStoreV2 } from '@/src/stores/ClaimFlowStoreV2'
import { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'
import { ContractsStore } from '@/src/stores/ContractsStore'
import { DashboardStore } from '@/src/stores/DashboardStore'
import { DataPollerStore } from '@/src/stores/DataPollerStore'
import { DebugStore } from '@/src/stores/DebugStore'
import { DeleteConfirmationStore } from '@/src/stores/DeleteConfirmationStore'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'
import { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { setGlobalUserStore } from '@/src/stores/getUserStore'
import { InviteUsersStore } from '@/src/stores/InviteUsersStore'
import { MagicLinkSettingsStore } from '@/src/stores/MagicLinkSettingsStore'
import { MicrosoftAuthStore } from '@/src/stores/MicrosoftAuthStore'
import { OrganizationsStore } from '@/src/stores/OrganizationsStore'
import { PayersStore } from '@/src/stores/PayersStore'
import { RbacStore } from '@/src/stores/RbacStore'
import { SamlConfigurationStore } from '@/src/stores/SamlConfigurationStore'
import { SamlIdentityProviderStore } from '@/src/stores/SamlIdentityProviderStore'
import { SecuritySettingsStore } from '@/src/stores/SecuritySettingsStore'
import { SidebarStore } from '@/src/stores/SidebarStore'
import {
  StandardChargeDetailStore,
  type StandardChargeDetailStoreOptions
} from '@/src/stores/StandardChargeDetailStore'
import { TopClaimsStore } from '@/src/stores/TopClaimsStore'
import type { Stores } from '@/src/stores/types'
import { UIHelpers } from '@/src/stores/UIHelpers'
import { UserStore } from '@/src/stores/UserStore'
import type { I18nHelpers } from '../libs/i18n/i18nHelpers'

/**
 * Root store instantiating all top-level stores.
 */
export class RootStore<TEnvironment extends Environment = Environment> {
  private _stores: Stores<TEnvironment> | null = null
  private _environment: TEnvironment | null = null
  readonly ui: UIHelpers

  constructor(environment: TEnvironment) {
    this._environment = environment

    this.ui = new UIHelpers(this)
    this._instantiateStores()

    makeObservable(this)
  }

  /**
   * Return true if the stores have been instantiated.
   * Needed for earlier reactions created in constructors of stores.
   */
  get isStoresInitialized(): boolean {
    return this._stores !== null
  }

  /**
   * Return top-level stores.
   */
  get stores(): Stores<TEnvironment> {
    if (!this._stores) {
      throw new Error('Stores has not been instantiated')
    }

    return this._stores
  }

  /**
   * Return the environment.
   */
  get environment(): TEnvironment {
    if (!this._environment) {
      throw new Error('Environment not found')
    }

    return this._environment
  }

  /**
   * Shorthand to access the router.
   */
  get router(): RegisteredRouter {
    return this.environment.router
  }

  /**
   * Shorthand to access the router's navigate method.
   */
  get navigate(): RegisteredRouter['navigate'] {
    return this.environment.router.navigate
  }

  /**
   * Shorthand to access i18n helpers.
   */
  get i18nHelpers(): I18nHelpers {
    return this.environment.i18n.i18nHelpers
  }

  /**
   * Factory method to create a StandardChargeDetailStore
   * Simplifies creating ephemeral detail stores in route components
   */
  createStandardChargeDetailStore(
    options: StandardChargeDetailStoreOptions
  ): StandardChargeDetailStore {
    return new StandardChargeDetailStore(this, options)
  }

  /**
   * Shorthand to access the logger.
   */
  get logger() {
    return this.environment.logger
  }

  /**
   * Returns the current site mode for legacy compatibility.
   * Main app now uses API 503 redirects as the onboarding trigger,
   * so authenticated states are always treated as normal mode.
   */
  @computed
  get siteMode(): SiteMode {
    const { userStore } = this.stores

    if (!this.isStoresInitialized || userStore.isLoading) {
      return SiteMode.UNDETERMINED
    }

    return SiteMode.NORMAL
  }

  /** Private */

  /**
   * Instantiate all top-level stores.
   */
  private _instantiateStores() {
    this._stores = {
      rootStore: this,
      accountsStore: new AccountsStore(this),
      allStandardChargesStore: new AllStandardChargesStore(this),
      authMethodStatusStore: new AuthMethodStatusStore(this),
      breadcrumbStore: new BreadcrumbStore(this),
      claimDetailsStore: new ClaimDetailsStore(this),
      claimFlowClaimDetailsRouteStore: new ClaimFlowClaimDetailsRouteStore(
        this
      ),
      claimFlowClaimsV2Store: new ClaimFlowClaimsV2Store(this),
      claimFlowEncountersV2Store: new ClaimFlowEncountersV2Store(this),
      claimFlowServicesV2Store: new ClaimFlowServicesV2Store(this),
      claimFlowStore: new ClaimFlowStore(this),
      claimFlowStoreV2: new ClaimFlowStoreV2(this),
      contractsCreateStore: new ContractsCreateStore(this),
      contractsStore: new ContractsStore(this),
      dashboardStore: new DashboardStore(this),
      dataPollerStore: new DataPollerStore(this),
      debugStore: new DebugStore(this),
      deleteConfirmationStore: new DeleteConfirmationStore(this),
      drawerStore: new DrawerStore(this, {
        type: 'drawer'
      }),
      ehrConnectionStore: new EhrConnectionStore(this),
      emailDigestStore: new EmailDigestStore(this),
      inviteUsersStore: new InviteUsersStore(this),
      magicLinkSettingsStore: new MagicLinkSettingsStore(this),
      microsoftAuthStore: new MicrosoftAuthStore(this),
      organizationsStore: new OrganizationsStore(this),
      payersStore: new PayersStore(this),
      rbacStore: new RbacStore(this),
      securitySettingsStore: new SecuritySettingsStore(this),
      samlConfigurationStore: new SamlConfigurationStore(this),
      samlIdentityProviderStore: new SamlIdentityProviderStore(this),
      sidebarStore: new SidebarStore(this),
      topClaimsStore: new TopClaimsStore(this),
      userStore: new UserStore(this)
    }

    // Set global user store for use in non-React contexts (like RestService)
    setGlobalUserStore(this._stores.userStore)
  }
}
