import {
  ContractDomain,
  ContractProvisionFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_PROVISIONS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractProvisionColDef,
  ContractProvisionColumnField,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState,
  SortableProvisionColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { ContractProvisionResponseEntity } from '@/src/entities/ContractProvisionResponseEntity'
import type { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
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
const DEFAULT_FILTER_VISIBILITY: Record<ContractProvisionFilterKey, boolean> = {
  id: false,
  payer: false,
  plan: true,
  description: false,
  contractId: false
}

/**
 * Store for managing contract provisions table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractProvisionsStore extends BaseDataGridStore<
  ContractProvisionEntity,
  ContractProvisionColumnField,
  SortableProvisionColumn,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = CONTRACT_PROVISIONS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractProvisionsStore.SORT_COLUMNS)[number] {
    return ContractProvisionsStore.SORT_COLUMNS.includes(
      field as (typeof ContractProvisionsStore.SORT_COLUMNS)[number]
    )
  }
  private readonly _contractId: string

  /**
   * Constructs a new ContractProvisionsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractProvisionEntity,
      ContractProvisionFilterKey
    > = {
      gridName: 'contractProvisions',
      rowModelType: 'serverSide', // Use server-side row model for filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contract-provisions',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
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
      filterConfigs: ContractProvisionsStore._createFilterConfigs(
        rootStore,
        contractId
      ),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.provisions.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.provisions.search.ariaLabel'
      ),
      getRowId: (params: { data: ContractProvisionEntity }) => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId
  }

  /**
   * Public Methods
   */

  /**
   * Creates a new contract provision
   * @param entity - The new provision entity containing form data
   * @returns The created provision entity
   * @throws Error if API call fails
   */
  async createProvision(
    entity: NewContractProvisionEntity
  ): Promise<ContractProvisionEntity> {
    const payload = entity.toPayload()

    try {
      // Call the API to create the provision
      const response =
        await this.environment.contractsRestService.createContractProvision(
          payload
        )

      // Refresh the grid to show the new provision
      await this.refreshGrid()

      // Show success toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.provisions.messages.createSuccess'
        ),
        description: this.t(
          'routes.truePay.contractDetails.contractId.provisions.messages.createDescription'
        ),
        variant: 'success'
      })

      // Return the created provision wrapped in an entity
      const { ContractProvisionEntity } = await import(
        '@/src/entities/ContractProvisionEntity'
      )
      return new ContractProvisionEntity(response)
    } catch (error) {
      // Show error toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.provisions.messages.createError'
        ),
        description:
          error instanceof Error
            ? error.message
            : this.t(
                'routes.truePay.contractDetails.contractId.provisions.messages.createErrorDescription'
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
  ): Promise<{ rows: ContractProvisionEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractProvisionFieldMapping
    })

    // Fetch provisions from the backend with query params
    const response =
      await this.environment.contractsRestService.getContractProvisions(
        {
          id: this._contractId
        },
        queryParams
      )

    const responseEntity = new ContractProvisionResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.provisions,
      totalRows
    }
  }

  /**
   * Overrides the record count label to use "provisions" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.rootStore.i18nHelpers.tPlural(
        'components.dataGrid.recordCount.results',
        { count }
      )
    }

    // When not filtered, use "total provisions"
    return this.rootStore.i18nHelpers.tPlural(
      'routes.truePay.recordCount.totalProvisions',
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
   * Creates filter configurations for the contract provisions grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig<ContractProvisionFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.provisions.filters'

    return [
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
          ContractDomain.validators.ContractPlanTypeEnumSchema.options.map(
            value => ({
              label: value,
              value
            })
          )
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
          // Fetch distinct descriptions using the distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'description')
          queryParams.append('size', '100')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }

          const response =
            await rootStore.environment.contractsRestService.getContractProvisionsDistinctValues(
              { id: contractId },
              queryParams
            )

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
    columnDefs: ContractProvisionColDef[],
    t: UseTypedI18n['t']
  ): ContractProvisionColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractProvisionsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contractDetails.contractId.provisions.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }
}
