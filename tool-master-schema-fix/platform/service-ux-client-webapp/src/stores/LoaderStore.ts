import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

type LoaderErrorMetadataKey =
  | 'cause'
  | 'isFetchClientError'
  | 'response'
  | 'status'
  | 'type'

const LOADER_ERROR_METADATA_KEYS: LoaderErrorMetadataKey[] = [
  'cause',
  'isFetchClientError',
  'response',
  'status',
  'type'
]

function isLoaderErrorRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeLoaderError(error: Error | unknown | null): Error | null {
  if (error === null) {
    return null
  }

  if (error instanceof Error) {
    return error
  }

  const message =
    isLoaderErrorRecord(error) &&
    'message' in error &&
    typeof error.message === 'string'
      ? error.message
      : String(error)

  const normalizedError = new Error(message)

  if (
    isLoaderErrorRecord(error) &&
    'name' in error &&
    typeof error.name === 'string'
  ) {
    normalizedError.name = error.name
  }

  if (isLoaderErrorRecord(error)) {
    for (const key of LOADER_ERROR_METADATA_KEYS) {
      if (key in error) {
        Object.assign(normalizedError, { [key]: error[key] })
      }
    }
  }

  return normalizedError
}

/**
 * LoaderStore - A reusable store for managing loading and error states
 *
 * This store provides a consistent pattern for handling async operations across the application.
 * It exposes observable booleans for loading and error states, along with error details.
 *
 * Usage:
 * ```typescript
 * class MyStore {
 *   loader = new LoaderStore(this.rootStore)
 *
 *   async fetchData() {
 *     this.loader.setLoading(true)
 *     try {
 *       const data = await api.fetch()
 *       this.loader.setLoading(false)
 *     } catch (error) {
 *       this.loader.setError(error)
 *     }
 *   }
 * }
 * ```
 */
export class LoaderStore extends BaseStore {
  @observable private $isLoading: boolean = false
  @observable private $isError: boolean = false
  @observable private $error: Error | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets the error state
   */
  @computed
  get isError(): boolean {
    return this.$isError
  }

  /**
   * Gets the error object
   */
  @computed
  get error(): Error | null {
    return this.$error
  }

  /**
   * Actions
   */

  /**
   * Sets the loading state
   */
  @action
  setIsLoading(loading: boolean): void {
    if (this.$isLoading === loading) return
    this.$isLoading = loading
    // Clear error state when starting a new load
    if (loading) {
      this.$isError = false
      this.$error = null
    }
  }

  /**
   * Sets the error state
   */
  @action
  setError(error: Error | unknown | null): void {
    const finalError = normalizeLoaderError(error)

    this.$error = finalError
    this.$isError = finalError !== null
    this.$isLoading = false

    return
  }

  /**
   * Clears both loading and error states
   */
  @action
  reset(): void {
    this.$isLoading = false
    this.$isError = false
    this.$error = null
  }
}
