import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src-onboarding/stores/BaseStore'
import type { RootStore } from '@/src-onboarding/stores/RootStore'

/** Supported loading lifecycle states. */
export type LoadingState = 'pending' | 'idle' | 'loading' | 'success' | 'error'

/**
 * Read-only flags projection used by merged flags helper.
 */
export interface MergedFlagsStore {
  readonly state: LoadingState
  readonly isPending: boolean
  readonly idle: boolean
  readonly isLoading: boolean
  readonly isError: boolean
  readonly isSuccess: boolean
  readonly errorMessage: string | null
}

/**
 * Merges multiple flag stores into a single read-only OR-composed view.
 */
export function mergeFlags(...flagsStores: FlagsStore[]): MergedFlagsStore {
  return {
    get state(): LoadingState {
      if (flagsStores.some(f => f.isLoading)) return 'loading'
      if (flagsStores.some(f => f.isError)) return 'error'
      if (flagsStores.some(f => f.isSuccess)) return 'success'
      if (flagsStores.some(f => f.isIdle)) return 'idle'
      return 'pending'
    },
    get isPending(): boolean {
      return flagsStores.every(f => f.isPending)
    },
    get idle(): boolean {
      return flagsStores.every(f => f.isIdle || f.isPending)
    },
    get isLoading(): boolean {
      return flagsStores.some(f => f.isLoading)
    },
    get isError(): boolean {
      return flagsStores.some(f => f.isError)
    },
    get isSuccess(): boolean {
      return flagsStores.every(f => f.isSuccess)
    },
    get errorMessage(): string | null {
      return (
        flagsStores.find(f => f.errorMessage !== null)?.errorMessage ?? null
      )
    }
  }
}

/**
 * Store that manages loading and error state for async operations, providing
 */
export class FlagsStore extends BaseStore {
  private $state = observable.box<LoadingState>('pending')
  private $errorMessage = observable.box<string | null>(null)

  /**
   * Creates a new loading store.  Flags start in the `pending` state and
   * transition through `loading` → `success` / `error`.  They never return
   * to `pending` — that state is reserved for the very first load.
   */
  constructor(rootStore: RootStore) {
    super(rootStore)

    makeObservable(this)
  }

  /**
   * Resets the store back to the idle state.
   */
  reset(): void {
    this._setIdle()
  }

  /**
   * Marks the store as loading.
   */
  startLoading(): void {
    this._setLoading()
  }

  /**
   * Marks the store as failed and records an optional error message.
   */
  fail(message?: string): void {
    this._setError(message ?? null)
  }

  /**
   * Marks the store as successful and clears any error message.
   */
  success(): void {
    this._setSuccess()
  }

  /**
   * Debug method to log the current state and error message of the store.
   */
  __debug(): void {
    this.logger.info('FlagsStore __debug called', {
      state: this.$state.get(),
      errorMessage: this.$errorMessage.get()
    })
  }

  /**
   * Computed
   */

  /**
   * Returns the current loading state.
   */
  @computed
  get state(): LoadingState {
    return this.$state.get()
  }

  /**
   * Returns whether the store has never been loaded yet.
   */
  @computed
  get isPending(): boolean {
    return this.$state.get() === 'pending'
  }

  /**
   * Returns whether no async operation is currently running.
   */
  @computed
  get isIdle(): boolean {
    return this.$state.get() === 'idle'
  }

  /**
   * Returns whether an async operation is currently in progress.
   */
  @computed
  get isLoading(): boolean {
    return this.$state.get() === 'loading'
  }

  /**
   * Return true if idle or loading state.
   */
  @computed
  get isIdleOrLoading(): boolean {
    return this.isPending || this.isIdle || this.isLoading
  }

  /**
   * Returns whether the last async operation ended with an error.
   */
  @computed
  get isError(): boolean {
    return this.$state.get() === 'error'
  }

  /**
   * Returns whether the last async operation completed successfully.
   */
  @computed
  get isSuccess(): boolean {
    return this.$state.get() === 'success'
  }

  /**
   * Returns the current error message.
   */
  @computed
  get errorMessage(): string | null {
    return this._getErrorMessage(this.$errorMessage.get())
  }

  /**
   * Actions
   */

  /**
   * Sets the store back to the idle state.
   */
  @action
  private _setIdle(): void {
    this.$state.set('idle')
    this.$errorMessage.set(null)
  }

  /**
   * Sets the store to the loading state.
   */
  @action
  private _setLoading(): void {
    this.$state.set('loading')
    this.$errorMessage.set(null)
  }

  /**
   * Sets the store to the error state.
   */
  @action
  private _setError(message: string | null): void {
    this.$state.set('error')
    this.$errorMessage.set(message)
  }

  /**
   * Sets the store to the success state.
   */
  @action
  private _setSuccess(): void {
    this.$state.set('success')
    this.$errorMessage.set(null)
  }

  /**
   * Normalizes unknown thrown values into an error message, or null when absent.
   */
  private _getErrorMessage(error: unknown): string | null {
    if (error === null || error === undefined) {
      return null
    }

    if (error instanceof Error) {
      return error.message
    }

    return String(error)
  }
}
