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
  code: true,
  payer: true,
  contractedRate: false,
  estimatedAmount: false,
  plan: false,
  description: false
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
      filterConfigs: ContractChargesStore._createFilterConfigs(rootStore),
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
    const response =
      await this.environment.contractsRestService.getContractCharges({
        id: this._contractId,
        paging: {
          type: 'limit-offset',
          limit: pageSize,
          offset: startRow
        }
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
    rootStore: RootStore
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
        }
        // TODO: Add fetchOptions when API is ready
      },
      {
        filterKey: 'payer',
        lang: {
          placeholder: t(`${basePath}.payer.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.payer.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.payer.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.payer.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
        // TODO: Add fetchOptions when API is ready
      },
      {
        filterKey: 'contractedRate',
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
        // TODO: Add fetchOptions when API is ready
      },
      {
        filterKey: 'estimatedAmount',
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
        // TODO: Add fetchOptions when API is ready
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
        }
        // TODO: Add fetchOptions when API is ready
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
        }
        // TODO: Add fetchOptions when API is ready
      }
    ]
  }

  /**
   * Static Methods
   */
}
