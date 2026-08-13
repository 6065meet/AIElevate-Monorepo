import type { RegisteredRouter } from '@tanstack/react-router'
import { computed, makeObservable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { SiteMode } from '@/src/enums/SiteMode'
import type { Environment } from '@/src/environment/createEnvironment'
import { AccountsStore } from '@/src/stores/AccountsStore'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import { AuthMethodStatusStore } from '@/src/stores/AuthMethodStatusStore'
import { BreadcrumbStore } from '@/src/stores/BreadcrumbStore'
import { ClaimDetailsStore } from '@/src/stores/ClaimDetailsStore'
import { ClaimFlowStore } from '@/src/stores/ClaimFlowStore'
import { ClaimFlowStoreV2 } from '@/src/stores/ClaimFlowStoreV2'
import { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'
import { ContractsStore } from '@/src/stores/ContractsStore'
import { DashboardStore } from '@/src/stores/DashboardStore'
import { DataPollerStore } from '@/src/stores/DataPollerStore'
import { DatastoreConnectionStore } from '@/src/stores/DatastoreConnectionStore'
import { DebugStore } from '@/src/stores/DebugStore'
import { DeleteConfirmationStore } from '@/src/stores/DeleteConfirmationStore'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'
import { EhrConnectionStoreLegacy } from '@/src/stores/EhrConnectionStoreLegacy'
import { EhrLegacyModeStore } from '@/src/stores/EhrLegacyModeStore'
import { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { setGlobalUserStore } from '@/src/stores/getUserStore'
import { InviteUsersStore } from '@/src/stores/InviteUsersStore'
import { MagicLinkSettingsStore } from '@/src/stores/MagicLinkSettingsStore'
import { MicrosoftAuthStore } from '@/src/stores/MicrosoftAuthStore'
import { OnboardingStore } from '@/src/stores/OnboardingStore'
import { OrganizationsStore } from '@/src/stores/OrganizationsStore'
import { PayersStore } from '@/src/stores/PayersStore'
import { RbacStore } from '@/src/stores/RbacStore'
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
   * Determine and manage the current site mode.
   * Returns one of the following modes:
   * - 'undetermined': if stores are not initialized, user store is loading, or onboarding data hasn't loaded yet
   * - 'normal': if user is not authenticated, or onboarding is complete
   * - 'onboarding': if user is authenticated but onboarding is not complete
   * - 'reconnection': if in reconnection mode
   */
  @computed
  get siteMode(): SiteMode {
    const { onboardingStore, userStore } = this.stores

    // Undetermined IF:
    // If stores are not initialized
    // If user store is loading
    // If onboarding data hasn't been loaded yet
    if (
      !this.isStoresInitialized ||
      userStore.isLoading ||
      !isDefined(onboardingStore.onboardingSteps)
    ) {
      return SiteMode.UNDETERMINED
    }

    // If the user store is done loading and user is not authenticated, always return normal mode
    // (authentication flows handle this case separately)
    if (!userStore.isAuthenticated) {
      return SiteMode.NORMAL
    }

    // If in reconnection mode, return reconnection mode
    if (onboardingStore.isReconnectionMode) {
      return SiteMode.RECONNECTION
    }

    // If onboarding is not completed, return onboarding mode
    if (!onboardingStore.isFullyCompleted) {
      return SiteMode.ONBOARDING
    }

    // Otherwise, return normal mode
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
      claimFlowStore: new ClaimFlowStore(this),
      claimFlowStoreV2: new ClaimFlowStoreV2(this),
      contractsCreateStore: new ContractsCreateStore(this),
      contractsStore: new ContractsStore(this),
      dashboardStore: new DashboardStore(this),
      dataPollerStore: new DataPollerStore(this),
      datastoreConnectionStore: new DatastoreConnectionStore(this),
      debugStore: new DebugStore(this),
      deleteConfirmationStore: new DeleteConfirmationStore(this),
      drawerStore: new DrawerStore(this, {
        type: 'drawer'
      }),
      ehrConnectionStore: new EhrConnectionStore(this),
      // Legacy store supported until full migration to new EHR connection route is complete.
      ehrConnectionStoreLegacy: new EhrConnectionStoreLegacy(this),
      // The legacy mode store is just for being able to determine if legacy mode should show, depending on FF and URL param "legacy" - will remove after migration
      ehrLegacyModeStore: new EhrLegacyModeStore(this),
      emailDigestStore: new EmailDigestStore(this),
      inviteUsersStore: new InviteUsersStore(this),
      magicLinkSettingsStore: new MagicLinkSettingsStore(this),
      microsoftAuthStore: new MicrosoftAuthStore(this),
      onboardingStore: new OnboardingStore(this),
      organizationsStore: new OrganizationsStore(this),
      payersStore: new PayersStore(this),
      rbacStore: new RbacStore(this),
      securitySettingsStore: new SecuritySettingsStore(this),
      sidebarStore: new SidebarStore(this),
      topClaimsStore: new TopClaimsStore(this),
      userStore: new UserStore(this)
    }

    // Set global user store for use in non-React contexts (like RestService)
    setGlobalUserStore(this._stores.userStore)
  }
}
