import { action, computed, makeObservable, observable } from 'mobx'

/**
 * LoaderStore - A reusable store for managing loading and error states
 *
 * This store provides a consistent pattern for handling async operations across the application.
 * It exposes observable booleans for loading and error states, along with error details.
 *
 * @example
 * ```typescript
 * class MyStore {
 *   loader = new LoaderStore()
 *
 *   async fetchData() {
 *     this.loader.setLoading(true)
 *     try {
 *       const data = await api.fetch()
 *       this.loader.setLoading(false)
 *     } catch (error) {
 *       this.loader.setError(error as Error)
 *     }
 *   }
 * }
 * ```
 */
export class LoaderStore {
  @observable private $isLoading: boolean = false
  @observable private $isError: boolean = false
  @observable private $error: Error | null = null

  constructor() {
    makeObservable(this)
  }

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
  setError(error: Error | null): void {
    this.$error = error
    this.$isError = error !== null
    this.$isLoading = false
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
