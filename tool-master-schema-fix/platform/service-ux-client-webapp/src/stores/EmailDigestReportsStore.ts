import { computed, makeObservable } from 'mobx'
import { TestSelectors } from '@/library-common-resources/testing'
import { EmailDigestReportsFieldMapping } from '@/library-common-resources/validators/domains/EmailDigest'
import { EmailDigestReportsSortableColumnIds } from '@/library-common-resources/validators/domains/EmailDigest/EmailDigestReportsGet.generated'
import { EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  EmailDigestReportColDef,
  EmailDigestReportsUrlState,
  SortableEmailDigestReportColumn
} from '@/src/components/routes/EmailDigestRoute/schemas'
import { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  buildPaginatedFilterOptions,
  type DataGridFilterConfig,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
} from './GridStore'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports' as const
const STATUS_FILTER_TRANS_BASE = `${TRANS_BASE}.filters.status` as const
const RECIPIENTS_FILTER_TRANS_BASE = `${TRANS_BASE}.filters.recipients` as const

type EmailDigestReportFilterKey = 'status' | 'emailSentAt' | 'recipientsSentTo'
type EmailDigestReportStatus = Exclude<
  EmailDigestReportEntity['status'],
  undefined
>

const EMAIL_DIGEST_REPORT_STATUS_VALUES = [
  'success',
  'partial_success',
  'failure'
] as const satisfies readonly EmailDigestReportStatus[]

