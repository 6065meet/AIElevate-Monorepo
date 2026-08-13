import {
  type CalendarDate,
  getLocalTimeZone,
  parseDate,
  today
} from '@internationalized/date'
import { DateTime } from 'luxon'
import { action, computed, makeObservable, observable } from 'mobx'
import {
  getTimezoneAbbreviation,
  TIMEZONE_OPTIONS
} from '@/library-common-resources/constants'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  calculateNextSendDate,
  EmailDigestDomain,
  EmailDigestReportsFieldMapping,
  EmailDigestSchedulersFieldMapping
} from '@/library-common-resources/validators/domains/EmailDigest'
import {
  type EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS,
  EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { BasicTagVariant } from '@/service-design-system'
import {
  FREQUENCY_OPTIONS,
  WEEKDAY_SHORT_KEYS
} from '@/src/components/routes/EmailDigestRoute/constants'
import type {
  EmailDigestSchedulerColDef,
  EmailDigestSchedulerColumnField,
  EmailDigestSchedulersUrlState,
  SortableEmailDigestSchedulerColumn
} from '@/src/components/routes/EmailDigestRoute/schemas'
import type { ConsolidatedDenialCode } from '@/src/entities/consolidatedDenialCode'
import { EmailDigestReportDetailsEntity } from '@/src/entities/EmailDigestReportDetailsEntity'
import { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { EmailDigestSchedulerDraftEntity } from '@/src/entities/EmailDigestSchedulerDraftEntity'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import type { TopClaimsResolvedEntity } from '@/src/entities/TopClaimsResolvedEntity'
import type { TopNewDenialClaimEntity } from '@/src/entities/TopNewDenialClaimEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { dateValueToNativeDate } from '@/src/libs/helpers/dates'
import { DrawerStore } from '@/src/stores/DrawerStore'
import {
  type EmailDigestDrawerFormField,
  EmailDigestDrawerFormSchema,
  type EmailDigestDrawerFormState,
  findDuplicateEmails,
  parseRecipients
} from '@/src/stores/EmailDigestStore.schema'
import { FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  type ClaimFlowEntrySearch,
  getClaimFlowEntryLocationWithSearch
} from '@/src/utils/claimFlowNavigation'
import {
  EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE,
  EmailDigestReportPrintRenderModes,
  type EmailDigestReportRenderMode
} from '@/src/utils/emailDigestReportRenderMode'
import {
  detectBrowserTimezone,
  format24HourTo12Hour,
  formatDateTimeWithTimezone,
  formatDayWithOrdinal
} from '@/src/utils/timeFormatting'
import { EmailDigestReportsStoreManager } from './EmailDigestReportsStoreManager'
import { BaseDataGridStore, type BaseDataGridStoreConfig } from './GridStore'

/**
 * Translation base for email digest drawer
 */
const TRANS_BASE_DRAWER = 'routes.emailDigest.drawer' as const
const TRANS_BASE_DRAWER_CUSTOM = `${TRANS_BASE_DRAWER}.fields.custom` as const

/**
 * Week occurrence translation keys for monthly patterns
 */
const WEEK_OCCURRENCE_KEYS = [
  `${TRANS_BASE_DRAWER_CUSTOM}.weekOccurrence.first`,
  `${TRANS_BASE_DRAWER_CUSTOM}.weekOccurrence.second`,
  `${TRANS_BASE_DRAWER_CUSTOM}.weekOccurrence.third`,
  `${TRANS_BASE_DRAWER_CUSTOM}.weekOccurrence.fourth`,
  `${TRANS_BASE_DRAWER_CUSTOM}.weekOccurrence.fifth`
] as const

/**
 * TypeScript type for email digest scheduler filter keys
 */
type EmailDigestSchedulerFilterKey =
  (typeof EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS)[number]

/**
 * Form field names for type safety
 */
type SchedulerFormField = EmailDigestDrawerFormField
type DenialCodeClaim = {
  claimId: number
  consolidatedDenialCodes: readonly ConsolidatedDenialCode[]
}

type EmailDigestPolicyChange =
  EmailDigestReportDetailsEntity['policiesChanges'][number]

type DenialCodeMapSet = {
  byClaimId: ReadonlyMap<number, readonly ConsolidatedDenialCode[]>
  visibleByClaimId: ReadonlyMap<number, readonly ConsolidatedDenialCode[]>
  overflowByClaimId: ReadonlyMap<number, readonly ConsolidatedDenialCode[]>
}

type EmailDigestCustomUnit = EmailDigestDomain.EmailDigestCustomUnit
type EmailDigestCustomMonthlyPattern =
  EmailDigestDomain.EmailDigestCustomMonthlyPattern

/**
 * Translation base for the public email digest report page
 */
const TRANS_BASE_REPORT = 'routes.emailDigestReport' as const

/** Number of anonymous greeting options defined under routes.emailDigestReport.greeting.anonymous */
const ANONYMOUS_REPORT_GREETING_COUNT = 8

/** Maximum number of denial code badges shown per Email Digest claim row before collapsing overflow into a +N context-help label. */
const MAX_EMAIL_DIGEST_WIDGET_DENIAL_CODES = 5

/** Maximum number of policy changes shown before the interactive widget collapses. */
const MAX_EMAIL_DIGEST_POLICY_CHANGES_COLLAPSED = 3

/** Maximum number of policy changes shown once the widget hits its hard display cap. */
const MAX_EMAIL_DIGEST_POLICY_CHANGES_HARD_CAP = 50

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
   * Maximum number of recipient emails allowed per scheduler
   */
  static readonly MAX_RECIPIENTS = 100

  public readonly drawerStore: DrawerStore<EmailDigestSchedulerEntity>
  public readonly drawerFormStore: FormStore<
    typeof EmailDigestDrawerFormSchema.shape,
    EmailDigestDrawerFormState,
    EmailDigestDrawerFormField
  >

  // Non-form drawer state: display-only metadata from the backend, not part of the form schema
  @observable private $drawerBackendStatus:
    | 'active'
    | 'inactive'
    | 'error'
    | null = null
  @observable private $drawerLastDeliveryStatus:
    | 'success'
    | 'failure'
    | 'partial_success'
    | null = null
  @observable private $drawerLastDeliveryError: string | null = null

  /** Scheduler loaders */
  public readonly drawerLoader = new LoaderStore(this.rootStore)

  /** Tracks save-in-progress state and any save error for the drawer */
  public readonly drawerSaveLoader = new LoaderStore(this.rootStore)

  /** Tracks preview-in-progress state and any preview error for the drawer */
  public readonly drawerPreviewLoader = new LoaderStore(this.rootStore)

  /** Loader for the public report details (interactive landing page) */
  public readonly reportDetailsLoader = new LoaderStore(this.rootStore)

  /** Public report state (unauthenticated email digest report view) */
  @observable
  private $publicReport: EmailDigestDomain.EmailDigestReportsPublicResponse | null =
    null
  @observable private $publicReportLoading = false
  @observable private $publicReportError: Error | null = null

  /** Full report details entity, hydrated via the /details endpoint */
  @observable
  private $reportDetails: EmailDigestReportDetailsEntity | null = null

  /** Current render mode for the public report route (view, capture image, or PDF export). */
  @observable
  private $reportRenderMode: EmailDigestReportRenderMode =
    EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE

  /** Whether the interactive Policy Changes widget is expanded beyond the default preview length. */
  @observable private $isPoliciesChangesExpanded = false

  /**
   * Debounced mirror of the form's startOnDate string.
   * The live form value updates immediately on each date segment keystroke
   * (needed so the picker renders correctly), but the expensive display
   * calculations (drawerNextSendDate, drawerScheduleSummary) observe this
   * field instead, which only changes after the debounce delay managed by
   * the handleStartOnDateChange handler.
   * Synced immediately (no debounce) when the form is loaded or reset.
   */
  @observable private $debouncedStartOnDate: string | null = null
  private _startOnDateDebounceTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * Set to true as soon as loadSchedulerForEdit is called (before the async
   * response arrives) so that edit-mode-gated logic such as the past-date/time
   * validation check is correct during the loading phase.
   * Cleared in resetDrawerForm so create-mode always starts clean.
   */
  @observable private $drawerIsEditMode = false

  /**
   * Set to true when the drawer detects validation errors after loading an
   * existing scheduler (or the user clicks Preview in view mode with errors).
   * The component observes this flag and calls focusFirstInvalidControl once
   * the edit-mode DOM is committed, then clears the flag.
   */
  @observable private $pendingEditModeValidationFocus = false

  /**
   * Set to true after a scheduler loads successfully in view (read-only) mode.
   * The component observes this flag and focuses the Edit button once the
   * view-mode DOM is committed, then clears the flag.
   */
  @observable private $pendingViewModeFocus = false

  /**
   * True from the moment handleDrawerOnLoad begins until post-load validation
   * and any resulting navigation have both completed in the same action batch.
   * This bridges the microtask gap between drawerLoader.isLoading becoming false
   * and the handler's .then() running, preventing the read-only form from
   * flashing briefly before the drawer transitions to edit mode.
   */
  @observable private $drawerIsPostLoadValidating = false

  private readonly _reportsStoreManager: EmailDigestReportsStoreManager
  private _loadSchedulerForEditInFlight: Promise<void> | null = null
  private _loadSchedulerForEditSchedulerId: string | null = null

  /**
   * Index into the anonymous greeting keys, chosen once at construction time.
   * Plain private field — written once in the constructor and never mutated,
   * so making it observable would not trigger any re-computation.
   */
  private readonly _anonymousGreetingIndex: number

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof EmailDigestStore.SORT_COLUMNS)[number] {
    return EmailDigestStore.SORT_COLUMNS.some(column => column === field)
  }

  /**
   * Constructs a new EmailDigestStore instance
   */
  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<
      EmailDigestSchedulerEntity,
      EmailDigestSchedulerFilterKey
    > = {
      gridName: 'emailDigestSchedulers',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-email-digest-schedulers',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          description: 'description',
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
      searchAriaLabel: rootStore.i18nHelpers.t(
        'routes.emailDigest.searchAriaLabel'
      ),
      customEmptyMessage: {
        title: rootStore.i18nHelpers.t('routes.emailDigest.emptyState.title')
      },
      getRowId: (params: { data: EmailDigestSchedulerEntity }) => params.data.id
    }

    super(rootStore, config)

    this.drawerStore = new DrawerStore<EmailDigestSchedulerEntity>(rootStore, {
      type: 'drawer',
      closeRoute: '/email-digest'
    })

    const defaultEmailTitle = rootStore.i18nHelpers.t(
      `${TRANS_BASE_DRAWER}.fields.emailTitle.defaultValue`
    )
    this.drawerFormStore = new FormStore<
      typeof EmailDigestDrawerFormSchema.shape,
      EmailDigestDrawerFormState,
      EmailDigestDrawerFormField
    >(rootStore, {
      schema: EmailDigestDrawerFormSchema,
      runtimeDefaults: {
        emailTitle: defaultEmailTitle,
        timezone: this._defaultTimezone
      },
      fieldLabels: {
        description: 'routes.emailDigest.drawer.fields.description.label',
        emailTitle: 'routes.emailDigest.drawer.fields.emailTitle.label',
        recipients: 'routes.emailDigest.drawer.fields.recipients.label',
        startOnDate: 'routes.emailDigest.drawer.fields.startOnDate.label',
        time: 'routes.emailDigest.drawer.fields.time.label',
        timezone: 'routes.emailDigest.drawer.fields.timezone.label',
        frequency: 'routes.emailDigest.drawer.fields.frequency.label',
        status: 'routes.emailDigest.drawer.fields.status.label',
        customDays: 'routes.emailDigest.drawer.fields.custom.on',
        customInterval: 'routes.emailDigest.drawer.fields.custom.intervalLabel',
        customUnit: 'routes.emailDigest.drawer.fields.custom.unitLabel',
        customMonthlyPattern:
          'routes.emailDigest.drawer.fields.custom.monthlyPatternLabel',
        organizationIds: 'entity.contract.field.organizationIds.singular.title'
      },
      focusOnValidationFailure: true
    })

    this._reportsStoreManager = new EmailDigestReportsStoreManager(rootStore)

    this._anonymousGreetingIndex = Math.floor(
      Math.random() * ANONYMOUS_REPORT_GREETING_COUNT
    )

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /** Sets the current public report render mode from the route URL state. */
  @action
  setReportRenderMode(value: EmailDigestReportRenderMode): void {
    this.$reportRenderMode = value
  }

  /** Expands or collapses the interactive Policy Changes widget. */
  @action
  togglePoliciesChangesExpanded(): void {
    this.$isPoliciesChangesExpanded = !this.$isPoliciesChangesExpanded
  }

  /** Resets the Policy Changes widget to its default collapsed state. */
  @action
  resetPoliciesChangesExpanded(): void {
    this.$isPoliciesChangesExpanded = false
  }

  /**
   * Returns the EmailDigestReportsStore scoped to the given scheduler ID
   */
  getReportsStore(schedulerId: string) {
    return this._reportsStoreManager.getStore(schedulerId)
  }

  /**
   * Clears cached reports store for a specific scheduler.
   */
  clearReportsStore(schedulerId: string): void {
    this._reportsStoreManager.removeStore(schedulerId)
  }

  /**
   * Clears all cached reports stores (used when drawer closes/unmounts).
   */
  clearAllReportsStores(): void {
    this._reportsStoreManager.clearAll()
  }

  /**
   * Fetches the most recently generated report for a scheduler.
   * Returns null if no reports exist for the given scheduler.
   */
  async fetchLatestReport(
    schedulerId: string
  ): Promise<EmailDigestReportEntity | null> {
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow: 0,
      pageSize: 1,
      searchText: '',
      selectedFilters: { schedulerId: [schedulerId] },
      sortModel: { colId: 'generatedAt', sort: 'desc' },
      fieldMapping: EmailDigestReportsFieldMapping
    })

    const response =
      await this.environment.emailDigestRestService.getReports(queryParams)

    if (response.data.length === 0) {
      return null
    }

    return new EmailDigestReportEntity(response.data[0])
  }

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
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total schedules"
    return this.tPlural('routes.emailDigest.recordCount.totalSchedules', {
      count
    })
  }

  /**
   * Drawer Methods
   */

  /**
   * Initializes the drawer form for creating a new scheduler.
   */
  @action
  initializeDrawerForm(): void {
    this.resetDrawerForm()
    this.captureDrawerInitialState()
  }

  /**
   * Resets the drawer form to default values.
   * Also cancels any pending loadSchedulerForEdit request so that late responses
   * cannot repopulate drawerStore/drawerFormStore after the drawer has closed or
   * been reinitialised in create mode.
   */
  @action
  resetDrawerForm(): void {
    this.cancelStartOnDateDebounce()
    this._cancelLoadSchedulerForEdit()
    const defaultEmailTitle = this.t(
      `${TRANS_BASE_DRAWER}.fields.emailTitle.defaultValue`
    )
    this.drawerFormStore.clear({
      emailTitle: defaultEmailTitle,
      timezone: this._defaultTimezone
    })
    this.$debouncedStartOnDate = null
    this.$drawerBackendStatus = null
    this.$drawerLastDeliveryStatus = null
    this.$drawerLastDeliveryError = null
    this.$drawerIsEditMode = false
    this.$pendingEditModeValidationFocus = false
    this.$pendingViewModeFocus = false
    this.$drawerIsPostLoadValidating = false
    this.drawerLoader.reset()
    this.drawerSaveLoader.reset()
    this.drawerPreviewLoader.reset()
  }

  /**
   * Captures the current drawer form state as the initial state for change tracking
   */
  @action
  captureDrawerInitialState(): void {
    this.drawerFormStore.updateInitialState()
  }

  /**
   * Restores drawer fields from the captured initial snapshot.
   * Used when users discard unsaved changes while staying in the drawer flow.
   */
  @action
  restoreDrawerFormFromInitialState(): void {
    this.drawerFormStore.reset()
    this.drawerSaveLoader.reset()
    this.drawerPreviewLoader.reset()
  }

  /**
   * Marks the form as just saved to prevent unsaved changes prompt
   */
  @action
  markAsSaved(): void {
    this.captureDrawerInitialState()
  }

  /**
   * Validates the drawer form.
   *
   * The past date/time check is a create-only constraint and is opt-in via
   * `enforcePastDateTimeCheck`. Callers that know they are in edit mode
   * (e.g. `handleSave`) pass `false`; callers in create mode pass `true`.
   * This avoids any reliance on observable state being correctly set by
   * the time validation runs.
   *
   * Passing skipFocus = true suppresses the automatic
   * focusFirstInvalidControl() call. Use when navigation is about to change
   * the DOM (e.g. view → edit transition) and focus will be deferred via
   * pendingEditModeValidationFocus instead.
   */
  @action
  validateDrawerForm(
    enforcePastDateTimeCheck: boolean,
    skipFocus = false
  ): boolean {
    this.drawerFormStore.clearAllErrors()
    const isSchemaValid = this.drawerFormStore.validateAll(undefined, skipFocus)

    if (
      enforcePastDateTimeCheck &&
      !this.drawerFormStore.isInvalid('startOnDate') &&
      !this.drawerFormStore.isInvalid('time') &&
      !this.drawerFormStore.isInvalid('timezone')
    ) {
      const pastDateTimeError = this._getPastDateTimeError()
      if (pastDateTimeError) {
        this.drawerFormStore.setCustomError('time', pastDateTimeError)
        return false
      }
    }

    return isSchemaValid
  }

  /**
   * Builds the scheduler API payload from the current drawer form state.
   * Throws synchronously if required fields are absent or invalid.
   */
  private _buildSchedulerPayload(): {
    existingId: string | undefined
    createPayload: EmailDigestDomain.EmailDigestSchedulersCreateRequest
    updatePayload: EmailDigestDomain.EmailDigestSchedulersUpdateRequest
  } {
    const form = this.drawerFormStore.getParsedValues()
    const {
      startOnDate,
      time,
      timezone,
      frequency,
      description,
      emailTitle,
      organizationIds
    } = form

    if (!startOnDate || !time) {
      throw new Error('Start date and time are required')
    }

    // Validate the free-form string from the form against the domain enum so
    // the value is narrowed to the scheduler frequency union without a cast.
    const frequencyResult =
      EmailDigestDomain.validators.EmailDigestSchedulerFrequencyEnum.safeParse(
        frequency
      )

    if (!frequencyResult.success) {
      throw new Error(`Invalid frequency: ${frequency}`)
    }

    const status = form.status
    if (!status) {
      throw new Error('Status is required')
    }

    const recipients = this._parseRecipients()
    this._assertRecipientsCanBeSaved(recipients)
    const startOn = this._combineDateTime(startOnDate, time, timezone)
    const typedFrequency = frequencyResult.data

    const draft = new EmailDigestSchedulerDraftEntity({
      description,
      emailTitle,
      recipients,
      startOn,
      timezone,
      frequency: typedFrequency,
      status,
      organizationIds,
      customDays: form.customDays,
      customInterval: form.customInterval,
      customUnit: form.customUnit,
      customMonthlyPattern: form.customMonthlyPattern
    })

    return {
      existingId: this.drawerStore.data?.id,
      createPayload: draft.createPayload,
      updatePayload: draft.updatePayload
    }
  }

  /**
   * Saves the drawer scheduler (create or update).
   * State mutations happen in synchronous @action callbacks;
   * async work is plain promise chaining to avoid the MobX async-action anti-pattern.
   */
  saveDrawerScheduler(): Promise<void> {
    this.drawerSaveLoader.setIsLoading(true)

    let apiCall: Promise<void>
    let existingId: string | undefined
    let updatedScheduler: Nullish<EmailDigestDomain.EmailDigestSchedulers> =
      null
    try {
      const payload = this._buildSchedulerPayload()
      existingId = payload.existingId

      apiCall = existingId
        ? this.environment.emailDigestRestService
            .updateScheduler(existingId, payload.updatePayload)
            .then(response => {
              updatedScheduler = response
            })
        : this.environment.emailDigestRestService
            .createScheduler(payload.createPayload)
            .then(() => {
              updatedScheduler = null
            })
    } catch (error) {
      this.logger.error('Failed to build scheduler payload:', error)
      this.drawerSaveLoader.setError(error)
      return Promise.reject(error)
    }

    const syncDrawerAfterSave = (): Promise<void> => {
      if (!existingId) {
        this.markAsSaved()
        return Promise.resolve()
      }

      return Promise.resolve().then(
        action(() => {
          if (updatedScheduler) {
            this._applySchedulerToDrawerForm(updatedScheduler)
            return
          }

          // Save already succeeded; keep success path intact and avoid
          // showing stale delivery/backend errors in the active drawer.
          this.logger.warn('Missing updateScheduler response after save', {
            phase: 'post_save_apply_response',
            schedulerId: existingId
          })
          this._clearDrawerFailureStateAfterSuccessfulSave()
          this.markAsSaved()
        })
      )
    }

    return apiCall
      .then(() => this.refreshGrid())
      .then(syncDrawerAfterSave)
      .catch(
        action((error: unknown) => {
          this.logger.error('Failed to save scheduler:', error)
          this.drawerSaveLoader.setError(error)
          throw error
        })
      )
      .finally(
        action(() => {
          this.drawerSaveLoader.setIsLoading(false)
        })
      )
  }

  /**
   * Generates a preview report for the current drawer form state without saving or sending emails.
   * Validates the form first, then calls the preview endpoint and opens the report in a new tab.
   * Rejects on any error so the caller is responsible for surfacing feedback to the user.
   */
  previewDrawerScheduler(): Promise<void> {
    // Preview should always be allowed regardless of whether the start date is
    // in the past — the user is generating a report, not scheduling a future run.
    const isValid = this.validateDrawerForm(false)
    if (!isValid) {
      return Promise.resolve()
    }

    this.drawerPreviewLoader.setIsLoading(true)

    let createPayload: EmailDigestDomain.EmailDigestSchedulersCreateRequest
    try {
      ;({ createPayload } = this._buildSchedulerPayload())
    } catch (error) {
      this.logger.error('Failed to build preview payload:', error)
      this.drawerPreviewLoader.setError(error)
      this.drawerPreviewLoader.setIsLoading(false)
      return Promise.reject(error)
    }

    return this.environment.emailDigestRestService
      .createSchedulerPreview(createPayload)
      .then(preview => {
        const location = this.rootStore.router.buildLocation({
          to: '/public/email-digest-report/$reportId',
          params: { reportId: preview.reportId },
          search: { access_token: preview.accessToken }
        })
        window.open(`${window.location.origin}${location.href}`, '_blank')
      })
      .catch(
        action((error: unknown) => {
          this.logger.error('Failed to create scheduler preview:', error)
          this.drawerPreviewLoader.setError(error)
          throw error
        })
      )
      .finally(
        action(() => {
          this.drawerPreviewLoader.setIsLoading(false)
        })
      )
  }

  /**
   * Populates the drawer form with fetched scheduler data.
   * Extracted as a dedicated @action so that all observable mutations
   * happen inside a single synchronous action boundary (MobX best practice).
   */
  @action
  private _applySchedulerToDrawerForm(
    schedulerData: Awaited<
      ReturnType<
        typeof this.environment.emailDigestRestService.getSchedulerById
      >
    >
  ): void {
    const scheduler = new EmailDigestSchedulerEntity(schedulerData)
    this.drawerStore.setData(scheduler)

    const timezone = schedulerData.timezone || 'UTC'

    const startOnDateTime = DateTime.fromISO(schedulerData.start_on, {
      zone: timezone
    })
    const startDate = startOnDateTime.toISODate()
    const startTime = startOnDateTime.toFormat('HH:mm')

    // Determine custom unit
    let customUnit: EmailDigestCustomUnit = scheduler.customUnit || 'week'
    if (scheduler.frequency === 'custom') {
      if (scheduler.customUnit) {
        customUnit = scheduler.customUnit
      } else if (scheduler.customDays && scheduler.customDays.length > 0) {
        customUnit = 'week'
      } else if (scheduler.customMonthlyPattern) {
        customUnit = 'month'
      }
    }

    // Normalize organization IDs (mirrors setDrawerOrganizationIds logic)
    const normalizedOrgIds = [...scheduler.organizationIds].sort()

    // Set non-form metadata observables
    this.$drawerBackendStatus = scheduler.status
    this.$drawerLastDeliveryStatus = scheduler.lastDeliveryStatus
    this.$drawerLastDeliveryError = scheduler.lastDeliveryError

    this.drawerFormStore.resetTo({
      description: scheduler.description,
      emailTitle: schedulerData.email_title || '',
      recipients: scheduler.recipients.join(', '),
      startOnDate: startDate,
      time: startTime,
      timezone,
      frequency: scheduler.frequency,
      status: scheduler.status === 'error' ? 'inactive' : scheduler.status,
      customDays: scheduler.customDays || [],
      customInterval: scheduler.customInterval || 1,
      customUnit,
      customMonthlyPattern: scheduler.customMonthlyPattern || 'dayOfMonth',
      organizationIds: normalizedOrgIds
    })
    // Sync the debounced value immediately — no typing in progress, display
    // calculations should reflect the just-loaded date right away.
    this.cancelStartOnDateDebounce()
    this.setDebouncedStartOnDate(startDate)
  }

  /**
   * Loads a scheduler by ID for editing.
   * Loading-state mutations use synchronous @action callbacks;
   * the API call itself is a plain promise to avoid the MobX async-action anti-pattern.
   */
  loadSchedulerForEdit(schedulerId: string): Promise<void> {
    // Mark edit mode before the in-flight guard so that if the guard short-circuits
    // (e.g. React StrictMode runs the effect cleanup + re-run while a request is still
    // pending), $drawerIsEditMode is still restored to true even though we reuse the
    // existing promise. Without this, resetDrawerForm() in the cleanup sets the flag
    // to false and the in-flight guard would return before ever resetting it to true,
    // leaving the date picker incorrectly restricted to future dates only.
    this._setDrawerEditMode(true)

    if (
      this._loadSchedulerForEditInFlight &&
      this._loadSchedulerForEditSchedulerId === schedulerId
    ) {
      return this._loadSchedulerForEditInFlight
    }
    this.drawerLoader.setIsLoading(true)

    const request = this.environment.emailDigestRestService
      .getSchedulerById(schedulerId)
      .then(
        action(schedulerData => {
          if (this._loadSchedulerForEditSchedulerId !== schedulerId) {
            return
          }
          this._applySchedulerToDrawerForm(schedulerData)
        })
      )
      .catch(
        action((error: unknown) => {
          if (this._loadSchedulerForEditSchedulerId !== schedulerId) {
            // Request was canceled or superseded — swallow silently so the
            // caller's .catch and any upstream toast handlers are not triggered
            // after the drawer has already closed or reloaded.
            return
          }
          this.rootStore.logger.error(
            'Failed to load scheduler for edit:',
            error
          )
          this.drawerLoader.setError(
            error instanceof Error ? error : new Error(String(error))
          )
          throw error
        })
      )
      .finally(
        action(() => {
          if (this._loadSchedulerForEditSchedulerId === schedulerId) {
            this.drawerLoader.setIsLoading(false)
            this._loadSchedulerForEditInFlight = null
            this._loadSchedulerForEditSchedulerId = null
          }
        })
      )

    this._loadSchedulerForEditInFlight = request
    this._loadSchedulerForEditSchedulerId = schedulerId

    return request
  }

  /**
   * Deletes a scheduler by ID and refreshes the grid.
   * Plain promise chain — no observable mutations so no @action wrapper needed.
   */
  deleteScheduler(schedulerId: string): Promise<void> {
    return this.environment.emailDigestRestService
      .deleteScheduler(schedulerId)
      .then(() => this.refreshGrid())
  }

  @action
  private _setDrawerEditMode(value: boolean): void {
    this.$drawerIsEditMode = value
  }

  /**
   * Invalidates any pending loadSchedulerForEdit request so that the eventual
   * response becomes a no-op. Must be called synchronously (within @action
   * context) before clearing other observable state — the scheduler-ID sentinel
   * is what the in-flight .then/.catch/.finally blocks use to decide whether to
   * apply their mutations.
   */
  private _cancelLoadSchedulerForEdit(): void {
    this._loadSchedulerForEditSchedulerId = null
    this._loadSchedulerForEditInFlight = null
  }

  /**
   * Clears drawer-only failure metadata after a successful update.
   *
   * The backend error/delivery fields reflect the *previous* failed run and
   * are loaded when opening the drawer. Once the user saves corrections,
   * keeping those fields in the current drawer session can show a stale error
   * alert despite a successful save.
   */
  @action
  private _clearDrawerFailureStateAfterSuccessfulSave(): void {
    this.$drawerBackendStatus = null
    this.$drawerLastDeliveryStatus = null
    this.$drawerLastDeliveryError = null
  }

  /**
   * Returns an error message when the scheduled date/time is in the past,
   * or null when the values are valid or incomplete.
   * Only called in create mode — edit mode has no temporal restriction.
   */
  private _getPastDateTimeError(): string | null {
    const startOnDate = this.drawerFormStore.getValue('startOnDate')
    const time = this.drawerFormStore.getValue('time')
    const timezone = this.drawerFormStore.getValue('timezone')

    if (!startOnDate || !time) return null

    const tz = timezone || getLocalTimeZone()
    const scheduled = DateTime.fromFormat(
      `${startOnDate} ${time}`,
      'yyyy-MM-dd HH:mm',
      { zone: tz }
    )
    if (scheduled.isValid && scheduled <= DateTime.now()) {
      return this.t('validation.time.pastDateTime')
    }
    return null
  }

  /**
   * Returns the browser's local timezone (IANA identifier) when it is present
   * in our supported TIMEZONE_OPTIONS list, or falls back to "UTC".
   *
   * The Intl API is not always reliable — it can be blocked by strict privacy
   * settings, VPNs, or return an alias not present in our dropdown (e.g.
   * "America/Indiana/Indianapolis"). Using "UTC" as the fallback prevents the
   * timezone field from ever being blank on form init.
   */
  private get _defaultTimezone(): string {
    return detectBrowserTimezone(TIMEZONE_OPTIONS.map(o => o.value))
  }

  /**
   * Cancels any pending debounce timer for the startOnDate field.
   * Called internally on form reset/load, and by the handleStartOnDateChange
   * handler before scheduling a new debounce.
   */
  cancelStartOnDateDebounce(): void {
    if (this._startOnDateDebounceTimer !== null) {
      clearTimeout(this._startOnDateDebounceTimer)
      this._startOnDateDebounceTimer = null
    }
  }

  /**
   * Stores the debounce timer ID created by handleStartOnDateChange.
   * Allows cancelStartOnDateDebounce to clear it from both the handler
   * and internal store lifecycle methods (resetDrawerForm, loadSchedulerForEdit).
   */
  setStartOnDateDebounceTimer(timer: ReturnType<typeof setTimeout>): void {
    this._startOnDateDebounceTimer = timer
  }

  /**
   * Updates the debounced start-on date observable and clears the pending timer ref.
   * Called by the debounce callback in handleStartOnDateChange, and directly
   * during form load/reset to sync without delay.
   */
  @action
  setDebouncedStartOnDate(value: string | null): void {
    this._startOnDateDebounceTimer = null
    this.$debouncedStartOnDate = value
  }

  /**
   * Parses recipients from the textarea value (comma-separated only)
   */
  private _parseRecipients(): string[] {
    return parseRecipients(this.drawerFormStore.getValue('recipients'))
  }

  /**
   * Finds duplicate email addresses in the recipients list (case-insensitive)
   * and returns them lowercased.
   */
  private _findDuplicateEmails(emails: string[]): string[] {
    return findDuplicateEmails(emails)
  }

  /**
   * Defensive save-time guard to prevent invalid recipient payloads from being sent
   * even when save is called outside the normal validate->save UI path.
   */
  private _assertRecipientsCanBeSaved(recipients: string[]): void {
    const maxRecipients = EmailDigestStore.MAX_RECIPIENTS

    if (recipients.length === 0) {
      throw new Error('At least one recipient email is required')
    }

    if (recipients.length > maxRecipients) {
      throw new Error(
        `Too many recipients (${recipients.length}/${maxRecipients})`
      )
    }

    const invalidEmails = recipients.filter(email => !this._isValidEmail(email))
    if (invalidEmails.length > 0) {
      throw new Error(`Invalid recipient emails: ${invalidEmails.join(', ')}`)
    }

    const duplicates = this._findDuplicateEmails(recipients)
    if (duplicates.length > 0) {
      throw new Error(`Duplicate recipient emails: ${duplicates.join(', ')}`)
    }
  }

  /**
   * Validates an email address using the shared ValidEmailSchema from common library
   * This ensures consistent email validation across the platform
   */
  private _isValidEmail(email: string): boolean {
    return CommonDomain.validators.ValidEmailSchema.safeParse(email).success
  }

  /**
   * Combines date and time into an ISO string in the specified timezone
   * Input formats: date = "2026-02-09", time = "09:00", timezone = "America/New_York"
   * Output format: ISO 8601 string (UTC)
   *
   * This properly interprets the input date/time in the selected timezone,
   * ensuring the schedule runs at the intended time in that timezone.
   *
   * Example: If user selects "America/New_York" and inputs "9:00 AM",
   * the ISO string will represent 9:00 AM Eastern Time converted to UTC.
   */
  private _combineDateTime(
    dateStr: string,
    timeStr: string,
    timezone: string
  ): string {
    // Parse the date and time in the specified timezone using Luxon
    // dateStr format: "2026-02-09", timeStr format: "09:00"
    const dateTime = DateTime.fromFormat(
      `${dateStr} ${timeStr}`,
      'yyyy-MM-dd HH:mm',
      { zone: timezone }
    )

    // Validate that the DateTime is valid
    if (!dateTime.isValid) {
      this.logger.error(
        'Invalid date/time combination:',
        dateTime.invalidReason,
        dateTime.invalidExplanation
      )
      throw new Error(
        `Invalid date/time: ${dateStr} ${timeStr} in timezone ${timezone}`
      )
    }

    // Convert to ISO string in UTC format
    return dateTime.toUTC().toISO()
  }

  /**
   * Computed Properties
   */

  /** Current render mode for the public email digest report route. */
  @computed
  get reportRenderMode(): EmailDigestReportRenderMode {
    return this.$reportRenderMode
  }

  /** True when the report is in a non-screen render mode (email image capture or PDF export). */
  @computed
  get isPrintMode(): boolean {
    return this.$reportRenderMode !== EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE
  }

  /** True when the report is being rendered for PDF export or browser print. */
  @computed
  get isPdfRenderMode(): boolean {
    return this.$reportRenderMode === EmailDigestReportPrintRenderModes.pdf
  }

  @computed
  get drawerHasUnsavedChanges(): boolean {
    return this.drawerFormStore.hasChanges
  }

  /**
   * Whether navigation should be blocked due to unsaved drawer form changes.
   * Suppressed while the scheduler is still loading so transient form state during
   * data population never triggers the prompt.
   */
  @computed
  get shouldBlockNavigation(): boolean {
    if (this.drawerLoader.isLoading) return false
    return this.drawerHasUnsavedChanges
  }

  @computed
  get drawerIsSaving(): boolean {
    return this.drawerSaveLoader.isLoading
  }

  /**
   * True while edit/view drawer details should remain in loading/skeleton state.
   * Keeps UI from briefly showing read-only controls between async load and
   * validation-driven mode transitions.
   */
  @computed
  get drawerIsDetailsLoading(): boolean {
    return (
      this.drawerIsEditMode &&
      (this.drawerLoader.isLoading ||
        this.drawerIsPostLoadValidating ||
        (!this.drawerStore.data && !this.drawerLoader.isError))
    )
  }

  /** True when the drawer is operating in edit mode (an existing scheduler is being edited). */
  @computed
  get drawerIsEditMode(): boolean {
    return this.$drawerIsEditMode
  }

  /**
   * True when the component should focus the first invalid form control after
   * transitioning into edit mode (either on load or on Preview click in view mode).
   */
  @computed
  get pendingEditModeValidationFocus(): boolean {
    return this.$pendingEditModeValidationFocus
  }

  @action
  setPendingEditModeValidationFocus(value: boolean): void {
    this.$pendingEditModeValidationFocus = value
  }

  /**
   * True after a scheduler loads successfully in view mode. Cleared by the
   * component once it has focused the Edit button.
   */
  @computed
  get pendingViewModeFocus(): boolean {
    return this.$pendingViewModeFocus
  }

  @action
  setPendingViewModeFocus(value: boolean): void {
    this.$pendingViewModeFocus = value
  }

  @computed
  get drawerIsPostLoadValidating(): boolean {
    return this.$drawerIsPostLoadValidating
  }

  @action
  setDrawerPostLoadValidating(value: boolean): void {
    this.$drawerIsPostLoadValidating = value
  }

  /**
   * The minimum selectable start date for the date picker.
   * In create mode, restrict to today (no past dates).
   * In edit mode, return null so the picker imposes no lower bound — the
   * loaded start_on may already be in the past for an active schedule.
   */
  @computed
  get drawerMinStartOnDate(): CalendarDate | null {
    if (this.drawerIsEditMode) return null
    return this.todayInScheduleTimezone
  }

  /**
   * Whether organization data has finished loading but no organizations exist.
   */
  @computed
  get hasNoOrganizationsAvailable(): boolean {
    return (
      this.rootStore.stores.organizationsStore.hasOrganizationLoadCompleted &&
      !this.rootStore.stores.organizationsStore.hasOrganizations
    )
  }

  /**
   * All organizations available for selection, delegated from the singleton
   * OrganizationsStore. Exposed here so components that already hold a
   * reference to EmailDigestStore don't need to reach into useStores() for
   * organization data directly.
   */
  @computed
  get allOrganizations() {
    return this.rootStore.stores.organizationsStore.allOrganizations
  }

  /**
   * Map of organization ID → configured organization entity for O(1) lookups,
   * delegated from the singleton OrganizationsStore.
   */
  @computed
  get organizationById() {
    return this.rootStore.stores.organizationsStore.organizationById
  }

  /**
   * Checks if the scheduler has a backend error status (status === 'error').
   * Used to drive the status tag display logic (the status field shows 'inactive'
   * in the UI, but we preserve the backend state here for context).
   */
  @computed
  get drawerHasBackendError(): boolean {
    return this.$drawerBackendStatus === 'error'
  }

  /**
   * True when the drawer should surface the top-level backend/delivery error alert.
   */
  @computed
  get drawerShowErrorAlert(): boolean {
    return this.drawerHasDeliveryFailure || this.drawerHasBackendError
  }

  /**
   * Checks if the last delivery attempt resulted in any failure.
   * Covers both 'failure' (all recipients failed) and 'partial_success'
   * (at least one recipient failed). Used to show the error alert and
   * highlight the recipients field with a red border.
   */
  @computed
  get drawerHasDeliveryFailure(): boolean {
    const s = this.$drawerLastDeliveryStatus
    return s === 'failure' || s === 'partial_success'
  }

  /**
   * Invalid state for the recipients input, including delivery-failure highlighting.
   */
  @computed
  get drawerRecipientsFieldIsInvalid(): boolean {
    return (
      this.drawerFormStore.isInvalid('recipients') ||
      this.drawerHasDeliveryFailure
    )
  }

  /**
   * Returns the delivery error detail string (comma-separated failed recipients),
   * or null when no delivery failure is recorded.
   */
  @computed
  get drawerDeliveryError(): string | null {
    return this.$drawerLastDeliveryError || null
  }

  /**
   * Returns status options for the TagGroup selector
   * Only 'active' and 'inactive' are selectable (error is system-set)
   */
  @computed
  get statusOptions(): Array<{
    id: string
    label: string
    variant: BasicTagVariant
  }> {
    return [
      {
        id: 'active',
        label: this.t('routes.emailDigest.status.active'),
        variant: 'green'
      },
      {
        id: 'inactive',
        label: this.t('routes.emailDigest.status.inactive'),
        variant: 'light'
      }
    ]
  }

  /**
   * Returns frequency options for the drawer frequency selector.
   * 'custom' is excluded from the available options while it is on hold —
   * it is only included when the currently-loaded scheduler already uses it,
   * so that editing those existing schedulers remains possible.
   */
  @computed
  get drawerFrequencyOptions(): typeof FREQUENCY_OPTIONS {
    const currentFrequency = this.drawerFormStore.getValue('frequency')
    return FREQUENCY_OPTIONS.filter(
      option => option.value !== 'custom' || currentFrequency === 'custom'
    )
  }

  /**
   * Gets the day-of-month data for custom monthly pattern
   * Returns formatted string like "2nd" based on the current start date and timezone
   * Used for the "Monthly on the 2nd" pattern option
   * Returns an object with a dayWithOrdinal string, or null if required fields are missing
   */
  @computed
  get drawerCustomMonthlyDayOfMonthData(): { dayWithOrdinal: string } | null {
    const { startOnDate, timezone } = this.drawerFormStore.form
    if (!startOnDate || !timezone) {
      return null
    }

    const dateInTimezone = DateTime.fromISO(startOnDate, { zone: timezone })
    if (!dateInTimezone.isValid) {
      return null
    }

    const dayOfMonth = dateInTimezone.day
    const dayWithOrdinal = formatDayWithOrdinal(dayOfMonth)

    return { dayWithOrdinal }
  }

  /**
   * Gets the day-of-week data for custom monthly pattern
   * Returns translated occurrence and weekday name like "first Monday"
   * Used for the "Monthly on the first Monday" pattern option
   * Returns an object with weekOccurrenceTranslated and weekdayName, or null if required fields are missing
   */
  @computed
  get drawerCustomMonthlyDayOfWeekData(): {
    weekOccurrenceTranslated: string
    weekdayName: string
  } | null {
    const { startOnDate, timezone } = this.drawerFormStore.form
    if (!startOnDate || !timezone) {
      return null
    }

    const dateInTimezone = DateTime.fromISO(startOnDate, { zone: timezone })
    if (!dateInTimezone.isValid) {
      return null
    }

    const dayOfMonth = dateInTimezone.day
    const weekOfMonth = Math.ceil(dayOfMonth / 7)
    const weekdayName = dateInTimezone.weekdayLong ?? 'Monday'

    const weekOccurrenceKey = WEEK_OCCURRENCE_KEYS[weekOfMonth - 1]
      ? WEEK_OCCURRENCE_KEYS[weekOfMonth - 1]
      : WEEK_OCCURRENCE_KEYS[0]

    const { t } = this.rootStore.i18nHelpers

    return {
      weekOccurrenceTranslated: t(weekOccurrenceKey),
      weekdayName
    }
  }

  /**
   * Gets the translated label for the day-of-month pattern option
   * Returns "Monthly on the 2nd" format
   */
  @computed
  get drawerCustomMonthlyDayOfMonthLabel(): string | null {
    const data = this.drawerCustomMonthlyDayOfMonthData
    if (!data) return null

    return this.t(`${TRANS_BASE_DRAWER_CUSTOM}.monthlyDayOfMonth`, {
      dayWithOrdinal: data.dayWithOrdinal
    })
  }

  /**
   * Gets the translated label for the day-of-week pattern option
   * Returns "Monthly on the first Monday" format
   */
  @computed
  get drawerCustomMonthlyDayOfWeekLabel(): string | null {
    const data = this.drawerCustomMonthlyDayOfWeekData
    if (!data) return null

    return this.t(`${TRANS_BASE_DRAWER_CUSTOM}.monthlyDayOfWeek`, {
      weekOccurrence: data.weekOccurrenceTranslated,
      weekdayName: data.weekdayName
    })
  }

  /**
   * Returns today's date in the currently-selected schedule timezone, falling
   * back to the browser's local timezone when none is selected yet.
   * Depends on the observable `timezone` form field so MobX will invalidate
   * this (and all downstream @computed getters) whenever the timezone changes.
   */
  @computed
  get todayInScheduleTimezone(): CalendarDate {
    const tz = this.drawerFormStore.getValue('timezone') || getLocalTimeZone()
    return today(tz)
  }

  @computed
  get startOnDateAsCalendarDate() {
    const value = this.drawerFormStore.getValue('startOnDate')
    return value ? parseDate(value) : null
  }

  @action
  setStartOnDate(value: CalendarDate | null): void {
    const dateString = value ? value.toString() : null
    this.drawerFormStore.setValue('startOnDate', dateString)

    // When the date is set to today (in the selected timezone), auto-advance
    // the selected time if it is already in the past for that timezone, so the
    // persisted value always represents a future slot.
    if (value && value.toString() === this.todayInScheduleTimezone.toString()) {
      const currentTime = this.drawerFormStore.getValue('time')
      if (currentTime) {
        const [hours, minutes] = currentTime.split(':').map(Number)
        const tz =
          this.drawerFormStore.getValue('timezone') || getLocalTimeZone()
        const nowInTz = DateTime.now().setZone(tz)
        if (hours * 60 + minutes <= nowInTz.hour * 60 + nowInTz.minute) {
          const nextEnabled = this.timeOptionsWithDisabledState.find(
            opt => !opt.isDisabled
          )
          this.drawerFormStore.setValue('time', nextEnabled?.value ?? null)
        }
      }
    }
  }

  /**
   * Returns all 96 time options (15-min increments) with an `isDisabled` flag
   * set to true for any slot that falls at or before the current time when the
   * selected start date is today in the selected schedule timezone.
   * All slots are enabled for future dates.
   *
   * Note: the snapshot of current time is taken at the last observable change
   * to startOnDate or timezone, which is acceptable – users rarely hold the
   * form open long enough for the boundary to shift meaningfully.
   */
  @computed
  get timeOptionsWithDisabledState(): Array<{
    value: string
    label: string
    isDisabled: boolean
  }> {
    // In edit mode all slots are enabled: the loaded time may already be past
    // and there is no policy reason to restrict time choices when editing.
    if (this.drawerIsEditMode) {
      return this.timeOptions.map(opt => ({ ...opt, isDisabled: false }))
    }
    const startOnDate = this.drawerFormStore.getValue('startOnDate')
    const isToday = startOnDate === this.todayInScheduleTimezone.toString()
    if (!isToday) {
      return this.timeOptions.map(opt => ({ ...opt, isDisabled: false }))
    }
    const tz = this.drawerFormStore.getValue('timezone') || getLocalTimeZone()
    const nowInTz = DateTime.now().setZone(tz)
    const currentTotalMinutes = nowInTz.hour * 60 + nowInTz.minute
    return this.timeOptions.map(opt => {
      const [hours, minutes] = opt.value.split(':').map(Number)
      return { ...opt, isDisabled: hours * 60 + minutes <= currentTotalMinutes }
    })
  }

  @computed
  get drawerRecipientsCount(): number {
    return this._parseRecipients().length
  }

  @computed
  get drawerMaxRecipients(): number {
    return EmailDigestStore.MAX_RECIPIENTS
  }

  /**
   * Generates time options in 15-minute increments from 12:00 AM to 11:45 PM
   * Used for time picker in Email Digest drawer
   * MobX computed caching ensures this only runs once
   */
  @computed
  get timeOptions(): Array<{ value: string; label: string }> {
    return Array.from({ length: 96 }, (_, i) => {
      const hours = Math.floor(i / 4)
      const minutes = (i % 4) * 15
      const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours
      const amPm = hours < 12 ? 'AM' : 'PM'
      const value = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
      const label = `${displayHours}:${minutes.toString().padStart(2, '0')} ${amPm}`
      return { value, label }
    })
  }

  /**
   * Computes a human-readable schedule summary text
   * Example: "Every month on the 2nd at 9:00AM ET"
   * Returns null if required fields are missing
   *
   * NOTE: This uses customInterval and customUnit for preview display,
   * but these values are NOT sent to the backend yet.
   */
  @computed
  get drawerScheduleSummary(): string | null {
    const { frequency, time, timezone } = this.drawerFormStore.form
    const startOnDate = this.$debouncedStartOnDate

    // All fields must be present
    if (!frequency || !startOnDate || !time || !timezone) {
      return null
    }

    const { t } = this.rootStore.i18nHelpers

    // Parse the start date in the selected timezone to avoid UTC/local timezone shifts
    // startOnDate format: "2026-02-09"
    const dateInTimezone = DateTime.fromISO(startOnDate, { zone: timezone })

    if (!dateInTimezone.isValid) {
      this.logger.error(
        'Invalid date in drawerScheduleSummary:',
        dateInTimezone.invalidReason
      )
      return null
    }

    const dayOfMonth = dateInTimezone.day
    const dayWithOrdinal = formatDayWithOrdinal(dayOfMonth)

    // Format time from 24h to 12h format
    const formattedTime = format24HourTo12Hour(time)

    // Get timezone abbreviation from centralized library
    const tzAbbr = getTimezoneAbbreviation(timezone)

    // Build schedule text based on frequency
    switch (frequency) {
      case 'daily':
        return t('routes.emailDigest.drawer.scheduleSummary.daily', {
          time: formattedTime,
          timezone: tzAbbr
        })
      case 'weekly': {
        // Get weekday name in the selected timezone
        const dayOfWeek = dateInTimezone.toFormat('EEEE') // Full weekday name
        return t('routes.emailDigest.drawer.scheduleSummary.weekly', {
          dayOfWeek,
          time: formattedTime,
          timezone: tzAbbr
        })
      }
      case 'monthly':
        return t('routes.emailDigest.drawer.scheduleSummary.monthly', {
          dayWithOrdinal,
          time: formattedTime,
          timezone: tzAbbr
        })
      case 'quarterly':
        return t('routes.emailDigest.drawer.scheduleSummary.quarterly', {
          dayWithOrdinal,
          time: formattedTime,
          timezone: tzAbbr
        })
      case 'yearly': {
        // Get full month name and day for yearly (e.g., "February 1")
        const monthName = dateInTimezone.toFormat('MMMM') // Full month name
        const dayOfMonth = dateInTimezone.day
        return t('routes.emailDigest.drawer.scheduleSummary.yearly', {
          month: monthName,
          day: dayOfMonth,
          time: formattedTime,
          timezone: tzAbbr
        })
      }
      case 'custom': {
        const { customInterval, customUnit } = this.drawerFormStore.form

        // For week-based custom schedules, show the day names
        if (customUnit === 'week') {
          if (this.drawerFormStore.getValue('customDays').length === 0) {
            return null
          }

          const dayNames = this.drawerFormStore
            .getValue('customDays')
            .slice()
            .sort((a, b) => a - b)
            .map(day => t(WEEKDAY_SHORT_KEYS[day]))
            .join(', ')

          if (customInterval === 1) {
            return t('routes.emailDigest.drawer.scheduleSummary.customWeekly', {
              days: dayNames,
              time: formattedTime,
              timezone: tzAbbr
            })
          }

          return t(
            'routes.emailDigest.drawer.scheduleSummary.customWeeklyInterval',
            {
              interval: customInterval,
              days: dayNames,
              time: formattedTime,
              timezone: tzAbbr
            }
          )
        }

        // For month-based custom schedules
        if (customUnit === 'month') {
          const { customMonthlyPattern } = this.drawerFormStore.form

          // Calculate the appropriate label based on pattern
          let scheduleDescription: string

          if (customMonthlyPattern === 'dayOfWeek') {
            // Calculate which occurrence (first, second, etc.)
            const weekOfMonth = Math.ceil(dayOfMonth / 7)
            const weekOccurrence = WEEK_OCCURRENCE_KEYS[weekOfMonth - 1]
              ? t(WEEK_OCCURRENCE_KEYS[weekOfMonth - 1])
              : t(WEEK_OCCURRENCE_KEYS[0])
            const weekdayName = dateInTimezone.weekdayLong // e.g., "Monday"
            scheduleDescription = `${weekOccurrence} ${weekdayName}`
          } else {
            // dayOfMonth pattern
            scheduleDescription = dayWithOrdinal
          }

          if (customInterval === 1) {
            return t(
              'routes.emailDigest.drawer.scheduleSummary.customMonthly',
              {
                dayWithOrdinal: scheduleDescription,
                time: formattedTime,
                timezone: tzAbbr
              }
            )
          }

          return t(
            'routes.emailDigest.drawer.scheduleSummary.customMonthlyInterval',
            {
              interval: customInterval,
              dayWithOrdinal: scheduleDescription,
              time: formattedTime,
              timezone: tzAbbr
            }
          )
        }
        return null
      }
      default:
        return null
    }
  }

  /**
   * Computes the next scheduled send date
   * Returns null if required fields are missing
   * Uses Luxon to properly interpret the date/time in the selected timezone
   *
   * NOTE: This calculation uses customInterval and customUnit for preview purposes,
   * but the backend does NOT support these fields yet. The actual schedule execution
   * may differ from this preview until backend support is added.
   */
  @computed
  get drawerNextSendDate(): Date | null {
    const { frequency, time, timezone } = this.drawerFormStore.form
    const startOnDate = this.$debouncedStartOnDate

    if (!frequency || !startOnDate || !time || !timezone) {
      return null
    }

    // All frequency types (including custom weekly/monthly) are now delegated to
    // the shared calculateNextSendDate utility, which handles complete schedule
    // recurrence logic with timezone-aware arithmetic using date-fns-tz.
    // This ensures the client preview matches server behavior exactly.
    // Narrow the free-form form string to the frequency enum via the domain
    // validator; an unrecognized value means the schedule is not previewable.
    const frequencyResult =
      EmailDigestDomain.validators.EmailDigestSchedulerFrequencyEnum.safeParse(
        frequency
      )

    if (!frequencyResult.success) {
      return null
    }

    let startOn: string
    try {
      startOn = this._combineDateTime(startOnDate, time, timezone)
    } catch (err) {
      this.logger.error('Invalid date/time in drawerNextSendDate:', err)
      return null
    }

    try {
      return calculateNextSendDate({
        scheduler: {
          frequency: frequencyResult.data,
          start_on: startOn,
          timezone,
          custom_days: this.drawerFormStore.getValue('customDays'),
          custom_interval: this.drawerFormStore.getValue('customInterval'),
          custom_unit: this.drawerFormStore.getValue('customUnit'),
          custom_monthly_pattern: this.drawerFormStore.getValue(
            'customMonthlyPattern'
          )
        }
      })
    } catch (err) {
      this.logger.error('Failed to calculate next send date:', err)
      return null
    }
  }

  /**
   * Gets a formatted display string for the next send date and time
   * Returns null if required fields are missing
   */
  @computed
  get drawerNextSendDisplay(): string | null {
    const nextSendDate = this.drawerNextSendDate
    const timezone = this.drawerFormStore.getValue('timezone')

    if (!nextSendDate || !timezone) {
      return null
    }

    return formatDateTimeWithTimezone(nextSendDate, timezone)
  }

  @action
  setDrawerCustomUnit(value: EmailDigestCustomUnit): void {
    this.drawerFormStore.setValue('customUnit', value)
    // Reset days when switching to month
    if (value === 'month') {
      this.drawerFormStore.setValue('customDays', [])
    }
  }

  @action
  toggleDrawerCustomDay(day: number): void {
    const current = this.drawerFormStore.getValue('customDays')
    const index = current.indexOf(day)
    const newDays =
      index > -1
        ? current.filter(d => d !== day)
        : [...current, day].sort((a, b) => a - b)
    this.drawerFormStore.setValue('customDays', newDays)
    // The "no days selected" error is surfaced on the frequency field; clear it
    // when the user interacts with the day buttons so it doesn't linger.
    if (this.drawerFormStore.isInvalid('frequency')) {
      this.drawerFormStore.setValue(
        'frequency',
        this.drawerFormStore.getValue('frequency')
      )
    }
  }

  /**
   * Returns a translated string keyed by the report's stored frequency under `keyPrefix`.
   * Uses the `custom` sub-key when frequency is null (not yet loaded) or explicitly 'custom'.
   * keyPrefix is the base translation key path
   * (e.g. 'routes.emailDigestReport.header.periodByFrequency') and
   * defaultValue is the fallback string returned when no translation is found.
   */
  private _frequencyT(keyPrefix: string, defaultValue: string): string {
    const frequency = this.$reportDetails?.frequency
    const { tUnsafe } = this.rootStore.i18nHelpers
    const suffix = !frequency || frequency === 'custom' ? 'custom' : frequency
    return tUnsafe(`${keyPrefix}.${suffix}`, defaultValue)
  }

  @computed
  get publicReport(): EmailDigestDomain.EmailDigestReportsPublicResponse | null {
    return this.$publicReport
  }

  @computed
  get publicReportLoading(): boolean {
    return this.$publicReportLoading
  }

  @computed
  get publicReportError(): Error | null {
    return this.$publicReportError
  }

  /**
   * Loads a public email digest report by ID and access token.
   * Validates the token server-side — sets error state on failure (invalid token, not found).
   * Loading-state mutations use synchronous @action callbacks to avoid the MobX async-action anti-pattern.
   */
  @action
  loadPublicReport(reportId: string, accessToken: string): Promise<void> {
    this.$publicReportLoading = true
    this.$publicReportError = null
    this.$publicReport = null

    return this.environment.emailDigestRestService
      .getPublicReport(reportId, accessToken)
      .then(
        action(report => {
          this.$publicReport = report
        })
      )
      .catch(
        action((error: unknown) => {
          this.$publicReportError =
            error instanceof Error ? error : new Error(String(error))
        })
      )
      .finally(
        action(() => {
          this.$publicReportLoading = false
        })
      )
  }

  @computed
  get reportStartDate(): CalendarDate | null {
    return this.$reportDetails?.reportStartDate ?? null
  }

  @computed
  get reportStartDateFormatted(): Nullish<string> {
    const date = this.reportStartDate
    if (!date) return null
    return this.t('common.dates.standard', {
      date: dateValueToNativeDate(date)
    })
  }

  /**
   * True only when both reportStartDate and reportEndDate are available,
   * preventing the header from rendering a malformed "–" range while loading.
   */
  @computed
  get hasReportDateRange(): boolean {
    return this.reportStartDate != null && this.reportEndDate != null
  }

  /**
   * Returns a translated "Last <period>" label driven by the report's stored frequency.
   * Falls back to "Last Period" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get reportPeriodLabel(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.header.periodByFrequency`,
      'Last Period'
    )
  }

  /**
   * Returns a translated "AT A GLANCE" title driven by the report's stored frequency.
   * Falls back to "AT A GLANCE" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get reportPeriodAtAGlanceTitle(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.atAGlance.titleByFrequency`,
      'AT A GLANCE'
    )
  }

  /**
   * Returns a frequency-driven subtitle for the Action Items widget.
   * Falls back to "Last Period" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get actionItemsSubtitle(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.actionItems.subtitleByFrequency`,
      'Sorted by potential revenue in the last period'
    )
  }

  /**
   * Returns a frequency-driven subtitle for the Key Updates widget.
   * Falls back to "Last Period" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get keyUpdatesSubtitle(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.keyUpdates.subtitleByFrequency`,
      'Top 3 high-value denials recovered in the last period'
    )
  }

  /**
   * Returns a frequency-driven subtitle for the Top Denial Insights sub-widget.
   * Falls back to "Last Period" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get topDenialInsightsSubtitle(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.topDenialInsights.subtitleByFrequency`,
      'Most common denial patterns identified in the last period'
    )
  }

  /**
   * Returns a frequency-driven subtitle for the Policy Changes sub-widget.
   * Falls back to "Last Period" when frequency is 'custom' or not yet loaded.
   */
  @computed
  get policyChangesSubtitle(): string {
    return this._frequencyT(
      `${TRANS_BASE_REPORT}.policyChanges.subtitleByFrequency`,
      'Payer updates affecting your claims in the last period'
    )
  }

  /**
   * Returns the greeting text for the report header.
   * When the viewer is authenticated and has a first name, returns the
   * personalised "Hey, {firstName}!" greeting.
   * When accessed via a public token without a logged-in user, falls back to
   * one of the anonymous greetings (e.g. "Hey there!", "Howdy!") that was
   * randomly chosen once at store construction time.
   */
  @computed
  get greetingText(): string {
    const firstName = this.rootStore.stores.userStore.userNameFirst
    if (firstName) {
      return this.rootStore.i18nHelpers.t(`${TRANS_BASE_REPORT}.greeting.hey`, {
        firstName
      })
    }
    return this.rootStore.i18nHelpers.tUnsafe(
      `${TRANS_BASE_REPORT}.greeting.anonymous.${this._anonymousGreetingIndex}`,
      'Hey there!'
    )
  }

  @computed
  get reportEndDate(): CalendarDate | null {
    return this.$reportDetails?.reportEndDate ?? null
  }

  @computed
  get reportEndDateFormatted(): Nullish<string> {
    const date = this.reportEndDate
    if (!date) return null
    return this.t('common.dates.standard', {
      date: dateValueToNativeDate(date)
    })
  }

  /**
   * Formatted label for the report date header.
   * Returns null when either bound is unavailable (e.g. still loading).
   * Returns a single date string when the range spans exactly one day.
   * Returns a "start – end" range string otherwise.
   */
  @computed
  get reportDateLabel(): string | null {
    const startDate = this.reportStartDate
    const endDate = this.reportEndDate
    const startFormatted = this.reportStartDateFormatted
    const endFormatted = this.reportEndDateFormatted
    if (!startDate || !endDate || !startFormatted || !endFormatted) return null
    if (startDate.compare(endDate) === 0) {
      return startFormatted
    }
    return this.t(`${TRANS_BASE_REPORT}.header.dateRange`, {
      startDate: startFormatted,
      endDate: endFormatted
    })
  }

  /**
   * Maximum number of org name tags to render in the report header before showing the overflow count.
   */
  static readonly MAX_REPORT_ORG_TAGS = 3

  /**
   * Organization names for this report.
   * Falls back to IDs for older reports that lack stored names.
   * Empty array means "all organizations".
   */
  @computed
  get reportOrganizationNames(): readonly string[] {
    return this.$reportDetails?.organizationNames ?? []
  }

  /**
   * Organization IDs for this report. Null means the report was generated for all organizations.
   */
  @computed
  get reportOrganizationIds(): readonly string[] | null {
    return this.$reportDetails?.organizationIds ?? null
  }

  /**
   * The org names to display as visible tags in the report header (up to MAX_REPORT_ORG_TAGS).
   */
  @computed
  get reportOrganizationTagsVisible(): readonly string[] {
    return this.reportOrganizationNames.slice(
      0,
      EmailDigestStore.MAX_REPORT_ORG_TAGS
    )
  }

  /**
   * Number of org names that overflow beyond the visible tags cap.
   * Zero when all fit within MAX_REPORT_ORG_TAGS.
   */
  @computed
  get reportOrganizationTagsOverflowCount(): number {
    return Math.max(
      0,
      this.reportOrganizationNames.length - EmailDigestStore.MAX_REPORT_ORG_TAGS
    )
  }

  /**
   * Org names that overflow beyond the visible tags cap in the report header.
   * Empty when all fit within MAX_REPORT_ORG_TAGS.
   */
  @computed
  get reportOrganizationTagsOverflow(): readonly string[] {
    return this.reportOrganizationNames.slice(
      EmailDigestStore.MAX_REPORT_ORG_TAGS
    )
  }

  // ---------------------------------------------------------------------------
  // Report Details (interactive landing page)
  // ---------------------------------------------------------------------------

  @computed
  get reportDetails(): EmailDigestReportDetailsEntity | null {
    return this.$reportDetails
  }

  /** Whether the at-a-glance widget has data to render. False when the report was generated without last-period data. */
  @computed
  get hasAtAGlanceData(): boolean {
    return this.$reportDetails?.hasLastPeriodData ?? false
  }

  /** Whether the action items widget has denial claims to render. */
  @computed
  get hasActionItemsData(): boolean {
    return this.topNewDenialClaims.length > 0
  }

  /** Whether the key updates widget has resolved claims to render. */
  @computed
  get hasTopClaimsResolvedData(): boolean {
    return this.topClaimsResolved.length > 0
  }

  /** Whether the top denial insights sub-widget has data to render. */
  @computed
  get hasTopDenialInsightsData(): boolean {
    return this.topDenialInsightsTotalDenials !== null
  }

  @computed
  get reportTitle(): string | null {
    return this.$reportDetails?.emailTitle ?? null
  }

  /** Top new denial claim entities for the Action Items widget, or empty when absent. */
  @computed
  get topNewDenialClaims(): readonly TopNewDenialClaimEntity[] {
    return this.$reportDetails?.topNewDenialClaims ?? []
  }

  /**
   * Consolidated denial codes indexed by claim ID for Top New Denial Claims rows.
   * Keeps lookup O(1) for row rendering and avoids repeated list scans in TSX.
   */
  @computed
  get topNewDenialClaimDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topNewDenialClaimDenialCodeMaps.byClaimId
  }

  /** Visible denial code badges per claim ID (capped to MAX_EMAIL_DIGEST_WIDGET_DENIAL_CODES). */
  @computed
  get topNewDenialClaimVisibleDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topNewDenialClaimDenialCodeMaps.visibleByClaimId
  }

  /** Overflow denial code badges per claim ID (rendered in the +N tooltip). */
  @computed
  get topNewDenialClaimOverflowDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topNewDenialClaimDenialCodeMaps.overflowByClaimId
  }

  /** Visible denial codes for a Top New Denial Claims row. */
  getTopNewDenialClaimVisibleDenialCodes(
    claimId: number
  ): readonly ConsolidatedDenialCode[] {
    return this.topNewDenialClaimVisibleDenialCodesByClaimId.get(claimId) ?? []
  }

  /** Overflow denial codes for a Top New Denial Claims row. */
  getTopNewDenialClaimOverflowDenialCodes(
    claimId: number
  ): readonly ConsolidatedDenialCode[] {
    return this.topNewDenialClaimOverflowDenialCodesByClaimId.get(claimId) ?? []
  }

  /** Overflow denial code count for a Top New Denial Claims row. */
  getTopNewDenialClaimOverflowDenialCodesCount(claimId: number): number {
    return this.getTopNewDenialClaimOverflowDenialCodes(claimId).length
  }

  /** Claim IDs for all top new denial claims — used to pre-filter the claim flow when navigating via "View claims". */
  @computed
  get topNewDenialClaimIds(): readonly number[] {
    return this.topNewDenialClaims.map(c => c.claimId)
  }

  /**
   * Fully-serialized URL for the "View claims" link in the Action Items widget.
   * Pre-filters the claim flow by all top new denial claim IDs.
   * Setting href to this value ensures new-tab / copy-link behavior opens the
   * same filtered view instead of the unfiltered claim flow index.
   */
  @computed
  get topNewDenialClaimsUrl(): string {
    const ids = this.topNewDenialClaimIds
    return this._buildClaimFlowUrl(
      ids.length ? { claimIds: ids.map(String) } : {}
    )
  }

  /**
   * Builds the claim flow URL pre-filtered to a single claim ID.
   * Used by widget rows so that each row link carries the correct href,
   * enabling right-click → "Open in new tab" and keyboard navigation.
   */
  getClaimUrl(claimId: number): string {
    return this._buildClaimFlowUrl({ claimIds: [String(claimId)] })
  }

  /** Top resolved claim entities for the Key Updates widget, or empty when absent. */
  @computed
  get topClaimsResolved(): readonly TopClaimsResolvedEntity[] {
    return this.$reportDetails?.topClaimsResolved ?? []
  }

  /**
   * Consolidated denial codes indexed by claim ID for Top Claims Resolved rows.
   * Keeps lookup O(1) for row rendering and avoids repeated list scans in TSX.
   */
  @computed
  get topClaimsResolvedDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topClaimsResolvedDenialCodeMaps.byClaimId
  }

  /** Visible denial code badges per claim ID (capped to MAX_EMAIL_DIGEST_WIDGET_DENIAL_CODES). */
  @computed
  get topClaimsResolvedVisibleDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topClaimsResolvedDenialCodeMaps.visibleByClaimId
  }

  /** Overflow denial code badges per claim ID (rendered in the +N tooltip). */
  @computed
  get topClaimsResolvedOverflowDenialCodesByClaimId(): ReadonlyMap<
    number,
    readonly ConsolidatedDenialCode[]
  > {
    return this.topClaimsResolvedDenialCodeMaps.overflowByClaimId
  }

  /** Visible denial codes for a Top Claims Resolved row. */
  getTopClaimsResolvedVisibleDenialCodes(
    claimId: number
  ): readonly ConsolidatedDenialCode[] {
    return this.topClaimsResolvedVisibleDenialCodesByClaimId.get(claimId) ?? []
  }

  /** Overflow denial codes for a Top Claims Resolved row. */
  getTopClaimsResolvedOverflowDenialCodes(
    claimId: number
  ): readonly ConsolidatedDenialCode[] {
    return this.topClaimsResolvedOverflowDenialCodesByClaimId.get(claimId) ?? []
  }

  /** Overflow denial code count for a Top Claims Resolved row. */
  getTopClaimsResolvedOverflowDenialCodesCount(claimId: number): number {
    return this.getTopClaimsResolvedOverflowDenialCodes(claimId).length
  }

  @computed
  private get topNewDenialClaimDenialCodeMaps(): DenialCodeMapSet {
    return this._buildDenialCodeMaps(this.topNewDenialClaims)
  }

  @computed
  private get topClaimsResolvedDenialCodeMaps(): DenialCodeMapSet {
    return this._buildDenialCodeMaps(this.topClaimsResolved)
  }

  /** Claim IDs for all top resolved claims — used to pre-filter the claim flow when navigating via "View claims". */
  @computed
  get topClaimsResolvedIds(): readonly number[] {
    return this.topClaimsResolved.map(c => c.claimId)
  }

  /**
   * Fully-serialized URL for the "View claims" link in the Key Updates widget.
   * Pre-filters the claim flow by all top resolved claim IDs.
   * Setting href to this value ensures new-tab / copy-link behavior opens the
   * same filtered view instead of the unfiltered claim flow index.
   */
  @computed
  get topClaimsResolvedUrl(): string {
    const ids = this.topClaimsResolvedIds
    return this._buildClaimFlowUrl(
      ids.length ? { claimIds: ids.map(String) } : {}
    )
  }

  /** Formatted total recovered amount for the Key Updates widget, e.g. "$500K". */
  @computed
  get totalRecoveredAmountFormatted(): string | null {
    return this.$reportDetails?.totalRecoveredAmountFormatted ?? null
  }

  /** Total denials count for the Top Denial Insights sub-widget. */
  @computed
  get topDenialInsightsTotalDenials(): number | null {
    return this.$reportDetails?.topDenialInsightsTotalDenials ?? null
  }

  /** Payer name with most denied claims for the Top Denial Insights sub-widget. */
  @computed
  get topDenialInsightsPayerName(): string | null {
    return this.$reportDetails?.topDenialInsightsPayerName ?? null
  }

  /** Denial code with most denied claims for the Top Denial Insights sub-widget. */
  @computed
  get topDenialInsightsCode(): string | null {
    return this.$reportDetails?.topDenialInsightsCode ?? null
  }

  @computed
  get canNavigateTopDenialInsightsCodeClaims(): boolean {
    return this.topDenialInsightsCode !== null
  }

  /**
   * Fully-serialized URL for the "View claims" link in the Top Denial Insights payer panel.
   * Pre-filters the claim flow by the payer with most denied claims.
   */
  @computed
  get topDenialInsightsPayerClaimsUrl(): string {
    const payer = this.$reportDetails?.topDenialInsightsPayerName
    return this._buildClaimFlowUrl({ payers: payer ? [payer] : undefined })
  }

  /**
   * Fully-serialized URL for the "View claims" link in the Top Denial Insights code panel.
   * Pre-filters the claim flow by the denial code with most denials.
   */
  @computed
  get topDenialInsightsCodeClaimsUrl(): string {
    const code = this.$reportDetails?.topDenialInsightsCode
    return this._buildClaimFlowUrl({
      denialCodes: code !== null && code !== undefined ? [code] : undefined
    })
  }

  /** Total count of new + updated policies for the Policy Changes sub-widget. */
  @computed
  get policiesChangesTotalNewChanges(): number | null {
    return this.$reportDetails?.policiesChangesTotalNewChanges ?? null
  }

  /** Count of newly added policies for the Policy Changes sub-widget. */
  @computed
  get policiesChangesNewPoliciesCount(): number | null {
    return this.$reportDetails?.policiesChangesNewPoliciesCount ?? null
  }

  /** Count of updated policies for the Policy Changes sub-widget. */
  @computed
  get policiesChangesUpdatedCount(): number | null {
    return this.$reportDetails?.policiesChangesUpdatedCount ?? null
  }

  /** Ordered list of individual policy change entries for the Policy Changes sub-widget. */
  @computed
  get policiesChanges(): ReadonlyArray<EmailDigestPolicyChange> {
    return this.$reportDetails?.policiesChanges ?? []
  }

  /** True when the interactive Policy Changes widget is expanded. */
  @computed
  get isPoliciesChangesExpanded(): boolean {
    return this.$isPoliciesChangesExpanded
  }

  /** Policy changes currently visible in the widget after applying interactive and print-specific limits. */
  @computed
  get visiblePoliciesChanges(): ReadonlyArray<EmailDigestPolicyChange> {
    return this.policiesChanges.slice(0, this._visiblePoliciesChangesLimit)
  }

  /** Count the interactive "Show more" control can reveal beyond the collapsed preview. */
  @computed
  get policiesChangesCollapsedOverflowCount(): number {
    return Math.max(
      0,
      this._expandedVisiblePoliciesChangesLimit -
        this._collapsedVisiblePoliciesChangesLimit
    )
  }

  /** Count omitted once the hard policy-change cap is the active limiting factor for the rendered list. */
  @computed
  get policiesChangesPrintExcludedCount(): number {
    if (!this._isPoliciesChangesHardLimitActive) return 0

    return this.policiesChanges.length - this._visiblePoliciesChangesLimit
  }

  /** Whether to render the expand/collapse control. Shown in preview and email-image capture, hidden for PDF export. */
  @computed
  get shouldShowPoliciesChangesExpandToggle(): boolean {
    return (
      !this.isPdfRenderMode && this.policiesChangesCollapsedOverflowCount > 0
    )
  }

  /** Whether the current rendered list needs a note about additional policies omitted past the hard cap. */
  @computed
  get shouldShowPoliciesChangesPrintLimitNotice(): boolean {
    return this.policiesChangesPrintExcludedCount > 0
  }

  /** Localized message describing how many policy changes were omitted from the current capped view. */
  @computed
  get policiesChangesPrintLimitNotice(): string | null {
    if (!this.shouldShowPoliciesChangesPrintLimitNotice) {
      return null
    }

    return this.tPlural(`${TRANS_BASE_REPORT}.policyChanges.printLimitNotice`, {
      count: this.policiesChangesPrintExcludedCount
    })
  }

  /** True when there is at least one policy change entry to display. */
  @computed
  get hasPoliciesChanges(): boolean {
    return this.policiesChanges.length > 0
  }

  /**
   * True once the report details request has settled with data and without error.
   * Drives the ready marker that gates screenshot capture — ensures frequency-specific
   * labels are populated before Puppeteer fires.
   *
   * Requires `$reportDetails` to be non-null so the marker is never emitted on the
   * initial render (before the fetch starts), which would cause the frequency-specific
   * title to render as the generic "Last Period at a Glance" fallback at capture time.
   */
  @computed
  get isReportDetailsReady(): boolean {
    return (
      this.$reportDetails !== null &&
      !this.reportDetailsLoader.isLoading &&
      !this.reportDetailsLoader.isError
    )
  }

  /**
   * Loads the full report details (including widget data) by reportId and access token.
   * Stores the result as an EmailDigestReportDetailsEntity for component consumption.
   * Loading-state mutations use synchronous @action callbacks to avoid the MobX async-action anti-pattern.
   */
  @action
  loadReportDetails(reportId: string, accessToken: string): Promise<void> {
    this.reportDetailsLoader.setIsLoading(true)
    this.reportDetailsLoader.setError(null)
    this.$reportDetails = null
    this.resetPoliciesChangesExpanded()

    return this.environment.emailDigestRestService
      .getPublicReportDetails(reportId, accessToken)
      .then(
        action(data => {
          this.$reportDetails = new EmailDigestReportDetailsEntity(
            data,
            this.rootStore.i18nHelpers
          )
        })
      )
      .catch(
        action((error: unknown) => {
          this.logger.error('Failed to load report details:', error)
          this.reportDetailsLoader.setError(error)
        })
      )
      .finally(
        action(() => {
          this.reportDetailsLoader.setIsLoading(false)
        })
      )
  }

  /**
   * Builds the Claim Flow entry URL for the provided search parameters
   */
  private _buildClaimFlowUrl(search: ClaimFlowEntrySearch): string {
    return this.rootStore.router.buildLocation(
      getClaimFlowEntryLocationWithSearch(
        {
          ...search,
          fromReport: true
        },
        this.stores.rbacStore
      )
    ).href
  }

  private _buildDenialCodeMaps(
    claims: readonly DenialCodeClaim[]
  ): DenialCodeMapSet {
    const byClaimId = new Map<number, readonly ConsolidatedDenialCode[]>()
    const visibleByClaimId = new Map<
      number,
      readonly ConsolidatedDenialCode[]
    >()
    const overflowByClaimId = new Map<
      number,
      readonly ConsolidatedDenialCode[]
    >()

    for (const claim of claims) {
      const { claimId, consolidatedDenialCodes } = claim
      byClaimId.set(claimId, consolidatedDenialCodes)
      visibleByClaimId.set(
        claimId,
        consolidatedDenialCodes.slice(0, MAX_EMAIL_DIGEST_WIDGET_DENIAL_CODES)
      )
      overflowByClaimId.set(
        claimId,
        consolidatedDenialCodes.slice(MAX_EMAIL_DIGEST_WIDGET_DENIAL_CODES)
      )
    }

    return {
      byClaimId,
      visibleByClaimId,
      overflowByClaimId
    }
  }

  @computed
  private get _visiblePoliciesChangesLimit(): number {
    if (this.isPdfRenderMode) {
      return this._expandedVisiblePoliciesChangesLimit
    }

    if (this.isPoliciesChangesExpanded) {
      return this._expandedVisiblePoliciesChangesLimit
    }

    return this._collapsedVisiblePoliciesChangesLimit
  }

  @computed
  private get _collapsedVisiblePoliciesChangesLimit(): number {
    return Math.min(
      MAX_EMAIL_DIGEST_POLICY_CHANGES_COLLAPSED,
      MAX_EMAIL_DIGEST_POLICY_CHANGES_HARD_CAP
    )
  }

  @computed
  private get _expandedVisiblePoliciesChangesLimit(): number {
    return Math.min(
      this.policiesChanges.length,
      MAX_EMAIL_DIGEST_POLICY_CHANGES_HARD_CAP
    )
  }

  @computed
  private get _isPoliciesChangesHardLimitActive(): boolean {
    return (
      this.policiesChanges.length > this._visiblePoliciesChangesLimit &&
      this._visiblePoliciesChangesLimit ===
        this._expandedVisiblePoliciesChangesLimit
    )
  }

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
