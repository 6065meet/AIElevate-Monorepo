import { EmailDigestSchedulersFieldMapping } from '@/library-common-resources/validators/domains/EmailDigest'
import {
  type EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS,
  EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  EmailDigestSchedulerColDef,
  EmailDigestSchedulerColumnField,
  EmailDigestSchedulersUrlState,
  SortableEmailDigestSchedulerColumn
} from '@/src/components/routes/EmailDigestRoute/schemas'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import { BaseDataGridStore, type BaseDataGridStoreConfig } from './GridStore'

/**
 * TypeScript type for email digest scheduler filter keys
 */
type EmailDigestSchedulerFilterKey =
  (typeof EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS)[number]

/**
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY: Record<
  EmailDigestSchedulerFilterKey,
  boolean
> = {
  id: false,
  title: true,
  emailSubject: false,
  recipients: false,
  startOn: false,
  frequency: true,
  status: true,
  crontab: false,
  recipientsCount: false,
  nextSendDate: false
}

/**
 * Store for managing email digest schedulers table data and state
 */
export class EmailDigestStore extends BaseDataGridStore<
  EmailDigestSchedulerEntity,
  EmailDigestSchedulerColumnField,
  SortableEmailDigestSchedulerColumn,
  EmailDigestSchedulerFilterKey,
  EmailDigestSchedulersUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof EmailDigestStore.SORT_COLUMNS)[number] {
    return EmailDigestStore.SORT_COLUMNS.includes(
      field as (typeof EmailDigestStore.SORT_COLUMNS)[number]
    )
  }

  /**
   * Constructs a new EmailDigestStore instance
   */
  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      EmailDigestSchedulerEntity,
      EmailDigestSchedulerFilterKey
    > = {
      gridName: 'emailDigestSchedulers',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-email-digest-schedulers',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          title: 'title',
          frequency: 'frequency',
          status: 'status'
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
      filterConfigs: [],
      searchPlaceholder: t('routes.emailDigest.searchPlaceholder'),
      searchAriaLabel: t('routes.emailDigest.searchAriaLabel'),
      getRowId: (params: { data: EmailDigestSchedulerEntity }) => params.data.id
    }

    super(rootStore, config)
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
  ): Promise<{ rows: EmailDigestSchedulerEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: EmailDigestSchedulersFieldMapping
    })

    // Fetch schedulers from the backend with query params
    const response =
      await this.environment.emailDigestRestService.getSchedulers(queryParams)

    // Transform to entities
    const entities = response.data.map(
      scheduler => new EmailDigestSchedulerEntity(scheduler)
    )

    // Calculate total rows from pagination metadata
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      entities.length
    )

    return {
      rows: entities,
      totalRows
    }
  }

  /**
   * Overrides the record count label to use "schedules" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.rootStore.i18nHelpers.tPlural(
        'components.dataGrid.recordCount.results',
        { count }
      )
    }

    // When not filtered, use "total schedules"
    return this.rootStore.i18nHelpers.tPlural(
      'routes.emailDigest.recordCount.totalSchedules',
      { count }
    )
  }

  /**
   * Static Methods
   */

  /**
   * Process column definitions by auto-generating properties based on conventions:
   * - sortable: Auto-set based on SORT_COLUMNS unless explicitly false
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: EmailDigestSchedulerColDef[],
    t: UseTypedI18n['t']
  ): EmailDigestSchedulerColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? EmailDigestStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        processed.headerName = t(
          `routes.emailDigest.columns.${processed.field}`
        )
      }

      return processed
    })
  }
}
