import { makeObservable } from 'mobx'
import {
  extractDistinctValues,
  extractTypedSearchFields
} from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  ContractChargeFieldMapping,
  ContractDomain,
  ContractStandardChargeFieldsMetadata
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_CHARGES_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractChargeColDef,
  ContractChargeColumnField,
  ContractChargeFilterKey,
  ContractStandardChargesUrlState,
  SortableChargeColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  isContractChargeSortableField,
  processContractChargeColumnDefinitions
} from '@/src/stores/ContractChargesStoreHelpers'
import { DrawerStore } from '@/src/stores/DrawerStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ContractChargeEditFormData } from '@/src/stores/StandardChargeDetailStore.types'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  buildPaginatedFilterOptions,
  type DataGridFilterConfig,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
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
   */
  static processColumnDefinitions(
    columnDefs: ContractChargeColDef[],
    t: UseTypedI18n['t']
  ): ContractChargeColDef[] {
    return processContractChargeColumnDefinitions(columnDefs, t)
  }

  /**
   * Constructs a new ContractChargesStore instance for a specific contract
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
      // Typed/scoped search: charge amount columns are matched exactly when the
      // term parses as a number (e.g. "$1,200").
      typedSearch: extractTypedSearchFields(
        ContractStandardChargeFieldsMetadata
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.ariaLabel'
      ),
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: t(
          'routes.truePay.contractDetails.contractId.standardCharges.emptyState.title'
        )
      }
    }

    super(rootStore, config)

    this._contractId = contractId

    // Initialize drawer store for contract charges view
    const baseChargesPath = rootStore.router.buildLocation({
      to: '/true-pay/contract-details/$contractId/standard-charges',
      params: { contractId }
    }).href

    this.drawerStore = new DrawerStore<ContractChargeEntity>(rootStore, {
      type: 'drawer',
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
      searchExtraAlternatives: this.searchExtraAlternatives,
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
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total charges"
    return this.tPlural('routes.truePay.recordCount.totalCharges', { count })
  }

  /**
   * Fetches distinct charge field values for contract-scoped name filters.
   */
  private static async _fetchDistinctChargeFieldOptions(
    rootStore: RootStore,
    contractId: string,
    field: string,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      selectedFilters: {},
      fieldMapping: ContractChargeFieldMapping,
      distinctFields: [field],
      advancedFilters: searchTerm
        ? [
            {
              field,
              operator: 'contains',
              value: searchTerm
            }
          ]
        : undefined
    })

    const response =
      await rootStore.environment.contractsRestService.getContractCharges(
        { id: contractId },
        queryParams
      )

    const values = extractDistinctValues(response, field)

    return buildPaginatedFilterOptions(
      values,
      response.metadata.pagination?.hasMore ?? false,
      resolveFilterOptionsTotalCount(response.metadata.pagination)
    )
  }

  /**
   * Static Methods
   */

  /**
   * Creates filter configurations for the contract charges grid
   * Does not include payer or contract filters since this is for a specific contract context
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
        fetchOptions: async (searchTerm: string, page?: number) => {
          return ContractChargesStore._fetchDistinctChargeFieldOptions(
            rootStore,
            contractId,
            'code',
            searchTerm,
            page
          )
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
        fetchOptions: async (searchTerm: string, page?: number) => {
          return ContractChargesStore._fetchDistinctChargeFieldOptions(
            rootStore,
            contractId,
            'description',
            searchTerm,
            page
          )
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
          return ContractChargesStore._fetchDistinctChargeFieldOptions(
            rootStore,
            contractId,
            'standard_charge_algorithm',
            searchTerm
          )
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
          return ContractChargesStore._fetchDistinctChargeFieldOptions(
            rootStore,
            contractId,
            'modifiers',
            searchTerm
          )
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
          return ContractChargesStore._fetchDistinctChargeFieldOptions(
            rootStore,
            contractId,
            'drug_unit_of_measurement',
            searchTerm
          )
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
