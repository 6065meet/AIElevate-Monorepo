import axios from 'axios'
import { makeObservable } from 'mobx'
import { match } from 'ts-pattern'
import type {
  DataGridState,
  UserPreferencesDomain
} from '@/library-common-resources/validators/domains/UserPreferences'
import {
  ALL_STANDARD_CHARGES_ALL_COLUMNS,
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
 * @template TSortableColumnId - Union type of sortable column IDs (default: string)
 * @template TFilterKey - Union type of filter keys (default: string)
 * @template TColumnId - Union type of all column IDs (default: string)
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
   * Saves the DataGridState state
   *
   * @param state - The DataGridState state to save
   */
  async saveDataGridState(
    state: DataGridState<TSortableColumnId, TFilterKey, TColumnId>
  ): Promise<void> {
    if (!this._options.preferenceName) {
      return
    }

    // Filter columnState and columnOrder to only include valid columns from schema
    const validColumns = this.getValidColumnIds()

    let filteredState = state
    if (validColumns) {
      filteredState = {
        ...state,
        columnState: state.columnState
          ? (Object.fromEntries(
              Object.entries(state.columnState).filter(([colId]) =>
                validColumns.has(colId as TColumnId)
              )
            ) as typeof state.columnState)
          : state.columnState,
        columnOrder: state.columnOrder
          ? state.columnOrder.filter(colId => validColumns.has(colId))
          : state.columnOrder
      }
    }

    try {
      await this.stores.userStore.setPreference({
        name: this._options.preferenceName,
        value: filteredState
      })
    } catch (error) {
      this.logger.error('Failed to save DataGridState:', error)
    }
  }

  /**
   * Retrieves the data grid state
   *
   * @returns The saved data grid state, or null if none exists
   */
  async getDataGridState(): Promise<DataGridState<
    TSortableColumnId,
    TFilterKey,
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

      // TypeScript narrowing: response.value is from the discriminated union
      // The persisted loose schema uses string for sortModel.colId
      // We need to widen TSortableColumnId to accept the persisted string value
      return response.value as DataGridState<
        TSortableColumnId,
        TFilterKey,
        TColumnId
      >
    } catch (error) {
      // 404 is expected when preference doesn't exist (e.g., first time on page)
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        this.logger.log(
          '[UserPreferenceStore] DataGridState not found (404) - this is expected if no preference has been saved yet.'
        )
      } else {
        // Log unexpected errors for debugging
        this.logger.error(
          '[UserPreferenceStore] Failed to get DataGridState:',
          error
        )
      }
      return null
    }
  }

  /**
   * Deletes the DataGridState preference
   *
   * @returns Promise that resolves when the preference is deleted
   */
  async deleteDataGridState(): Promise<void> {
    if (!this._options.preferenceName) {
      return
    }

    try {
      await this.stores.userStore.deletePreference(this._options.preferenceName)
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
   *
   * @returns Set of valid column IDs, or null if no preference name is configured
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
        'grid-filter-state-email-digest-reports',
        () => EMAIL_DIGEST_REPORTS_ALL_COLUMNS
      )
      .with(
        'grid-filter-state-email-digest-schedulers',
        () => EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS
      )
      .with('grid-filter-state-payers', () => PAYERS_ALL_COLUMNS)
      .exhaustive()

    // Cache and return the result
    this._validColumnIdsCache = new Set(validColumns as unknown as TColumnId[])
    return this._validColumnIdsCache
  }
}
