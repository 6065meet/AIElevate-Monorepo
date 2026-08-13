import { action, computed, makeObservable, observable } from 'mobx'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  type ServiceDistinctField,
  ServiceFieldMapping
} from '@/library-common-resources/validators/domains/Service'
import { CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ClaimFlowServicesV2ColDef,
  ClaimFlowServicesV2ColumnField,
  ClaimFlowServicesV2FilterKey,
  ClaimFlowServicesV2UrlState,
  SortableClaimFlowServicesV2Column
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServicesTab.schemas'
import {
  buildPotentialRevenueFilterGroups,
  buildPotentialRevenueFilterOptions,
  CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowPotentialRevenueRanges'
import {
  buildDaysUntilDueFilterOptions,
  buildServiceDaysUntilDueFilterGroups,
  CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDueFilter'
import {
  buildClaimFlowV2ServiceAppealStatusOptions,
  CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_FILTER_TRANS_BASE
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServiceAppealStatus'
import { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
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

const TRANS_BASE = 'routes.claimFlow.2.tabs.services' as const
const FILTERS_TRANS_BASE = `${TRANS_BASE}.filters` as const
const COLUMNS_TRANS_BASE = `${TRANS_BASE}.columns` as const
const SERVICE_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.id` as const
const PAYER_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.payer` as const
// A service's denial codes are the union of its CARC and RARC codes; the filter
// is backed by the `denial_code_items.code` keyword subfield (denial_code_items is
// mapped as an ES object) so its options and matching stay consistent with the
// displayed denial codes.
const DENIAL_CODES_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.denialCodes` as const
const PROCEDURE_CODE_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.procedureCode` as const
const PROCEDURE_TYPE_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.procedureType` as const
const CLAIM_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.claimId` as const
const ENCOUNTER_ID_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.encounterId` as const
// Shared (not tab-scoped) patient-name filter copy, reused from the claim flow
// filters namespace exactly as the encounters grid does.
const PATIENT_NAME_FILTER_TRANS_BASE =
  'routes.claimFlow.2.filters.patientName' as const
const PATIENT_ID_FILTER_TRANS_BASE = `${FILTERS_TRANS_BASE}.patientId` as const
const LAST_UPDATED_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.lastUpdated` as const
const SERVICE_START_FILTER_TRANS_BASE =
  `${FILTERS_TRANS_BASE}.serviceStart` as const

/**
 * Store for the Claim Flow v2 services grid.
 */
export class ClaimFlowServicesV2Store extends BaseDataGridStore<
  ClaimFlowV2ServiceEntity,
  ClaimFlowServicesV2ColumnField,
  SortableClaimFlowServicesV2Column,
  ClaimFlowServicesV2FilterKey,
  ClaimFlowServicesV2UrlState
> {
  static readonly SORT_COLUMNS = CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS

  @observable private $ediForDownload: GeneratedFileItem | null = null

  /**
   * Constructs a new ClaimFlowServicesV2Store instance.
   */
  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ClaimFlowV2ServiceEntity,
      ClaimFlowServicesV2FilterKey,
      ClaimFlowServicesV2UrlState
    > = {
      gridName: 'claimFlowV2Services',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-claim-flow-v2-services',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          id: 'serviceIds',
          payer: 'payerNames',
          appealStatus: 'appealStatuses',
          daysUntilDue: 'daysUntilDueRanges',
          denialCodes: 'denialCodes',
          procedureCode: 'procedureCodes',
          procedureType: 'procedureTypes',
          claimId: 'claimIds',
          encounterId: 'encounterIds',
          patientName: 'patientNames',
          potentialAmount: 'potentialRevenueRanges',
          serviceStart: 'dateOfServices',
          lastUpdated: 'lastUpdatedDates',
          patientId: 'patientIds'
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
   * Updates the EDI file currently selected for download.
   */
  @action
  setEdiForDownload(edi: GeneratedFileItem | null): void {
    this.$ediForDownload = edi
  }

  /**
   * Fetches service rows for the current grid state.
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ClaimFlowV2ServiceEntity[]; totalRows: number }> {
    return this.fetchListParamsRows({
      startRow,
      pageSize,
      fetchPage: async pageStartRow => {
        const selectedFilters = { ...this.selectedFilters }
        delete selectedFilters.daysUntilDue
        delete selectedFilters.potentialAmount

        const filterGroups = [
          ...(buildServiceDaysUntilDueFilterGroups(
            this.selectedFilters.daysUntilDue
          ) ?? []),
          ...(buildPotentialRevenueFilterGroups(
            this.selectedFilters.potentialAmount,
            ServiceFieldMapping.columnIdToField.potentialAmount
          ) ?? [])
        ]

        const response =
          await this.environment.serviceV2RestService.getServices({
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
            ClaimFlowV2ServiceEntity.createEntity(item, { t: this.t })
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
   * Private Methods
   */

  /**
   * Builds shared picker language for simple distinct filters.
   */
  private _createSimpleFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof SERVICE_ID_FILTER_TRANS_BASE
      | typeof PAYER_FILTER_TRANS_BASE
      | typeof DENIAL_CODES_FILTER_TRANS_BASE
      | typeof PROCEDURE_CODE_FILTER_TRANS_BASE
      | typeof PROCEDURE_TYPE_FILTER_TRANS_BASE
      | typeof CLAIM_ID_FILTER_TRANS_BASE
      | typeof ENCOUNTER_ID_FILTER_TRANS_BASE
      | typeof PATIENT_NAME_FILTER_TRANS_BASE
      | typeof PATIENT_ID_FILTER_TRANS_BASE
      | typeof CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_FILTER_TRANS_BASE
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
   * Builds picker language for date-range filters (single label reused for all
   * slots, matching the encounters grid).
   */
  private _createDateRangeFilterLanguage({
    basePath
  }: {
    basePath:
      | typeof SERVICE_START_FILTER_TRANS_BASE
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
   * Fetches distinct filter options for a service field.
   */
  private async _fetchDistinctServiceFieldOptions(
    field: ServiceDistinctField,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const response = await this.environment.serviceV2RestService.getServices({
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

    const values = ClaimFlowServicesV2Store._extractDistinctServiceFieldValues(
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
  private _createFilterConfigs(): DataGridFilterConfig<ClaimFlowServicesV2FilterKey>[] {
    return [
      {
        filterKey: 'id',
        lang: this._createSimpleFilterLanguage({
          basePath: SERVICE_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions('id', searchTerm, page)
      },
      {
        filterKey: 'payer',
        lang: this._createSimpleFilterLanguage({
          basePath: PAYER_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions('payer.name', searchTerm, page)
      },
      {
        // "Denial Codes" filter — backed by the denial_code_items.code keyword
        // subfield (the union of the service's CARC and RARC codes).
        filterKey: 'denialCodes',
        lang: this._createSimpleFilterLanguage({
          basePath: DENIAL_CODES_FILTER_TRANS_BASE
        }),
        // Options come straight from the distinct-values facet — the '(unknown)'
        // sentinel is a real stored value in denial_code_items.code, so it appears
        // here only when the data actually contains code-less denials (no pinning).
        fetchOptions: (searchTerm, page) =>
          this._fetchDistinctServiceFieldOptions(
            'denial_code_items.code',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'procedureCode',
        lang: this._createSimpleFilterLanguage({
          basePath: PROCEDURE_CODE_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions(
            'procedure.value',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'procedureType',
        lang: this._createSimpleFilterLanguage({
          basePath: PROCEDURE_TYPE_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions(
            'procedure.type',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'claimId',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions('claim_id', searchTerm, page)
      },
      {
        filterKey: 'encounterId',
        lang: this._createSimpleFilterLanguage({
          basePath: ENCOUNTER_ID_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions(
            'encounter_id',
            searchTerm,
            page
          )
      },
      {
        filterKey: 'patientName',
        lang: this._createSimpleFilterLanguage({
          basePath: PATIENT_NAME_FILTER_TRANS_BASE
        }),
        fetchOptions: async (searchTerm: string, page?: number) =>
          this._fetchDistinctServiceFieldOptions(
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
          this._fetchDistinctServiceFieldOptions('patient.id', searchTerm, page)
      },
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
        // "Service Start" — date-range filter on the service start date.
        filterKey: 'serviceStart',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: SERVICE_START_FILTER_TRANS_BASE
        })
      },
      {
        filterKey: 'lastUpdated',
        filterType: 'dateRange',
        lang: this._createDateRangeFilterLanguage({
          basePath: LAST_UPDATED_FILTER_TRANS_BASE
        })
      },
      {
        filterKey: 'appealStatus',
        lang: this._createSimpleFilterLanguage({
          basePath: CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_FILTER_TRANS_BASE
        }),
        staticOptions: buildClaimFlowV2ServiceAppealStatusOptions(this.t)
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
      }
    ]
  }

  /**
   * Static Methods
   */

  /**
   * Determines whether a column field can be sorted by the services grid.
   */
  static isSortableField(
    field: string
  ): field is (typeof ClaimFlowServicesV2Store.SORT_COLUMNS)[number] {
    return ClaimFlowServicesV2Store.SORT_COLUMNS.some(
      sortableField => sortableField === field
    )
  }

  /**
   * Applies sortable and translated header metadata to service column definitions.
   */
  static processColumnDefinitions(
    columnDefs: ClaimFlowServicesV2ColDef[],
    t: UseTypedI18n['t']
  ): ClaimFlowServicesV2ColDef[] {
    const headerTranslationMap: Partial<
      Record<
        ClaimFlowServicesV2ColumnField,
        TranslationKeysWithoutInterpolations
      >
    > = {
      id: `${COLUMNS_TRANS_BASE}.id` as const,
      description: `${COLUMNS_TRANS_BASE}.description` as const,
      procedureCode: `${COLUMNS_TRANS_BASE}.procedureCode` as const,
      procedureType: `${COLUMNS_TRANS_BASE}.procedureType` as const,
      denialCodes: `${COLUMNS_TRANS_BASE}.denialCodes` as const,
      daysUntilDue: `${COLUMNS_TRANS_BASE}.daysUntilDue` as const,
      potentialAmount: `${COLUMNS_TRANS_BASE}.potentialAmount` as const,
      appealStatus: `${COLUMNS_TRANS_BASE}.appealStatus` as const,
      payer: `${COLUMNS_TRANS_BASE}.payer` as const,
      patientName: `${COLUMNS_TRANS_BASE}.patientName` as const,
      patientId: `${COLUMNS_TRANS_BASE}.patientId` as const,
      claimId: `${COLUMNS_TRANS_BASE}.claimId` as const,
      encounterId: `${COLUMNS_TRANS_BASE}.encounterId` as const,
      billedAmount: `${COLUMNS_TRANS_BASE}.billedAmount` as const,
      paidAmount: `${COLUMNS_TRANS_BASE}.paidAmount` as const,
      deniedAmount: `${COLUMNS_TRANS_BASE}.deniedAmount` as const,
      allowedAmount: `${COLUMNS_TRANS_BASE}.allowedAmount` as const,
      lastUpdated: `${COLUMNS_TRANS_BASE}.lastUpdated` as const,
      providerNpi: `${COLUMNS_TRANS_BASE}.providerNpi` as const,
      appealDeadline: `${COLUMNS_TRANS_BASE}.appealDeadline` as const,
      serviceEnd: `${COLUMNS_TRANS_BASE}.serviceEnd` as const,
      serviceStart: `${COLUMNS_TRANS_BASE}.serviceStart` as const,
      organizationName: `${COLUMNS_TRANS_BASE}.organizationName` as const
    }

    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId

        processed.sortable = fieldId
          ? ClaimFlowServicesV2Store.isSortableField(fieldId)
          : false
      }

      return ClaimFlowServicesV2Store._applyTranslatedHeader(
        processed,
        headerTranslationMap,
        t
      )
    })
  }

  /**
   * Extracts distinct service field values from the API response.
   */
  private static _extractDistinctServiceFieldValues(
    response: { distinctData?: Array<Record<string, unknown>> },
    field: string
  ): string[] {
    const directValues = extractDistinctValues(response, field)
    if (directValues.length > 0 || !field.includes('.')) {
      return directValues
    }

    const values = new Set<string>()

    for (const item of response.distinctData ?? []) {
      const nestedValue = ClaimFlowServicesV2Store._getNestedFieldValue(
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
      if (!ClaimFlowServicesV2Store._isRecord(cursor)) {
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
    colDef: ClaimFlowServicesV2ColDef,
    headerTranslationMap: Partial<
      Record<
        ClaimFlowServicesV2ColumnField,
        TranslationKeysWithoutInterpolations
      >
    >,
    t: UseTypedI18n['t']
  ): ClaimFlowServicesV2ColDef {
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
