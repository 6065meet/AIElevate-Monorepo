import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from './GridStore/BaseDataGridStore'

/**
 * Storage key prefix for persisting ContractChargesStore filter state in localStorage
 */
const FILTER_STORAGE_KEY_PREFIX = 'contractCharges_filterState'

/**
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY = {
  codeType: true,
  code: true
}

/**
 * Store for managing contract standard charges table data, filters, and state
 * Each instance is tied to a specific contract ID
 */
export class ContractChargesStore extends BaseDataGridStore<ContractChargeEntity> {
  private readonly _contractId: string

  /**
   * Constructs a new ContractChargesStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<ContractChargeEntity> = {
      gridName: 'contractCharges',
      filterStorageKey: `${FILTER_STORAGE_KEY_PREFIX}_${contractId}`,
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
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
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    // Map AG Grid's sort model to API parameters
    let sort: { field: string; order: 'asc' | 'desc' } | undefined

    if (this.sortModel) {
      sort = {
        field: this.sortModel.colId,
        order: this.sortModel.sort
      }
    }

    // Apply legacy filters (codeType and code) if they are selected
    // Note: The merged API doesn't support the advanced chargeFilters yet
    const codeTypeFilter = this.selectedFilters.codeType?.[0]
    const codeFilter = this.selectedFilters.code?.[0]

    const response =
      await this.environment.contractsRestService.getContractCharges({
        id: this._contractId,
        paging: {
          type: 'limit-offset',
          limit: pageSize,
          offset: startRow
        },
        search: this.searchInput || undefined,
        sort,
        codeType: codeTypeFilter as ContractDomain.CodeTypeEnum | undefined,
        code: codeFilter
      })

    const responseEntity = new ContractChargeResponseEntity(response)

    return {
      rows: responseEntity.charges,
      totalRows: responseEntity.totalCount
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
   * Private Methods
   */

  /**
   * Creates filter configurations for the contract charges grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.standardCharges.filters'

    return [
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
        staticOptions: ContractDomain.validators.CodeTypeEnumSchema.options.map(
          codeType => ({
            label: codeType,
            value: codeType
          })
        )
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
          try {
            const response =
              await rootStore.environment.contractsRestService.getContractChargeFilterOptions(
                {
                  id: contractId,
                  field: 'code',
                  search: searchTerm,
                  limit: 50
                }
              )
            return response.options.map(option => ({
              label: option,
              value: option
            }))
          } catch (error) {
            rootStore.environment.logger.error(
              'Error fetching code filter options:',
              error
            )
            return []
          }
        }
      }
      // TODO: Add back additional filters when API supports them
      // The merged API from feature/truepay-mw-api-modifications only supports
      // code and codeType filters. Additional filters (contractedRate, estimatedAmount,
      // plan, description) can be added once the API is updated to support them.
    ]
  }

  /**
   * Static Methods
   */
}