async function fetchDistinctReportFieldOptions(
  rootStore: RootStore,
  schedulerId: string,
  field: string,
  searchTerm: string,
  page?: number
) {
  const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

  const queryParams = BaseDataGridStore.buildListParamsQuery({
    startRow,
    pageSize,
    selectedFilters: {
      schedulerId: [schedulerId]
    },
    fieldMapping: EmailDigestReportsFieldMapping,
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
    await rootStore.environment.emailDigestRestService.getReports(queryParams)

  const values = extractDistinctReportFieldValues(response, field)

  return buildPaginatedFilterOptions(
    values,
    response.metadata.pagination?.hasMore ?? false,
    resolveFilterOptionsTotalCount(response.metadata.pagination)
  )
}

function extractDistinctReportFieldValues(
  response: { distinctData?: Array<Record<string, unknown>> },
  field: string
): string[] {
  const values = new Set<string>()

  for (const item of response.distinctData ?? []) {
    const fieldValue = item[field]

    if (typeof fieldValue === 'string' && fieldValue.trim().length > 0) {
      values.add(fieldValue)
      continue
    }

    if (!Array.isArray(fieldValue)) {
      continue
    }

    for (const value of fieldValue) {
      if (typeof value === 'string' && value.trim().length > 0) {
        values.add(value)
      }
    }
  }

  return Array.from(values)
}

function createReportFilterConfigs(
  rootStore: RootStore,
  schedulerId: string
): DataGridFilterConfig<EmailDigestReportFilterKey>[] {
  const { t, tPlural } = rootStore.i18nHelpers

  return [
    {
      filterKey: 'status',
      testIdKey: EmailDigestDrawerSelectors.generatedReportsStatusFilterKey,
      lang: {
        placeholder: t(`${TRANS_BASE}.columns.status`),
        selectedCountLabel: ({ count }) =>
          t(`${STATUS_FILTER_TRANS_BASE}.selectedCountLabel`, { count }),
        totalCountLabel: ({ count }) =>
          tPlural(`${STATUS_FILTER_TRANS_BASE}.totalCountLabel`, { count }),
        activeFilterLabel: ({ count, firstLabel }) =>
          tPlural(`${STATUS_FILTER_TRANS_BASE}.activeFilterLabel`, {
            count,
            first: firstLabel ?? ''
          })
      },
      staticOptions: EMAIL_DIGEST_REPORT_STATUS_VALUES.map(status => ({
        label: t(`${TRANS_BASE}.status.${status}`),
        value: status
      }))
    },
    {
      filterKey: 'emailSentAt',
      filterType: 'dateRange',
      testIdKey: EmailDigestDrawerSelectors.generatedReportsSendDateFilterKey,
      lang: {
        placeholder: t(`${TRANS_BASE}.sendDate`),
        selectedCountLabel: t(`${TRANS_BASE}.sendDate`),
        totalCountLabel: t(`${TRANS_BASE}.sendDate`),
        activeFilterLabel: t(`${TRANS_BASE}.sendDate`)
      }
    },
    {
      filterKey: 'recipientsSentTo',
      testIdKey: EmailDigestDrawerSelectors.generatedReportsRecipientsFilterKey,
      lang: {
        placeholder: t(`${RECIPIENTS_FILTER_TRANS_BASE}.placeholder`),
        selectedCountLabel: ({ count }) =>
          t(`${RECIPIENTS_FILTER_TRANS_BASE}.selectedCountLabel`, { count }),
        totalCountLabel: ({ count }) =>
          tPlural(`${RECIPIENTS_FILTER_TRANS_BASE}.totalCountLabel`, { count }),
        activeFilterLabel: ({ count, firstLabel }) =>
          tPlural(`${RECIPIENTS_FILTER_TRANS_BASE}.activeFilterLabel`, {
            count,
            first: firstLabel ?? ''
          })
      },
      fetchOptions: async (searchTerm: string, page?: number) =>
        fetchDistinctReportFieldOptions(
          rootStore,
          schedulerId,
          'recipients_sent_to',
          searchTerm,
          page
        )
    }
  ]
}

/**
 * Store for the Generated Reports grid inside the Email Digest drawer.
 * Each instance is scoped to a specific scheduler ID.
 * Server-side row model with URL persistence for sort state.
 */
export class EmailDigestReportsStore extends BaseDataGridStore<
  EmailDigestReportEntity,
  string,
  SortableEmailDigestReportColumn,
  EmailDigestReportFilterKey,
  EmailDigestReportsUrlState
> {
  private readonly _schedulerId: string

  /**
   * Maximum number of reports that can be selected for bulk export
   */
  static readonly MAX_BULK_SELECTION = 10

  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS

  /**
   * Backend-sortable report columns derived from metadata.
   * This is the source of truth for whether a column can be sorted in the UI.
   */
  static readonly BACKEND_SORT_COLUMNS = EmailDigestReportsSortableColumnIds

  /**
   * Checks whether a field is sortable according to backend metadata.
   */
  static isSortableField(
    field: string
  ): field is (typeof EmailDigestReportsStore.BACKEND_SORT_COLUMNS)[number] {
    return EmailDigestReportsStore.BACKEND_SORT_COLUMNS.some(
      column => column === field
    )
  }

  /**
   * Process column definitions by auto-generating properties based on conventions:
   * - sortable: Auto-set based on backend metadata unless explicitly false
   * - headerName: Auto-generated from field using translation key pattern
   */
  static processColumnDefinitions(
    columnDefs: EmailDigestReportColDef[],
    t: UseTypedI18n['t']
  ): EmailDigestReportColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId
        processed.sortable = fieldId
          ? EmailDigestReportsStore.isSortableField(fieldId)
          : false
      } else if (colDef.sortable === true) {
        const fieldId = colDef.field || colDef.colId
        processed.sortable = fieldId
          ? EmailDigestReportsStore.isSortableField(fieldId)
          : false
      }

      if (!processed.headerName && processed.field) {
        processed.headerName = t(
          `routes.emailDigest.drawer.tabs.reports.columns.${processed.field}`
        )
      }

      return processed
    })
  }

  /**
   * Constructs a new EmailDigestReportsStore for the given scheduler
   */
  constructor(rootStore: RootStore, schedulerId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      EmailDigestReportEntity,
      EmailDigestReportFilterKey,
      EmailDigestReportsUrlState
    > = {
      gridName: 'emailDigestReports',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-email-digest-reports',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          status: 'reportsStatus',
          emailSentAt: 'reportsSendDate',
          recipientsSentTo: 'reportsRecipients'
        },
        sortUrlKey: 'reportsSort',
        sortOrderUrlKey: 'reportsSortOrder'
      },
      searchPlaceholder: t(`${TRANS_BASE}.searchPlaceholder`),
      searchAriaLabel: t(`${TRANS_BASE}.searchAriaLabel`),
      createColumnDefinitions: () => [],
      filterConfigs: createReportFilterConfigs(rootStore, schedulerId),
      showSearch: false,
      customEmptyMessage: {
        title: t(`${TRANS_BASE}.emptyState.title`)
      },
      getRowId: (params: { data: EmailDigestReportEntity }) => params.data.id
    }

    super(rootStore, config)

    this._schedulerId = schedulerId

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches a page of reports from the backend, scoped to this scheduler
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: EmailDigestReportEntity[]; totalRows: number }> {
    return this.fetchListParamsRows({
      startRow,
      pageSize,
      fetchPage: async pageStartRow => {
        const queryParams = BaseDataGridStore.buildListParamsQuery({
          startRow: pageStartRow,
          pageSize,
          searchText: this.searchInput,
          selectedFilters: {
            ...this.selectedFilters,
            schedulerId: [this._schedulerId]
          },
          sortModel: this.sortModel,
          fieldMapping: EmailDigestReportsFieldMapping
        })

        const response =
          await this.environment.emailDigestRestService.getReports(queryParams)

        return {
          rows: response.data.map(
            report => new EmailDigestReportEntity(report)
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
   * Gets the scheduler ID this store is scoped to
   */
  get schedulerId(): string {
    return this._schedulerId
  }

  /**
   * Returns true when the current bulk selection exceeds the export cap.
   *
   * Selection itself is owned by the base store (selectedRows / selectedRowCount);
   * this is the only report-specific selection rule.
   */
  @computed
  get isBulkSelectionOverLimit(): boolean {
    return this.selectedRowCount > EmailDigestReportsStore.MAX_BULK_SELECTION
  }

  /**
   * Actions
   */

  /**
   * Overrides the base cache clear to also reset the bulk selection.
   * Called whenever sort/filter/search state changes so stale selections
   * from a previous data view are automatically discarded.
   */
  override clearPageCache(): void {
    super.clearPageCache()
    this.clearSelection()
  }

  /**
   * Private Methods
   */
}
