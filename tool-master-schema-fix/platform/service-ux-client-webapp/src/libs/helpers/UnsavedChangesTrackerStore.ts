import { action, makeObservable, observable } from 'mobx'

/**
 * A generic helper class for tracking unsaved changes in any mobx store.
 * Uses composition to provide unsaved changes detection functionality.
 * Uses efficient hash-based comparison for optimal performance.
 */
export class UnsavedChangesTrackerStore<T extends Record<string, unknown>> {
  @observable private $lastSavedHash: string | null = null

  constructor() {
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Check if the current state differs from the saved state
   */
  hasUnsavedChanges(currentState: T): boolean {
    if (this.$lastSavedHash === null) return false

    const currentHash = this._generateStateHash(currentState)

    return currentHash !== this.$lastSavedHash
  }

  /**
   * Get the last saved hash (for testing or debugging)
   */
  getLastSavedHash(): string | null {
    return this.$lastSavedHash
  }

  /**
   * Computed Properties
   */

  /**
   * Actions
   */

  /**
   * Save the current state as the baseline for comparison
   */
  @action
  saveCurrentState(currentState: T): void {
    this.$lastSavedHash = this._generateStateHash(currentState)
  }

  /**
   * Reset the tracker (useful for cleanup)
   */
  @action
  reset(): void {
    this.$lastSavedHash = null
  }

  /**
   * Private Methods
   */

  /**
   * Generate a hash from a state object for efficient comparison
   */
  private _generateStateHash(obj: T): string {
    // Helper to serialize Dates and nested objects
    function serialize(val: unknown): unknown {
      if (val instanceof Date) return val.toISOString()
      if (Array.isArray(val)) return val.map(serialize)

      if (val && typeof val === 'object') {
        // Assertion required: typeof narrowing only proves `object`, but keyed
        // access needs a string-indexed record — which any non-null, non-array
        // object satisfies at runtime.
        const record = val as Record<string, unknown>
        const o: Record<string, unknown> = {}

        for (const k of Object.keys(record)) {
          const value = record[k]

          if (typeof value !== 'function' && value !== undefined) {
            o[k] = serialize(value)
          }
        }

        return o
      }

      return val
    }

    // Collect all own, enumerable, non-function, non-undefined fields
    const state: Record<string, unknown> = {}

    for (const key of Object.keys(obj)) {
      const value = obj[key]

      if (typeof value !== 'function' && value !== undefined) {
        state[key] = serialize(value)
      }
    }

    const json = JSON.stringify(state)
    let hash = 0
    let i: number
    let chr: number

    for (i = 0; i < json.length; i++) {
      chr = json.charCodeAt(i)
      hash = (hash << 5) - hash + chr
      hash |= 0
    }

    return hash.toString()
  }
}
