import { makeObservable } from 'mobx'
import {
  ContractChargeFieldMapping,
  ContractDomain
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_CHARGES_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractChargeColDef,
  ContractChargeColumnField,
  ContractChargeFilterKey,
  ContractStandardChargesUrlState,
  SortableChargeColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { DEFAULT_FILTER_VISIBILITY } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractChargeEditFormData } from '@/src/stores/ContractChargeEditFormStore'
import {
  isContractChargeSortableField,
  processContractChargeColumnDefinitions
} from '@/src/stores/ContractChargesStoreHelpers'
import { DrawerStore } from '@/src/stores/DrawerStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from './GridStore'

/**
 * Re-export for backward compatibility
 */
export type { ContractChargeEditFormData }

/**
 * Store for managing contract standard charges table data, filters, and state
 * Each instance is tied to a specific contract ID
 */
export class ContractChargesStore extends BaseDataGridStore<
  ContractChargeEntity,
  ContractChargeColumnField,
  SortableChargeColumn,
  ContractChargeFilterKey,
  ContractStandardChargesUrlState
> {
  private readonly _contractId: string

  public readonly drawerStore: DrawerStore<ContractChargeEntity>

  /**
   * Valid sortable columns (client-side sorting only)
   * Note: Backend no longer supports server-side sorting
   */
  static readonly SORT_COLUMNS = CONTRACT_CHARGES_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable (static version)
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractChargesStore.SORT_COLUMNS)[number] {
    return isContractChargeSortableField(field)
  }

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema (from metadata)
   *   - Always uses metadata unless explicitly set to false
   * - headerName: Auto-generated from field using translation key pattern
   *   routes.truePay.contractDetails.contractId.standardCharges.columns.{field}
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractChargeColDef[],
    t: UseTypedI18n['t']
  ): ContractChargeColDef[] {
    return processContractChargeColumnDefinitions(columnDefs, t)
  }

  /**
   * Constructs a new ContractChargesStore instance for a specific contract
   * @param rootStore - Root store instance
   * @param contractId - Contract ID
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractChargeEntity,
      ContractChargeFilterKey,
      ContractStandardChargesUrlState
    > = {
      gridName: 'contractCharges',
      rowModelType: 'serverSide', // Use server-side row model for filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contract-charges',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          codeType: 'codeType',
          plan: 'plan',
          code: 'codes',
          description: 'description',
          methodology: 'methodology',
          setting: 'setting',
          modifiers: 'modifiers',
          contractedRate: 'contractedRate',
          estimatedAmount: 'estimatedAmount',
          grossCharge: 'grossCharge',
          discountedCash: 'discountedCash',
          minimumCharge: 'minimumCharge',
          maximumCharge: 'maximumCharge',
          standardChargePercentage: 'standardChargePercentage',
          standardChargeAlgorithm: 'standardChargeAlgorithm',
          drugUnitOfMeasurement: 'drugUnitOfMeasurement',
          drugTypeOfMeasurement: 'drugTypeOfMeasurement'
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
      filterConfigs: ContractChargesStore._createFilterConfigs(
        rootStore,
        contractId
      ),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.ariaLabel'
      ),
      getRowId: params => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId

    // Initialize drawer store for contract charges view
    const baseChargesPath = rootStore.router.buildLocation({
      to: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES,
      params: { contractId }
    }).href

    this.drawerStore = new DrawerStore<ContractChargeEntity>(rootStore, {
      type: 'drawer',
      defaultWidth: 'xs',
      closeRoute: baseChargesPath
    })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows for the grid
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractChargeFieldMapping
    })

    // Fetch charges from the backend with query params
    const response =
      await this.environment.contractsRestService.getContractCharges(
        {
          id: this._contractId
        },
        queryParams
      )

    const responseEntity = new ContractChargeResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.charges,
      totalRows
    }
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
   * Gets the list of sortable columns
   */
  get sortableColumns(): readonly (typeof ContractChargesStore.SORT_COLUMNS)[number][] {
    return ContractChargesStore.SORT_COLUMNS
  }

  /**
   * Actions
   */

  // No actions needed - all state management handled by BaseDataGridStore

  /**
   * Private Methods
   */

  /**
   * Overrides the record count label to use "charges" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.rootStore.i18nHelpers.tPlural(
        'components.dataGrid.recordCount.results',
        { count }
      )
    }

    // When not filtered, use "total charges"
    return this.rootStore.i18nHelpers.tPlural(
      'routes.truePay.recordCount.totalCharges',
      { count }
    )
  }

  /**
   * Static Methods
   */

  /**
   * Creates filter configurations for the contract charges grid
   * Does not include payer or contract filters since this is for a specific contract context
   * @param rootStore - Root store instance for accessing services and i18n
   * @param contractId - Contract ID for this specific contract's charges
   */
  protected static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig<ContractChargeFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.standardCharges.filters'

    const filters: DataGridFilterConfig<ContractChargeFilterKey>[] = [
      {
        filterKey: 'methodology',
        lang: {
          placeholder: t(`${basePath}.methodology.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.methodology.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.methodology.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.methodology.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractMethodologyEnumSchema.options
            .map(methodology => ({
              label: methodology,
              value: methodology
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'codeType',
        lang: {
          placeholder: t(`${basePath}.codeType.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.codeType.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.codeType.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.codeType.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractCodeTypeEnumSchema.options
            .map(codeType => ({
              label: codeType,
              value: codeType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'code',
        lang: {
          placeholder: t(`${basePath}.code.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.code.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.code.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.code.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'code')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct codes from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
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
        filterKey: 'description',
        lang: {
          placeholder: t(`${basePath}.description.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.description.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.description.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.description.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'description')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct descriptions from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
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
        filterKey: 'contractedRate',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.contractedRate.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.contractedRate.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.contractedRate.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.contractedRate.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'estimatedAmount',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.estimatedAmount.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.estimatedAmount.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.estimatedAmount.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.estimatedAmount.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'plan',
        lang: {
          placeholder: t(`${basePath}.plan.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.plan.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.plan.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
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
        filterKey: 'grossCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.grossCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.grossCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.grossCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.grossCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'discountedCash',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.discountedCash.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.discountedCash.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.discountedCash.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.discountedCash.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'minimumCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.minimumCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.minimumCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.minimumCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.minimumCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'maximumCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.maximumCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.maximumCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.maximumCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.maximumCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'standardChargePercentage',
        filterType: 'percentageRange',
        lang: {
          placeholder: t(`${basePath}.standardChargePercentage.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.standardChargePercentage.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.standardChargePercentage.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.standardChargePercentage.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'standardChargeAlgorithm',
        lang: {
          placeholder: t(`${basePath}.standardChargeAlgorithm.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.standardChargeAlgorithm.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.standardChargeAlgorithm.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.standardChargeAlgorithm.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'standard_charge_algorithm')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct algorithms from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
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
        filterKey: 'setting',
        lang: {
          placeholder: t(`${basePath}.setting.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.setting.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.setting.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.setting.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractSettingEnumSchema.options
            .map(setting => ({
              label: setting,
              value: setting
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'modifiers',
        lang: {
          placeholder: t(`${basePath}.modifiers.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.modifiers.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.modifiers.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.modifiers.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'modifiers')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct modifiers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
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
        filterKey: 'drugUnitOfMeasurement',
        lang: {
          placeholder: t(`${basePath}.drugUnitOfMeasurement.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.drugUnitOfMeasurement.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.drugUnitOfMeasurement.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.drugUnitOfMeasurement.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'drug_unit_of_measurement')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct drug units from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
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
        filterKey: 'drugTypeOfMeasurement',
        lang: {
          placeholder: t(`${basePath}.drugTypeOfMeasurement.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.drugTypeOfMeasurement.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.drugTypeOfMeasurement.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.drugTypeOfMeasurement.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractDrugTypeOfMeasurementEnumSchema.unwrap()
            .def.options.map(option => option.value)
            .filter(
              (value): value is Exclude<typeof value, null> => value !== null
            )
            .map(drugType => ({
              label: drugType,
              value: drugType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      }
    ]

    return filters
  }
}
