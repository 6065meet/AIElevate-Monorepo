import { action, computed, makeObservable, observable } from 'mobx'
import type {
  ClaimsV2DistinctField,
  ClaimsV2Domain
} from '@/library-common-resources/validators/domains/ClaimsV2'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ClaimFlowEncounterClaimsColDef,
  ClaimFlowEncounterClaimsColumnField,
  ClaimFlowEncounterClaimsFilterKey,
  ClaimFlowEncounterClaimsUrlState,
  SortableClaimFlowEncounterClaimsColumn
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterClaimsList.schemas'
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
const CLAIM_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.id` as const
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

export class ClaimFlowEncounterClaimsV2Store extends BaseDataGridStore<
  ClaimFlowV2ClaimEntity,
  ClaimFlowEncounterClaimsColumnField,
  SortableClaimFlowEncounterClaimsColumn,
  ClaimFlowEncounterClaimsFilterKey,
  ClaimFlowEncounterClaimsUrlState
> {
  // Keep filter/search/column behavior aligned with ClaimFlowClaimsV2Store.
  static readonly SORT_COLUMNS = CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS

  @observable private $ediForDownload: GeneratedFileItem | null = null

  constructor(
    rootStore: RootStore,
    private readonly _encounterId: string,
    /**
     * Resolved organization of the parent encounter. When set, the claims are
     * scoped to it so a colliding encounter business id across organizations
     * can't merge another org's claims into this list.
     */
    private readonly _organizationId?: string
  ) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ClaimFlowV2ClaimEntity,
      ClaimFlowEncounterClaimsFilterKey,
      ClaimFlowEncounterClaimsUrlState
    > = {
      gridName: 'claimFlowV2EncounterClaims',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-claim-flow-v2-encounter-claims',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          id: 'claimIds',
          denialCodes: 'denialCodes',
          potentialAmount: 'potentialRevenueRanges',
          daysUntilDue: 'daysUntilDueRanges',
          deniedServicesCount: 'deniedServicesCountRanges',
          servicesCount: 'servicesCountRanges',
          dateOfService: 'dateOfServices',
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
      searchPlaceholder: t(
        'routes.claimFlow.2.tabs.claims.toolbar.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.claimFlow.2.tabs.claims.toolbar.search.ariaLabel'
      ),
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: t('routes.claimFlow.2.encounterDetails.tabs.claims.emptyState')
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
   * Processes column definitions, applying sortability and translated headers.
   */
  processColumnDefinitions(
    columnDefs: ClaimFlowEncounterClaimsColDef[],
    t: UseTypedI18n['t']
  ): ClaimFlowEncounterClaimsColDef[] {
    const headerTranslationMap: Partial<
      Record<
        ClaimFlowEncounterClaimsColumnField,
        TranslationKeysWithoutInterpolations
      >
    > = {
      id: 'routes.claimFlow.2.tabs.claims.columns.id',
      denialCodes: 'routes.claimFlow.2.tabs.claims.columns.denialCodes',
      payerName: 'routes.claimFlow.2.tabs.claims.columns.payerName',
      dateOfService: 'routes.claimFlow.2.tabs.claims.columns.dateOfService',
      appealDeadline: 'routes.claimFlow.2.tabs.claims.columns.appealDeadline',
      daysUntilDue: 'routes.claimFlow.2.tabs.claims.columns.daysUntilDue',
      potentialAmount: 'routes.claimFlow.2.tabs.claims.columns.potentialAmount',
      appealStatus: 'routes.claimFlow.2.tabs.claims.columns.appealStatus',
      deniedServicesCount:
        'routes.claimFlow.2.tabs.claims.columns.deniedServicesCount',
      servicesCount: 'routes.claimFlow.2.tabs.claims.columns.servicesCount',
      sourceModifiedAt: 'routes.claimFlow.2.tabs.claims.columns.lastUpdated',
      patientName: 'routes.claimFlow.2.tabs.claims.columns.patientName',
      patientId: 'routes.claimFlow.2.tabs.claims.columns.patientId'
      // Hide Contract Name until feature is implemented
      // contractName: 'routes.claimFlow.2.tabs.claims.columns.contractName'
    }

    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId
        processed.sortable = fieldId
          ? ClaimFlowEncounterClaimsV2Store.isSortableField(fieldId)
          : false
      } else if (colDef.sortable === true) {
        const fieldId = colDef.field || colDef.colId
        processed.sortable = fieldId
          ? ClaimFlowEncounterClaimsV2Store.isSortableField(fieldId)
          : false
      }

      if (!processed.headerName && processed.field) {
        const translationKey = headerTranslationMap[processed.field]
        if (translationKey) {
          processed.headerName = t(translationKey)
        }
      }

      return processed
    })
  }

  /**
   * Fetches the encounter's claim rows for the current grid state.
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

        const response =
          await this.environment.encounterV2RestService.getEncounterClaims(
            {
              encounterId: this._encounterId
            },
            {
              startRow: pageStartRow,
              pageSize,
              searchText: this.searchInput,
              searchExtraAlternatives: this.searchExtraAlternatives,
              selectedFilters,
              sortModel: this.sortModel,
              filterGroups: filterGroups.length > 0 ? filterGroups : undefined,
              organizationIds: this._scopedOrganizationIds(),
              // Authoritatively pin the list to the resolved encounter org so a
              // colliding encounter id can't surface another org's claims, even if
              // the global picker is broad/empty.
              orgId: this._organizationId
            }
          )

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
   * Sets the EDI file selected for download.
   */
  @action
  setEdiForDownload(edi: GeneratedFileItem | null): void {
    this.$ediForDownload = edi
  }

  /**
   * Private Methods
   */

  /**
   * Org scope for the embedded claims list: the parent encounter's resolved
   * organization when known (so a colliding encounter id can't pull in another
   * org's claims), otherwise the global org-picker selection.
   */
  private _scopedOrganizationIds(): string[] | undefined {
    return this._organizationId
      ? [this._organizationId]
      : v2ListOrganizationIds(this.rootStore)
  }

  /**
   * Builds shared picker language for simple static and distinct filters.
   */
  private _createSimpleFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof CLAIM_ID_FILTER_TRANS_BASE
      | typeof DENIAL_CODES_FILTER_TRANS_BASE
      | typeof APPEAL_STATUS_FILTER_TRANS_BASE
      | typeof PAYER_NAME_FILTER_TRANS_BASE
      | typeof PATIENT_ID_FILTER_TRANS_BASE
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

  private async _fetchDistinctClaimFieldOptions(
    field: ClaimsV2DistinctField,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const response =
      await this.environment.encounterV2RestService.getEncounterClaims(
        { encounterId: this._encounterId },
        {
          startRow,
          pageSize,
          selectedFilters: {},
          distinctFields: [field],
          organizationIds: this._scopedOrganizationIds(),
          // Pin distinct-option queries to the resolved encounter org too.
          orgId: this._organizationId,
          advancedFilters: searchTerm
            ? [
                {
                  field,
                  operator: 'contains',
                  value: searchTerm
                }
              ]
            : undefined
        }
      )

    const values =
      ClaimFlowEncounterClaimsV2Store._extractDistinctClaimFieldValues(
        response,
        field
      )

    return buildPaginatedFilterOptions(
      values,
      response.metadata.pagination?.hasMore ?? false,
      resolveFilterOptionsTotalCount(response.metadata.pagination)
    )
  }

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
      const nestedValue = ClaimFlowEncounterClaimsV2Store._getNestedFieldValue(
        item,
        field
      )
      if (typeof nestedValue === 'string' && nestedValue.trim().length > 0) {
        values.add(nestedValue)
      }
    }

    return Array.from(values)
  }

  private static _getNestedFieldValue(
    item: Record<string, unknown>,
    field: string
  ): unknown {
    let cursor: unknown = item

    for (const segment of field.split('.')) {
      if (!ClaimFlowEncounterClaimsV2Store._isRecord(cursor)) {
        return undefined
      }

      cursor = cursor[segment]
    }

    return cursor
  }

  private static _isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
  }

  private _createFilterConfigs(): DataGridFilterConfig<ClaimFlowEncounterClaimsFilterKey>[] {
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
        fetchOptions: async (searchTerm: string, page?: number) =>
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
   * Checks whether a column field is sortable for this grid.
   */
  static isSortableField(
    field: string
  ): field is (typeof ClaimFlowEncounterClaimsV2Store.SORT_COLUMNS)[number] {
    return ClaimFlowEncounterClaimsV2Store.SORT_COLUMNS.some(
      sortableField => sortableField === field
    )
  }
}
