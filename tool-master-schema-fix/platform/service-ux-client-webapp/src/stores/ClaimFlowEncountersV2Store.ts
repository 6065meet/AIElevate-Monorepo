import { makeObservable } from 'mobx'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  type EncounterDistinctField,
  EncounterFieldMapping
} from '@/library-common-resources/validators/domains/Encounter'
import { CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ClaimFlowEncountersV2ColDef,
  ClaimFlowEncountersV2ColumnField,
  ClaimFlowEncountersV2FilterKey,
  ClaimFlowEncountersV2UrlState,
  SortableClaimFlowEncountersV2Column
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncountersTab.schemas'
import {
  buildPotentialRevenueFilterGroups,
  buildPotentialRevenueFilterOptions,
  CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import { CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DateOfServiceFilter'
import {
  buildDaysUntilDueFilterOptions,
  buildEncounterDaysUntilDueFilterGroups,
  CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import {
  buildDeniedServicesCountFilterOptions,
  CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_RANGE_VALUES,
  type ClaimFlowV2DeniedServicesCountRangeValue
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DeniedServicesCountFilter'
import {
  buildClaimFlowV2EncounterStatusOptions,
  CLAIM_FLOW_V2_ENCOUNTER_STATUS_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2EncounterStatus'
import {
  buildServicesCountFilterOptions,
  CLAIM_FLOW_V2_SERVICES_COUNT_RANGE_VALUES,
  type ClaimFlowV2ServicesCountRangeValue
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServicesCountFilter'
import { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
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

const TRANS_BASE = 'routes.claimFlow.2.tabs.encounters' as const
const FILTERS_TRANS_BASE = `${TRANS_BASE}.filters` as const
const COLUMNS_TRANS_BASE = `${TRANS_BASE}.columns` as const
const ENCOUNTER_ID_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.encounterId` as const
const DENIAL_CODES_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.denialCodes` as const
const DENIED_SERVICES_COUNT_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.deniedServicesCount` as const
const PAYER_NAME_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.payerName` as const
const PATIENT_NAME_FILTER_TRANS_BASE =
  'routes.claimFlow.2.filters.patientName' as const
const PATIENT_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.patientId` as const
const SERVICES_COUNT_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.servicesCount` as const
const LAST_UPDATED_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.lastUpdated` as const

type AdvancedFilterGroup = NonNullable<
  BuildListParamsQueryConfig['filterGroups']
>[number]

type AdvancedFilterAlternative = AdvancedFilterGroup[number]

const ENCOUNTER_DENIED_SERVICES_COUNT_FIELD =
  EncounterFieldMapping.columnIdToField.deniedServicesCount

const ENCOUNTER_DENIED_SERVICES_COUNT_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2DeniedServicesCountRangeValue,
  AdvancedFilterAlternative
> = {
  '3-or-less': [
    {
      field: ENCOUNTER_DENIED_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '4'
    }
  ],
  '4-to-7': [
    {
      field: ENCOUNTER_DENIED_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '4'
    },
    {
      field: ENCOUNTER_DENIED_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '8'
    }
  ],
  '8-or-more': [
    {
      field: ENCOUNTER_DENIED_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '8'
    }
  ]
}

const ENCOUNTER_DENIED_SERVICES_COUNT_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_RANGE_VALUES
)

const ENCOUNTER_SERVICES_COUNT_FIELD =
  EncounterFieldMapping.columnIdToField.servicesCount

const ENCOUNTER_SERVICES_COUNT_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2ServicesCountRangeValue,
  AdvancedFilterAlternative
> = {
  '3-or-less': [
    {
      field: ENCOUNTER_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '4'
    }
  ],
  '4-to-7': [
    {
      field: ENCOUNTER_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '4'
    },
    {
      field: ENCOUNTER_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '8'
    }
  ],
  '8-or-more': [
    {
      field: ENCOUNTER_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '8'
    }
  ]
}

const ENCOUNTER_SERVICES_COUNT_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_SERVICES_COUNT_RANGE_VALUES
)

function isDeniedServicesCountRangeValue(
  value: string
): value is ClaimFlowV2DeniedServicesCountRangeValue {
  return ENCOUNTER_DENIED_SERVICES_COUNT_RANGE_VALUE_SET.has(value)
}

function isServicesCountRangeValue(
  value: string
): value is ClaimFlowV2ServicesCountRangeValue {
  return ENCOUNTER_SERVICES_COUNT_RANGE_VALUE_SET.has(value)
}

function buildEncounterDeniedServicesCountFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2DeniedServicesCountRangeValue>()

  for (const range of ranges) {
    if (!isDeniedServicesCountRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(
      ENCOUNTER_DENIED_SERVICES_COUNT_FILTER_ALTERNATIVES[range]
    )
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}

function buildEncounterServicesCountFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2ServicesCountRangeValue>()

  for (const range of ranges) {
    if (!isServicesCountRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(ENCOUNTER_SERVICES_COUNT_FILTER_ALTERNATIVES[range])
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}

/**
 * Store for the Claim Flow v2 encounters grid.
 */
export class ClaimFlowEncountersV2Store extends BaseDataGridStore<
  ClaimFlowV2EncounterEntity,
  ClaimFlowEncountersV2ColumnField,
  SortableClaimFlowEncountersV2Column,
  ClaimFlowEncountersV2FilterKey,
  ClaimFlowEncountersV2UrlState
> {
  static readonly SORT_COLUMNS = CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS

  /**
   * Constructs a new ClaimFlowEncountersV2Store instance.
   */
  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ClaimFlowV2EncounterEntity,
      ClaimFlowEncountersV2FilterKey,
      ClaimFlowEncountersV2UrlState
    > = {
      gridName: 'claimFlowV2Encounters',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-claim-flow-v2-encounters',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          encounterId: 'encounterIds',
          denialCodes: 'denialCodes',
          patientName: 'patientNames',
          patientId: 'patientIds',
          dateOfService: 'dateOfServices',
          lastUpdated: 'lastUpdatedDates',
          payerName: 'payerNames',
          status: 'appealStatuses',
          potentialAmount: 'potentialRevenueRanges',
          daysUntilDue: 'daysUntilDueRanges',
          deniedServicesCount: 'deniedServicesCountRanges',
          servicesCount: 'servicesCountRanges'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => [],
      filterConfigs: [],
      searchPlaceholder: t(`${TRANS_BASE}.toolbar.search.placeholder` as const),
      searchAriaLabel: t(`${TRANS_BASE}.toolbar.search.ariaLabel` as const),
      getRowId: params => params.data.encounterId,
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
   * Fetches encounter rows for the current grid state.
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ClaimFlowV2EncounterEntity[]; totalRows: number }> {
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
          ...(buildEncounterDaysUntilDueFilterGroups(
            this.selectedFilters.daysUntilDue
          ) ?? []),
          ...(buildEncounterDeniedServicesCountFilterGroups(
            this.selectedFilters.deniedServicesCount
          ) ?? []),
          ...(buildEncounterServicesCountFilterGroups(
            this.selectedFilters.servicesCount
          ) ?? [])
        ]

        const response =
          await this.environment.encounterV2RestService.getEncounters({
            startRow: pageStartRow,
            pageSize,
            searchText: this.searchInput,
            searchExtraAlternatives: this.searchExtraAlternatives,
            selectedFilters,
            sortModel: this.sortModel,
            filterGroups: filterGroups.length > 0 ? filterGroups : undefined,
            organizationIds: v2ListOrganizationIds(this.rootStore)
          })

        return {
          rows: response.data.map(item =>
            ClaimFlowV2EncounterEntity.createEntity(item, { t: this.t })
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
      | typeof ENCOUNTER_ID_FILTER_TRANS_BASE
      | typeof DENIAL_CODES_FILTER_TRANS_BASE
      | typeof DENIED_SERVICES_COUNT_FILTER_TRANS_BASE
      | typeof PAYER_NAME_FILTER_TRANS_BASE
      | typeof PATIENT_NAME_FILTER_TRANS_BASE
      | typeof PATIENT_ID_FILTER_TRANS_BASE
      | typeof SERVICES_COUNT_FILTER_TRANS_BASE
      | typeof CLAIM_FLOW_V2_ENCOUNTER_STATUS_FILTER_TRANSLATION_BASE_PATH
      | typeof CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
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
   * Builds the date-range picker language for the date-of-service filter.
   */
  private _createDateRangeFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH
      | typeof LAST_UPDATED_FILTER_TRANS_BASE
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
   * Fetches distinct filter options for an encounter field.
   */
  private async _fetchDistinctEncounterFieldOptions(
    field: EncounterDistinctField,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const response =
      await this.environment.encounterV2RestService.getEncounters({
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

    const values =
      ClaimFlowEncountersV2Store._extractDistinctEncounterFieldValues(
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
  private _createFilterConfigs(): DataGridFilterConfig<ClaimFlowEncountersV2FilterKey>[] {
    return [
      {
        filterKey: 'potentialAmount',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildPotentialRevenueFilterOptions().map(
          ({ labelKey, value }) => ({
            label: this.t(labelKey),
            value
          })
        )
      },
      {
        filterKey: 'daysUntilDue',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildDaysUntilDueFilterOptions().map(
          ({ labelKey, value }) => ({
            label: this.t(labelKey),
            value
          })
        )
      },
      {
        filterKey: 'deniedServicesCount',
        lang: this._createSimpleFilterLanguage({
          basePath: DENIED_SERVICES_COUNT_FILTER_TRANS_BASE
        }),
        staticOptions: buildDeniedServicesCountFilterOptions().map(option => ({
          label: this.t(option.labelKey),
          value: option.value
        }))
      },
      {
        filterKey: 'servicesCount',
        lang: this._createSimpleFilterLanguage({
          basePath: SERVICES_COUNT_FILTER_TRANS_BASE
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
          this._fetchDistinctEncounterFieldOptions(
            'payer.name',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'status',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_ENCOUNTER_STATUS_FILTER_TRANSLATION_BASE_PATH
        }),
        staticOptions: buildClaimFlowV2EncounterStatusOptions(this.t)
      },
      {
        filterKey: 'dateOfService',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: CLAIM_FLOW_V2_DATE_OF_SERVICE_FILTER_TRANSLATION_BASE_PATH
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
          this._fetchDistinctEncounterFieldOptions(
            'denial_code_items.code',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'encounterId',
        lang: this._createSimpleFilterLanguage({
          basePath: ENCOUNTER_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctEncounterFieldOptions('id', searchTerm, page)
      },
      {
        filterKey: 'patientName',
        lang: this._createSimpleFilterLanguage({
          basePath: PATIENT_NAME_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctEncounterFieldOptions(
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
          this._fetchDistinctEncounterFieldOptions(
            'patient.id',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'lastUpdated',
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
   * Determines whether a column field can be sorted by the encounters grid.
   */
  static isSortableField(
    field: string
  ): field is (typeof ClaimFlowEncountersV2Store.SORT_COLUMNS)[number] {
    return ClaimFlowEncountersV2Store.SORT_COLUMNS.some(
      sortableField => sortableField === field
    )
  }

  /**
   * Applies sortable and translated header metadata to encounter column definitions.
   */
  static processColumnDefinitions(
    columnDefs: ClaimFlowEncountersV2ColDef[],
    t: UseTypedI18n['t']
  ): ClaimFlowEncountersV2ColDef[] {
    const headerTranslationMap: Partial<
      Record<
        ClaimFlowEncountersV2ColumnField,
        TranslationKeysWithoutInterpolations
      >
    > = {
      encounterId: `${COLUMNS_TRANS_BASE}.encounterId` as const,
      denialCodes: `${COLUMNS_TRANS_BASE}.denialCodes` as const,
      payerId: `${COLUMNS_TRANS_BASE}.payerId` as const,
      payerName: `${COLUMNS_TRANS_BASE}.payerName` as const,
      dateOfService: `${COLUMNS_TRANS_BASE}.dateOfService` as const,
      daysUntilDue: `${COLUMNS_TRANS_BASE}.daysUntilDue` as const,
      potentialAmount: `${COLUMNS_TRANS_BASE}.potentialAmount` as const,
      billedAmount: `${COLUMNS_TRANS_BASE}.billedAmount` as const,
      paidAmount: `${COLUMNS_TRANS_BASE}.paidAmount` as const,
      deniedAmount: `${COLUMNS_TRANS_BASE}.deniedAmount` as const,
      deniedServicesCount: `${COLUMNS_TRANS_BASE}.deniedServicesCount` as const,
      servicesCount: `${COLUMNS_TRANS_BASE}.servicesCount` as const,
      lastUpdated: `${COLUMNS_TRANS_BASE}.lastUpdated` as const,
      status: `${COLUMNS_TRANS_BASE}.status` as const,
      patientName: `${COLUMNS_TRANS_BASE}.patientName` as const,
      patientId: `${COLUMNS_TRANS_BASE}.patientId` as const,
      appealDeadline: `${COLUMNS_TRANS_BASE}.appealDeadline` as const,
      organizationName: `${COLUMNS_TRANS_BASE}.organizationName` as const
      // Hide Contract Name until feature is implemented
      // contractName: `${COLUMNS_TRANS_BASE}.contractName` as const,
    }

    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId

        processed.sortable = fieldId
          ? ClaimFlowEncountersV2Store.isSortableField(fieldId)
          : false

        return ClaimFlowEncountersV2Store._applyTranslatedHeader(
          processed,
          headerTranslationMap,
          t
        )
      }

      if (colDef.sortable === true) {
        const fieldId = colDef.field || colDef.colId

        processed.sortable = fieldId
          ? ClaimFlowEncountersV2Store.isSortableField(fieldId)
          : false
      }

      return ClaimFlowEncountersV2Store._applyTranslatedHeader(
        processed,
        headerTranslationMap,
        t
      )
    })
  }

  /**
   * Extracts distinct encounter field values from the API response.
   */
  private static _extractDistinctEncounterFieldValues(
    response: { distinctData?: Array<Record<string, unknown>> },
    field: string
  ): string[] {
    const directValues = extractDistinctValues(response, field)
    const uniqueDirectValues = Array.from(new Set(directValues))

    if (uniqueDirectValues.length > 0 || !field.includes('.')) {
      return uniqueDirectValues
    }

    const values = new Set<string>()

    for (const item of response.distinctData ?? []) {
      const nestedValue = ClaimFlowEncountersV2Store._getNestedFieldValue(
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
      if (!ClaimFlowEncountersV2Store._isRecord(cursor)) {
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
    colDef: ClaimFlowEncountersV2ColDef,
    headerTranslationMap: Partial<
      Record<
        ClaimFlowEncountersV2ColumnField,
        TranslationKeysWithoutInterpolations
      >
    >,
    t: UseTypedI18n['t']
  ): ClaimFlowEncountersV2ColDef {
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
