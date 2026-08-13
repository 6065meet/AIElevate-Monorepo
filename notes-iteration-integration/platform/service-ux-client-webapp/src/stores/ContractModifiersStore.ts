import {
  ContractDomain,
  ContractModifierFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_MODIFIERS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractModifierColDef,
  ContractModifierColumnField,
  ContractModifierFilterKey,
  ContractModifiersUrlState,
  SortableModifierColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute/schemas'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { ContractModifierResponseEntity } from '@/src/entities/ContractModifierResponseEntity'
import type { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig,
  type FilterLanguageContext
} from './GridStore'

/**
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY: Record<ContractModifierFilterKey, boolean> = {
  id: false,
  modifier: false,
  modifierDescription: false,
  licenseNumber: true,
  payer: false,
  plan: true,
  description: false,
  contractId: false
}

/**
 * Store for managing contract modifiers table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractModifiersStore extends BaseDataGridStore<
  ContractModifierEntity,
  ContractModifierColumnField,
  SortableModifierColumn,
  ContractModifierFilterKey,
  ContractModifiersUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = CONTRACT_MODIFIERS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractModifiersStore.SORT_COLUMNS)[number] {
    return ContractModifiersStore.SORT_COLUMNS.includes(
      field as (typeof ContractModifiersStore.SORT_COLUMNS)[number]
    )
  }
  private readonly _contractId: string

  /**
   * Constructs a new ContractModifiersStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractModifierEntity,
      ContractModifierFilterKey
    > = {
      gridName: 'contractModifiers',
      rowModelType: 'serverSide', // Use server-side row model for filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contract-modifiers',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          modifier: 'modifier',
          licenseNumber: 'licenseNumber',
          plan: 'plan',
          description: 'description'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => {
        // Column definitions will be created dynamically with translations
        // This is a placeholder that returns empty array
        // Actual columns are created in the component with translations
        return []
      },
      filterConfigs: ContractModifiersStore._createFilterConfigs(
        rootStore,
        contractId
      ),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.modifiers.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.modifiers.search.ariaLabel'
      ),
      getRowId: (params: { data: ContractModifierEntity }) => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId
  }

  /**
   * Public Methods
   */

  /**
   * Creates a new contract modifier
   * @param entity - The new modifier entity containing form data
   * @returns The created modifier entity
   * @throws Error if validation fails or API call fails
   */
  async createModifier(
    entity: NewContractModifierEntity
  ): Promise<ContractModifierEntity> {
    if (!entity.isValid) {
      throw new Error('Invalid modifier data')
    }

    const payload = entity.toPayload()

    try {
      // Call the API to create the modifier
      const response =
        await this.environment.contractsRestService.createContractModifier(
          payload
        )

      // Refresh the grid to show the new modifier
      await this.refreshGrid()

      // Show success toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createSuccess'
        ),
        description: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createDescription'
        ),
        variant: 'success'
      })

      // Return the created modifier wrapped in an entity
      const { ContractModifierEntity } = await import(
        '@/src/entities/ContractModifierEntity'
      )
      return new ContractModifierEntity(response)
    } catch (error) {
      // Show error toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createError'
        ),
        description:
          error instanceof Error
            ? error.message
            : this.t(
                'routes.truePay.contractDetails.contractId.modifiers.messages.createErrorDescription'
              ),
        variant: 'destructive'
      })
      throw error
    }
  }

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractModifierEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractModifierFieldMapping
    })

    // Fetch modifiers from the backend with query params
    const response =
      await this.environment.contractsRestService.getContractModifiers(
        {
          id: this._contractId
        },
        queryParams
      )

    const responseEntity = new ContractModifierResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.modifiers,
      totalRows
    }
  }

  /**
   * Overrides the record count label to use "modifiers" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.rootStore.i18nHelpers.tPlural(
        'components.dataGrid.recordCount.results',
        { count }
      )
    }

    // When not filtered, use "total modifiers"
    return this.rootStore.i18nHelpers.tPlural(
      'routes.truePay.recordCount.totalModifiers',
      { count }
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   */
  get contractId(): string {
    return this._contractId
  }

  /**
   * Private Methods
   */

  /**
   * Creates filter configurations for the contract modifiers grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig<ContractModifierFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.modifiers.filters'

    return [
      {
        filterKey: 'modifier',
        lang: {
          placeholder: t(`${basePath}.modifier.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.modifier.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifier.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifier.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'modifier_code')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct modifiers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'licenseNumber',
        lang: {
          placeholder: t(`${basePath}.licenseNumber.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.licenseNumber.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.licenseNumber.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.licenseNumber.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'license_number')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct license numbers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'plan',
        lang: {
          placeholder: t(`${basePath}.plan.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.plan.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractPlanTypeEnumSchema.options
            .map(planType => ({
              label: planType,
              value: planType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'description',
        lang: {
          placeholder: t(`${basePath}.description.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.description.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'payer_modifier_description')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct descriptions from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      }
    ]
  }

  /**
   * Static Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractModifierColDef[],
    t: UseTypedI18n['t']
  ): ContractModifierColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractModifiersStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contractDetails.contractId.modifiers.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }
}
