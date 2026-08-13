import { action, computed, makeObservable, observable } from 'mobx'
import type {
  ClaimsV2DistinctField,
  ClaimsV2Domain
} from '@/library-common-resources/validators/domains/ClaimsV2'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_FILTER_VALUE
} from '@/src/components/routes/ClaimFlowRoute/constants'
import type {
  ClaimFlowClaimsV2ColDef,
  ClaimFlowClaimsV2ColumnField,
  ClaimFlowClaimsV2FilterKey,
  ClaimFlowClaimsV2UrlState,
  SortableClaimFlowClaimsV2Column
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimsTab.schemas'
import {
  buildPotentialRevenueFilterGroups,
  buildPotentialRevenueFilterOptions,
  CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { buildClaimFlowV2AppealStatusOptions } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import { CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DateOfServiceFilter'
import {
  buildDaysUntilDueFilterGroups,
  buildDaysUntilDueFilterOptions,
  CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import {
  buildDeniedServicesCountFilterGroups,
  buildDeniedServicesCountFilterOptions,
  CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DeniedServicesCountFilter'
import {
  buildServicesCountFilterGroups,
  buildServicesCountFilterOptions,
  CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServicesCountFilter'
import { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import type { GeneratedFileItem } from '@/src/entities/types'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  buildPaginatedFilterOptions,
  type DataGridFilterConfig,
  type FilterLanguageContext,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
} from './GridStore'

const TRANS_BASE = 'routes.claimFlow.2.tabs.claims' as const
const FILTERS_TRANS_BASE = `${TRANS_BASE}.filters` as const
const COLUMNS_TRANS_BASE = `${TRANS_BASE}.columns` as const
const CLAIM_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.id` as const
const ENCOUNTER_ID_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.encounterId` as const
const PATIENT_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.patientId` as const
const APPEAL_STATUS_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.appealStatus` as const
const PAYER_NAME_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.payerName` as const
const DENIAL_CODES_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.denialCodes` as const
const PATIENT_NAME_FILTER_TRANS_BASE =
  'routes.claimFlow.2.filters.patientName' as const
const LAST_UPDATED_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.lastUpdated` as const
const APPEAL_DEADLINE_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.appealDeadline` as const

/**
 * Store for the Claim Flow v2 claims grid.
 */
export class ClaimFlowClaimsV2Store extends BaseDataGridStore<
  ClaimFlowV2ClaimEntity,
  ClaimFlowClaimsV2ColumnField,
  SortableClaimFlowClaimsV2Column,
  ClaimFlowClaimsV2FilterKey,
  ClaimFlowClaimsV2UrlState
> {
  // Keep shared filter/search/column behavior aligned with ClaimFlowEncounterClaimsV2Store.
  // Encounter ID stays claims-list only because the encounter details claims grid
  // is already scoped to a single encounter.
  static readonly SORT_COLUMNS = CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS

  @observable private $ediForDownload: GeneratedFileItem | null = null
  @observable private $highConfidence: boolean = false

  /**
   * Constructs a new ClaimFlowClaimsV2Store instance.
   */
  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ClaimFlowV2ClaimEntity,
      ClaimFlowClaimsV2FilterKey,
      ClaimFlowClaimsV2UrlState
    > = {
      gridName: 'claimFlowV2Claims',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-claim-flow-v2-claims',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          id: 'claimIds',
          denialCodes: 'denialCodes',
          potentialAmount: 'potentialRevenueRanges',
          daysUntilDue: 'daysUntilDueRanges',
          deniedServicesCount: 'deniedServicesCountRanges',
          servicesCount: 'servicesCountRanges',
          encounterId: 'encounterIds',
          dateOfService: 'dateOfServices',
          appealDeadline: 'appealDeadlines',
          sourceModifiedAt: 'lastUpdatedDates',
          patientName: 'patientNames',
          patientId: 'patientIds',
          payerName: 'payerNames',
          appealStatus: 'appealStatuses'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => [],
      filterConfigs: [],
      searchPlaceholder: t(`${TRANS_BASE}.toolbar.search.placeholder` as const),
      searchAriaLabel: t(`${TRANS_BASE}.toolbar.search.ariaLabel` as const),
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: t(`${TRANS_BASE}.emptyState.title` as const)
      }
    }

    super(rootStore, config)

    this.setOptions({
      filterConfigs: this._createFilterConfigs()
    })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches claim rows for the current grid state.
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ClaimFlowV2ClaimEntity[]; totalRows: number }> {
    return this.fetchListParamsRows({
      startRow,
      pageSize,
      fetchPage: async pageStartRow => {
        const selectedFilters = { ...this.selectedFilters }
        delete selectedFilters.potentialAmount
        delete selectedFilters.daysUntilDue
        delete selectedFilters.deniedServicesCount
        delete selectedFilters.servicesCount
        // highConfidence is not in filterKeyToUrlKey (the URL stores it as a
        // boolean, not an array). Inject it as a filter expression here so the
        // backend receives filter[N]=high_confidence:eq:true and can replace it
        // with the nested confidence-score range query.
        if (this.$highConfidence) {
          selectedFilters.highConfidence = ['true']
        } else {
          delete selectedFilters.highConfidence
        }

        // buildListParamsQuery rejects empty strings as filter values (the
        // backend Zod schema requires a non-empty value after the operator).
        // Convert any stale empty-string unknown sentinel (from old bookmarks or
        // V1-style URL params) to the backend's own "(unknown)" sentinel which
        // ClaimsV2Service already handles correctly.
        if (selectedFilters.denialCodes) {
          selectedFilters.denialCodes = selectedFilters.denialCodes.map(code =>
            code === UNKNOWN_DENIAL_CODE_FILTER_VALUE
              ? UNKNOWN_DENIAL_CODE
              : code
          )
        }

        const filterGroups = [
          ...(buildPotentialRevenueFilterGroups(
            this.selectedFilters.potentialAmount
          ) ?? []),
          ...(buildDaysUntilDueFilterGroups(
            this.selectedFilters.daysUntilDue
          ) ?? []),
          ...(buildDeniedServicesCountFilterGroups(
            this.selectedFilters.deniedServicesCount
          ) ?? []),
          ...(buildServicesCountFilterGroups(
            this.selectedFilters.servicesCount
          ) ?? [])
        ]

        const response = await this.environment.claimsV2RestService.getClaims({
          startRow: pageStartRow,
          pageSize,
          searchText: this.searchInput,
          searchExtraAlternatives: this.searchExtraAlternatives,
          selectedFilters,
          sortModel: this.sortModel,
          filterGroups: filterGroups.length > 0 ? filterGroups : undefined,
          organizationIds: v2ListOrganizationIds(this.rootStore)
        })

        const validItems = response.data.filter(
          (item): item is ClaimsV2Domain.ClaimsV2ListItem =>
            item !== undefined && item !== null
        )

        return {
          rows: validItems.map(item =>
            ClaimFlowV2ClaimEntity.createEntity(item, { t: this.t })
          ),
          paginationMetadata: response.metadata.pagination
        }
      }
    })
  }

  /**
   * Updates the EDI file currently selected for download.
   */
  @action
  setEdiForDownload(edi: GeneratedFileItem | null): void {
    this.$ediForDownload = edi
  }

  /**
   * Enables or disables the high-confidence pre-filter.
   * When true, fetchRows injects a filter expression that the backend replaces
   * with a nested services.recommendation.confidence_score >= 0.8 range query.
   */
  @action
  setHighConfidence(value: boolean): void {
    this.$highConfidence = value
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the EDI file currently selected for download.
   */
  @computed
  get ediForDownload(): GeneratedFileItem | null {
    return this.$ediForDownload
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */

  /**
   * Builds shared picker language for simple static and distinct filters.
   */
  private _createSimpleFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof CLAIM_ID_FILTER_TRANS_BASE
      | typeof DENIAL_CODES_FILTER_TRANS_BASE
      | typeof ENCOUNTER_ID_FILTER_TRANS_BASE
      | typeof PATIENT_ID_FILTER_TRANS_BASE
      | typeof APPEAL_STATUS_FILTER_TRANS_BASE
      | typeof PAYER_NAME_FILTER_TRANS_BASE
      | typeof PATIENT_NAME_FILTER_TRANS_BASE
      | typeof CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
      | typeof CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
      | typeof CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
      | typeof CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
  }) {
    return {
      placeholder: this.t(`${basePath}.placeholder` as const),
      selectedCountLabel: ({ count }: FilterLanguageContext) =>
        this.t(`${basePath}.selectedCountLabel` as const, { count }),
      totalCountLabel: ({ count }: FilterLanguageContext) =>
        this.tPlural(`${basePath}.totalCountLabel` as const, { count }),
      activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
        this.tPlural(`${basePath}.activeFilterLabel` as const, {
          count,
          first: firstLabel ?? ''
        })
    }
  }

  /**
   * Builds date-range picker language for date filters.
   */
  private _createDateRangeFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH
      | typeof LAST_UPDATED_FILTER_TRANS_BASE
      | typeof APPEAL_DEADLINE_FILTER_TRANS_BASE
  }) {
    const label = this.t(`${basePath}.placeholder` as const)

    return {
      placeholder: label,
      selectedCountLabel: label,
      totalCountLabel: label,
      activeFilterLabel: label
    }
  }

  /**
   * Fetches distinct filter options for a claims field.
   */
  private async _fetchDistinctClaimFieldOptions(
    field: ClaimsV2DistinctField,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const response = await this.environment.claimsV2RestService.getClaims({
      startRow,
      pageSize,
      selectedFilters: {},
      distinctFields: [field],
      advancedFilters: searchTerm
        ? [
            {
              field,
              operator: 'contains',
              value: searchTerm
            }
          ]
        : undefined,
      organizationIds: v2ListOrganizationIds(this.rootStore)
    })

    const values = ClaimFlowClaimsV2Store._extractDistinctClaimFieldValues(
      response,
      field
    )

    return buildPaginatedFilterOptions(
      values,
      response.metadata.pagination?.hasMore ?? false,
      resolveFilterOptionsTotalCount(response.metadata.pagination)
    )
  }

  /**
   * Builds the grid filter configuration list.
   */
  private _createFilterConfigs(): DataGridFilterConfig<ClaimFlowClaimsV2FilterKey>[] {
    return [
      {
        filterKey: 'potentialAmount',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildPotentialRevenueFilterOptions().map(option => ({
          label: this.t(option.labelKey),
          value: option.value
        }))
      },
      {
        filterKey: 'daysUntilDue',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildDaysUntilDueFilterOptions().map(option => ({
          label: this.t(option.labelKey),
          value: option.value
        }))
      },
      {
        filterKey: 'deniedServicesCount',
        lang: this._createSimpleFilterLanguage({
          basePath:
            CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildDeniedServicesCountFilterOptions().map(option => ({
          label: this.t(option.labelKey),
          value: option.value
        }))
      },
      {
        filterKey: 'servicesCount',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildServicesCountFilterOptions().map(option => ({
          label: this.t(option.labelKey),
          value: option.value
        }))
      },
      {
        filterKey: 'payerName',
        lang: this._createSimpleFilterLanguage({
          basePath: PAYER_NAME_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctClaimFieldOptions('payer.name', searchTerm, page)
      },
      {
        filterKey: 'appealStatus',
        lang: this._createSimpleFilterLanguage({
          basePath: APPEAL_STATUS_FILTER_TRANS_BASE
        }),
        staticOptions: buildClaimFlowV2AppealStatusOptions(this.t)
      },
      {
        filterKey: 'dateOfService',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH
        })
      },
      {
        filterKey: 'appealDeadline',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: APPEAL_DEADLINE_FILTER_TRANS_BASE
        })
      },
      {
        filterKey: 'denialCodes',
        lang: this._createSimpleFilterLanguage({
          basePath: DENIAL_CODES_FILTER_TRANS_BASE
        }),
        // Options come straight from the distinct-values facet — the '(unknown)'
        // sentinel is a real stored value in denial_code_items.code, so it appears
        // here only when the data actually contains code-less denials (no pinning).
        fetchOptions: (searchTerm, page) =>
          this._fetchDistinctClaimFieldOptions(
            'denial_code_items.code',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'id',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctClaimFieldOptions('id', searchTerm, page)
      },
      {
        filterKey: 'encounterId',
        lang: this._createSimpleFilterLanguage({
          basePath: ENCOUNTER_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctClaimFieldOptions('encounter.id', searchTerm, page)
      },
      {
        filterKey: 'patientName',
        lang: this._createSimpleFilterLanguage({
          basePath: PATIENT_NAME_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctClaimFieldOptions(
            'patient_name_full',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'patientId',
        lang: this._createSimpleFilterLanguage({
          basePath: PATIENT_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctClaimFieldOptions('patient.id', searchTerm, page)
      },
      {
        filterKey: 'sourceModifiedAt',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: LAST_UPDATED_FILTER_TRANS_BASE
        })
      }
    ]
  }

  /**
   * Static Methods
   */

  /**
   * Determines whether a column field can be sorted by the claims grid.
   */
  static isSortableField(
    field: string
  ): field is (typeof ClaimFlowClaimsV2Store.SORT_COLUMNS)[number] {
    return ClaimFlowClaimsV2Store.SORT_COLUMNS.some(
      sortableField => sortableField === field
    )
  }

  /**
   * Applies sortable and translated header metadata to claims column definitions.
   */
  static processColumnDefinitions(
    columnDefs: ClaimFlowClaimsV2ColDef[],
    t: UseTypedI18n['t']
  ): ClaimFlowClaimsV2ColDef[] {
    const headerTranslationMap: Partial<
      Record<ClaimFlowClaimsV2ColumnField, TranslationKeysWithoutInterpolations>
    > = {
      id: `${COLUMNS_TRANS_BASE}.id` as const,
      denialCodes: `${COLUMNS_TRANS_BASE}.denialCodes` as const,
      encounterId: `${COLUMNS_TRANS_BASE}.encounterId` as const,
      payerName: `${COLUMNS_TRANS_BASE}.payerName` as const,
      dateOfService: `${COLUMNS_TRANS_BASE}.dateOfService` as const,
      appealDeadline: `${COLUMNS_TRANS_BASE}.appealDeadline` as const,
      daysUntilDue: `${COLUMNS_TRANS_BASE}.daysUntilDue` as const,
      potentialAmount: `${COLUMNS_TRANS_BASE}.potentialAmount` as const,
      appealStatus: `${COLUMNS_TRANS_BASE}.appealStatus` as const,
      deniedServicesCount: `${COLUMNS_TRANS_BASE}.deniedServicesCount` as const,
      servicesCount: `${COLUMNS_TRANS_BASE}.servicesCount` as const,
      sourceModifiedAt: `${COLUMNS_TRANS_BASE}.lastUpdated` as const,
      patientName: `${COLUMNS_TRANS_BASE}.patientName` as const,
      patientId: `${COLUMNS_TRANS_BASE}.patientId` as const,
      organizationName: `${COLUMNS_TRANS_BASE}.organizationName` as const
      // Hide Contract Name until feature is implemented
      // contractName: `${COLUMNS_TRANS_BASE}.contractName` as const
    }

    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId

        processed.sortable = fieldId
          ? ClaimFlowClaimsV2Store.isSortableField(fieldId)
          : false

        return ClaimFlowClaimsV2Store._applyTranslatedHeader(
          processed,
          headerTranslationMap,
          t
        )
      }

      if (colDef.sortable === true) {
        const fieldId = colDef.field || colDef.colId

        processed.sortable = fieldId
          ? ClaimFlowClaimsV2Store.isSortableField(fieldId)
          : false
      }

      return ClaimFlowClaimsV2Store._applyTranslatedHeader(
        processed,
        headerTranslationMap,
        t
      )
    })
  }

  /**
   * Extracts distinct claim field values from the API response.
   */
  private static _extractDistinctClaimFieldValues(
    response: { distinctData?: Array<Record<string, unknown>> },
    field: string
  ): string[] {
    const directValues = extractDistinctValues(response, field)
    if (directValues.length > 0 || !field.includes('.')) {
      return Array.from(new Set(directValues))
    }

    const values = new Set<string>()

    for (const item of response.distinctData ?? []) {
      const nestedValue = ClaimFlowClaimsV2Store._getNestedFieldValue(
        item,
        field
      )
      if (typeof nestedValue === 'string' && nestedValue.trim().length > 0) {
        values.add(nestedValue)
      }
    }

    return Array.from(values)
  }

  /**
   * Reads a nested value from a distinct-data item using dot-path access.
   */
  private static _getNestedFieldValue(
    item: Record<string, unknown>,
    field: string
  ): unknown {
    let cursor: unknown = item

    for (const segment of field.split('.')) {
      if (!ClaimFlowClaimsV2Store._isRecord(cursor)) {
        return undefined
      }

      cursor = cursor[segment]
    }

    return cursor
  }

  /**
   * Determines whether a nested-field cursor is a record.
   */
  private static _isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
  }

  /**
   * Applies a translated header name when a column definition does not already provide one.
   */
  private static _applyTranslatedHeader(
    colDef: ClaimFlowClaimsV2ColDef,
    headerTranslationMap: Partial<
      Record<ClaimFlowClaimsV2ColumnField, TranslationKeysWithoutInterpolations>
    >,
    t: UseTypedI18n['t']
  ): ClaimFlowClaimsV2ColDef {
    if (!colDef.headerName && colDef.field) {
      const translationKey = headerTranslationMap[colDef.field]

      if (translationKey) {
        return {
          ...colDef,
          headerName: t(translationKey)
        }
      }
    }

    return colDef
  }
}
