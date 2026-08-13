import { makeObservable } from 'mobx'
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
import { BaseDataGridStore, type BaseDataGridStoreConfig } from './GridStore'

/**
 * Store for the Generated Reports grid inside the Email Digest drawer.
 * Each instance is scoped to a specific scheduler ID.
 * Server-side row model with URL persistence for sort state.
 */
export class EmailDigestReportsStore extends BaseDataGridStore<
  EmailDigestReportEntity,
  string,
  SortableEmailDigestReportColumn,
  string,
  EmailDigestReportsUrlState
> {
  private readonly _schedulerId: string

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
    return EmailDigestReportsStore.BACKEND_SORT_COLUMNS.includes(
      field as (typeof EmailDigestReportsStore.BACKEND_SORT_COLUMNS)[number]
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

    const config: BaseDataGridStoreConfig<EmailDigestReportEntity> = {
      gridName: 'emailDigestReports',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-email-digest-reports',
      urlFilterPersistence: {
        filterKeyToUrlKey: {},
        sortUrlKey: 'reportsSort',
        sortOrderUrlKey: 'reportsSortOrder'
      },
      searchPlaceholder: t(
        'routes.emailDigest.drawer.tabs.reports.searchPlaceholder'
      ),
      searchAriaLabel: t(
        'routes.emailDigest.drawer.tabs.reports.searchAriaLabel'
      ),
      defaultFilterVisibility: {},
      createColumnDefinitions: () => [],
      filterConfigs: [],
      customEmptyMessage: {
        title: t('routes.emailDigest.drawer.tabs.reports.emptyState.title')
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
   * Actions
   */

  /**
   * Private Methods
   */
}
