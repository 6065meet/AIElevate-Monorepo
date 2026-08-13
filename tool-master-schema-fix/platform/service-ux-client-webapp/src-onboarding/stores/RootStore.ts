import { makeObservable } from 'mobx'
import type { NavigateFunction } from 'react-router-dom'
import type { Environment } from '@/src-onboarding/environment/createEnvironment'
import type { OnboardingRoute } from '@/src-onboarding/routes/router'
import { AuthStore } from '@/src-onboarding/stores/AuthStore'
import { DatastoreStore } from '@/src-onboarding/stores/DatastoreStore'
import { ProductSetupStore } from '@/src-onboarding/stores/ProductSetupStore'

type OnboardingNavigateFn = (options: {
  to: OnboardingRoute
  replace?: boolean
}) => void

/**
 * Registry of onboarding stores.
 */
export interface Stores {
  rootStore: RootStore
  authStore: AuthStore
  productSetupStore: ProductSetupStore
  datastoreStore: DatastoreStore
}

/**
 * Root store for onboarding SPA.
 */
export class RootStore {
  private _environment: Environment
  private _stores: Stores

  private _navigateFn: OnboardingNavigateFn | null = null
  private _currentRoute: OnboardingRoute | null = null

  /**
   * Creates a new onboarding root store and child stores.
   */
  constructor(environment: Environment) {
    this._environment = environment
    const productSetupStore = new ProductSetupStore(this)
    const datastoreStore = new DatastoreStore(this)

    this._stores = {
      rootStore: this,
      authStore: new AuthStore(this),
      productSetupStore,
      datastoreStore
    }

    makeObservable(this)
  }

  /**
   * Sets the navigation function for the root store, allowing stores to perform navigation actions.
   */
  setNavigateFn(navigateFn: NavigateFunction): void {
    this._navigateFn = options => {
      navigateFn(options.to, {
        replace: options.replace
      })
    }
  }

  /**
   * Sets the currently active onboarding route.
   */
  setCurrentRoute(route: OnboardingRoute): void {
    this._currentRoute = route
  }

  /**
   * Navigates to a specified path using the stored navigation function.
   */
  navigate(to: OnboardingRoute, options = { replace: false }): null {
    if (!this._navigateFn) {
      throw new Error('Navigate function is not set in RootStore.')
    }

    if (this._currentRoute === to) {
      this.logger.debug('Skipping redirect to current route', to)
      return null
    }

    this.logger.debug('Redirecting to', to)

    this._navigateFn({ to, replace: options.replace })

    return null
  }

  /**
   * Computed
   */

  /**
   * Returns the logger from the onboarding environment.
   */
  get logger() {
    return this._environment.logger
  }

  /**
   * Returns onboarding environment.
   */
  get environment(): Environment {
    return this._environment
  }

  /**
   * Returns onboarding stores.
   */
  get stores(): Stores {
    return this._stores
  }
}
