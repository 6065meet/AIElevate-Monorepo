import { makeObservable } from 'mobx'
import { match } from 'ts-pattern'
import { isFetchClientError } from '@/library-common-resources/http'
import type {
  PersistedDataGridState,
  UserPreferencesDomain
} from '@/library-common-resources/validators/domains/UserPreferences'
import {
  ACCOUNTS_ALL_COLUMNS,
  ALL_STANDARD_CHARGES_ALL_COLUMNS,
  CLAIM_FLOW_V2_CLAIM_FILES_ALL_COLUMNS,
  CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS,
  CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS,
  CONTRACT_CHARGES_ALL_COLUMNS,
  CONTRACT_MODIFIERS_ALL_COLUMNS,
  CONTRACT_PROVISIONS_ALL_COLUMNS,
  CONTRACTS_ALL_COLUMNS,
  EHR_CONNECTION_ALL_COLUMNS,
  EMAIL_DIGEST_REPORTS_ALL_COLUMNS,
  EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS,
  PAYERS_ALL_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Type representing valid grid preference names from the discriminated union
 */
export type GridPreferenceName = Extract<
  UserPreferencesDomain.ParsedUserPreference,
  { name: `grid-filter-state-${string}` }
>['name']

/**
 * Type guard narrowing an unknown value to a plain string-keyed record
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Serializes a value with object keys in a stable order so that two structurally
 * equal states always produce the same string, regardless of key insertion order
 * (the server round-trip does not preserve it). Array order is significant and is
 * left untouched.
 */
function canonicalStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(',')}]`
  }

  if (!isRecord(value)) {
    return JSON.stringify(value) ?? 'undefined'
  }

  const entries = Object.entries(value)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(
      ([key, entryValue]) =>
        `${JSON.stringify(key)}:${canonicalStringify(entryValue)}`
    )

  return `{${entries.join(',')}}`
}

/**
 * Configuration for the BaseDataGridUserPreferenceStore
 */
export interface BaseDataGridUserPreferenceStoreConfig {
  /**
   * The user preference name for storing filter state
   * Must be one of the valid grid preference names from the schema
   * If not provided, no state will be persisted
   */
  preferenceName?: GridPreferenceName
}

/**
 * Base class for managing data grid user preferences with async persistence
 *
 * This store manages the storage of grid state (filters, sorting, etc.)
 * using the user preferences REST service.
 *
 * All methods are async to support API-based persistence.
 *
 * Generic over the sortable column ID, filter key, and column ID unions of the
 * grid it persists state for (all default to string).
 */
export class BaseDataGridUserPreferenceStore<
  TSortableColumnId extends string = string,
  TFilterKey extends string = string,
  TColumnId extends string = string
> extends BaseStore<BaseDataGridUserPreferenceStoreConfig> {
  /**
   * Cache for valid column IDs to avoid repeated schema introspection
   * Since the schema is static at runtime, we can cache this result
   */
  private _validColumnIdsCache: Set<TColumnId> | null | undefined = undefined

  /**
   * Canonical signature of the state currently believed to be on the server,
   * set from the last successful load or save. Used to drop no-op writes.
   *
   * Callers persist a fixed snapshot (filter visibility, sort, columns, panel
   * state) on every grid state change, including ones that touch none of it —
   * most notably applying a filter *value*, which is URL-only and never part of
   * this payload. Without this guard each such change issues an identical PUT.
   *
   * Null means "unknown" (nothing loaded or saved yet), which always saves.
   */
  private _lastSavedStateSignature: string | null = null

  /**
   * Constructs a new BaseDataGridUserPreferenceStore instance
   */
  constructor(
    rootStore: RootStore,
    config: BaseDataGridUserPreferenceStoreConfig
  ) {
    super(rootStore, config)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Saves the persisted grid preference state
   */
  async saveDataGridState(
    state: PersistedDataGridState<TSortableColumnId, TColumnId>
  ): Promise<void> {
    if (!this._options.preferenceName) {
      return
    }

    // Filter columnState and columnOrder to only include valid columns from schema
    const validColumns = this.getValidColumnIds()

    let filteredState = state
    if (validColumns) {
      // Widen the set so string colIds from Object.entries can be checked
      // without casting each key back to TColumnId (method bivariance makes
      // this assignment safe, and .has() only reads).
      const validColumnIds: ReadonlySet<string> = validColumns

      filteredState = {
        ...state,
        columnState: state.columnState
          ? // Object.entries/fromEntries widen keys to string, so TypeScript
            // cannot see that filtering by validColumnIds preserves the original
            // TColumnId-keyed shape; the filter only removes entries.
            (Object.fromEntries(
              Object.entries(state.columnState).filter(([colId]) =>
                validColumnIds.has(colId)
              )
            ) as typeof state.columnState)
          : state.columnState,
        columnOrder: state.columnOrder
          ? state.columnOrder.filter(colId => validColumns.has(colId))
          : state.columnOrder
      }
    }

    // Drop writes that would not change anything server-side. Grid state saves
    // are triggered by changes that are not part of this payload (applying a
    // filter value, for one), so without this every such change issues an
    // identical PUT.
    const signature = canonicalStringify(filteredState)
    if (signature === this._lastSavedStateSignature) {
      return
    }

    try {
      await this.stores.userStore.setPreference({
        name: this._options.preferenceName,
        value: filteredState
      })
      this._lastSavedStateSignature = signature
    } catch (error) {
      // Leave the signature alone: the server did not accept this state, so the
      // next attempt must not be suppressed as a no-op.
      this.logger.error('Failed to save persisted grid preferences:', error)
    }
  }

  /**
   * Retrieves the persisted grid preference state, or null if none exists
   */
  async getDataGridState(): Promise<PersistedDataGridState<
    TSortableColumnId,
    TColumnId
  > | null> {
    if (!this._options.preferenceName) {
      return null
    }

    try {
      const response = await this.stores.userStore.getOnePreference(
        this._options.preferenceName
      )

      if (!response) {
        return null
      }

      // Baseline for no-op save suppression: this is what the server holds, so
      // a save of the same state is redundant. Signed from the raw stored value
      // rather than the column-filtered one, so a save that would prune columns
      // no longer in the schema still goes through.
      this._lastSavedStateSignature = canonicalStringify(response.value)

      // TypeScript narrowing: response.value is from the discriminated union
      // The persisted loose schema uses string for sortModel.colId
      // We need to widen TSortableColumnId to accept the persisted string value
      return response.value as PersistedDataGridState<
        TSortableColumnId,
        TColumnId
      >
    } catch (error) {
      // 404 is expected when preference doesn't exist (e.g., first time on page)
      if (isFetchClientError(error) && error.response?.status === 404) {
        this.logger.log(
          '[UserPreferenceStore] Persisted grid preferences not found (404) - this is expected if no preference has been saved yet.'
        )
        return null
      }

      // Any other failure (5xx, network) must NOT read as "no preference":
      // callers would fall back to defaults and the next save would overwrite
      // the user's persisted state with them. Let callers see the failure.
      this.logger.error(
        '[UserPreferenceStore] Failed to get persisted grid preferences:',
        error
      )
      throw error
    }
  }

  /**
   * Deletes the DataGridState preference
   */
  async deleteDataGridState(): Promise<void> {
    if (!this._options.preferenceName) {
      return
    }

    try {
      await this.stores.userStore.deletePreference(this._options.preferenceName)

      // Nothing on the server anymore, so the next save must not be suppressed.
      this._lastSavedStateSignature = null
    } catch (error) {
      this.logger.error(
        'Failed to delete DataGridState:',
        this._options.preferenceName,
        error
      )
      throw error
    }
  }

  /**
   * Gets the set of valid column IDs for this grid's preference schema
   * Used to filter columnState and columnOrder before persisting
   *
   * Uses a direct mapping approach for performance - the column arrays are statically
   * defined and imported from the schema, avoiding expensive runtime introspection.
   * Results are cached since schemas are static at runtime.
   * Returns null if no preference name is configured.
   */
  getValidColumnIds(): Set<TColumnId> | null {
    if (!this._options.preferenceName) {
      return null
    }

    // Return cached result if available
    if (this._validColumnIdsCache !== undefined) {
      return this._validColumnIdsCache
    }

    // Direct mapping of preference names to their column arrays
    // ts-pattern provides compile-time exhaustive checking
    const validColumns = match(this._options.preferenceName)
      .with('grid-filter-state-contracts', () => CONTRACTS_ALL_COLUMNS)
      .with(
        'grid-filter-state-contract-charges',
        () => CONTRACT_CHARGES_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-all-standard-charges',
        () => ALL_STANDARD_CHARGES_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-claim-flow-v2-claims',
        () => CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-claim-flow-v2-encounter-claims',
        () => CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-claim-flow-v2-encounters',
        () => CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-claim-flow-v2-services',
        () => CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-claim-flow-v2-claim-files',
        () => CLAIM_FLOW_V2_CLAIM_FILES_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-contract-modifiers',
        () => CONTRACT_MODIFIERS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-contract-provisions',
        () => CONTRACT_PROVISIONS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-ehr-connection',
        () => EHR_CONNECTION_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-ehr-connection-v1',
        () => EHR_CONNECTION_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-ehr-connection-v2',
        () => EHR_CONNECTION_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-email-digest-reports',
        () => EMAIL_DIGEST_REPORTS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-email-digest-schedulers',
        () => EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS
      )
      .with('grid-filter-state-payers', () => PAYERS_ALL_COLUMNS)
      .with('grid-filter-state-accounts', () => ACCOUNTS_ALL_COLUMNS)
      .exhaustive()

    // Cache and return the result.
    // The schema's per-preference column literal arrays cannot be correlated
    // with the TColumnId type parameter at the type level (the generic is not
    // tied to preferenceName), so a double cast through unknown is required;
    // callers instantiate TColumnId to match the configured preference.
    this._validColumnIdsCache = new Set(validColumns as unknown as TColumnId[])
    return this._validColumnIdsCache
  }

  /**
   * Computed Properties
   */

  /**
   * Actions
   */

  /**
   * Private Methods
   */
}
