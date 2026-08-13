import {
  createEnvironment,
  type WebEnvironment
} from '@/web/environment/createEnvironment'
import { SecretsStore } from '@/web/stores/SecretsStore'
import { ToastStore } from '@/web/stores/ToastStore'

/**
 * Root store wiring web environment and feature stores.
 */
export class RootStore {
  readonly environment: WebEnvironment
  readonly secretsStore: SecretsStore
  readonly toastStore: ToastStore

  /**
   * Creates a root store bound to an environment.
   */
  constructor(environment: WebEnvironment) {
    this.environment = environment
    this.secretsStore = new SecretsStore(environment)
    this.toastStore = new ToastStore()
  }
}

/**
 * Factory creating the default application root store.
 */
export function createRootStore() {
  const environment = createEnvironment()
  return new RootStore(environment)
}
