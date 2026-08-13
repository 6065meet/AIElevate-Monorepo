import { DateTime } from 'luxon'
import { action, computed, makeObservable, observable } from 'mobx'
import { getTimezoneAbbreviation } from '@/library-common-resources/constants'
import {
  type EmailDigestDomain,
  EmailDigestSchedulersFieldMapping
} from '@/library-common-resources/validators/domains/EmailDigest'
import { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import {
  type EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS,
  EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { BasicTagVariant } from '@/service-design-system'
import { WEEKDAY_SHORT_KEYS } from '@/src/components/routes/EmailDigestRoute/constants'
import type {
  EmailDigestSchedulerColDef,
  EmailDigestSchedulerColumnField,
  EmailDigestSchedulersUrlState,
  SortableEmailDigestSchedulerColumn
} from '@/src/components/routes/EmailDigestRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  calculateNextCustomMonthlyDate,
  calculateNextCustomWeeklyDate
} from '@/src/utils/scheduleCalculations'
import {
  format24HourTo12Hour,
  formatDateInTimezone,
  formatDayWithOrdinal,
  formatTimeInTimezone
} from '@/src/utils/timeFormatting'
import { BaseDataGridStore, type BaseDataGridStoreConfig } from './GridStore'

/**
 * Translation base for email digest drawer
 */
const TRANS_BASE_DRAWER = 'routes.emailDigest.drawer' as const
const TRANS_BASE_DRAWER_VALIDATION = `${TRANS_BASE_DRAWER}.validation` as const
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
 * Form field names for type safety
 */
type SchedulerFormField =
  | 'title'
  | 'emailSubject'
  | 'recipients'
  | 'startOnDate'
  | 'time'
  | 'timezone'
  | 'frequency'
  | 'customDays'
  | 'status'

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

  @observable private $drawerForm = {
    title: '',
    emailSubject: '', // Initialized in constructor from translations
    recipients: '',
    startOnDate: null as string | null,
    time: null as string | null,
    // Initialize with browser's detected timezone for better UX
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    frequency: '',
    status: null as 'active' | 'inactive' | null,
    // Store the original backend status to detect 'error' state
    backendStatus: null as 'active' | 'inactive' | 'error' | null,
    customDays: [] as number[],
    // CRITICAL TODO: Backend does NOT yet support customInterval and customUnit.
    // These are UI-only preview fields. Remove or update comments once backend support is added.
    // Only custom_days and custom_monthly_pattern should be sent in API payloads.
    customInterval: 1, // UI-only: not sent to backend
    customUnit: 'week' as 'week' | 'month', // UI-only: not sent to backend
    // TODO: Verify backend support for customMonthlyPattern before enabling in create/edit payloads
    customMonthlyPattern: 'dayOfMonth' as 'dayOfMonth' | 'dayOfWeek',
    validationErrors: {} as Partial<Record<SchedulerFormField, string>>,
    isSaving: false
  }

  @observable private $drawerJustSaved: boolean = false
  @observable private $drawerShouldScrollToCustom: boolean = false

  // Track initial state for unsaved changes detection
  // NOTE: customInterval and customUnit are UI-only fields not sent to backend
  // emailSubject is initialized in constructor from translations to match $drawerForm default
  private drawerInitialState: {
    title: string
    emailSubject: string
    recipients: string
    startOnDate: string | null
    time: string | null
    timezone: string
    frequency: string
    status: 'active' | 'inactive' | null
    customDays: number[]
    customInterval: number // UI-only
    customUnit: 'week' | 'month' // UI-only
    customMonthlyPattern: 'dayOfMonth' | 'dayOfWeek'
  } = {
    title: '',
    emailSubject: '', // Will be initialized in constructor from translations
    recipients: '',
    startOnDate: null,
    time: null,
    // Initialize with browser's detected timezone for better UX
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    frequency: '',
    status: null,
    customDays: [],
    customInterval: 1,
    customUnit: 'week',
    customMonthlyPattern: 'dayOfMonth'
  }

  /** Scheduler loaders */
  public readonly drawerLoader = new LoaderStore(this.rootStore)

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
      searchPlaceholder: rootStore.i18nHelpers.t(
        'routes.emailDigest.searchPlaceholder'
      ),
      searchAriaLabel: rootStore.i18nHelpers.t(
        'routes.emailDigest.searchAriaLabel'
      ),
      customEmptyMessage: {
        title: rootStore.i18nHelpers.t('routes.emailDigest.emptyState.title'),
        description: rootStore.i18nHelpers.t(
          'routes.emailDigest.emptyState.description'
        )
      },
      getRowId: (params: { data: EmailDigestSchedulerEntity }) => params.data.id
    }

    super(rootStore, config)

    this.drawerStore = new DrawerStore<EmailDigestSchedulerEntity>(rootStore, {
      type: 'drawer',
      defaultWidth: 'xs',
      closeRoute: ROUTES.EMAIL_DIGEST
    })

    // Initialize default email subject from translations
    this.$drawerForm.emailSubject = rootStore.i18nHelpers.t(
      `${TRANS_BASE_DRAWER}.fields.emailSubject.defaultValue`
    )
    this.drawerInitialState.emailSubject = this.$drawerForm.emailSubject

    makeObservable(this)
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
   * Initializes the drawer form for creating a new scheduler
   */
  @action
  initializeDrawerForm(): void {
    this.resetDrawerForm()
    this.captureDrawerInitialState()
  }

  /**
   * Resets the drawer form to default values
   */
  @action
  resetDrawerForm(): void {
    const defaultEmailSubject = this.t(
      `${TRANS_BASE_DRAWER}.fields.emailSubject.defaultValue`
    )
    this.$drawerForm = {
      title: '',
      emailSubject: defaultEmailSubject,
      recipients: '',
      startOnDate: null,
      time: null,
      // Initialize with browser's detected timezone for better UX
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      frequency: '',
      status: null,
      backendStatus: null,
      customDays: [],
      customInterval: 1,
      customUnit: 'week',
      customMonthlyPattern: 'dayOfMonth',
      validationErrors: {},
      isSaving: false
    }
    this.$drawerJustSaved = false
    this.$drawerShouldScrollToCustom = false
  }

  /**
   * Captures the current drawer form state as the initial state for change tracking
   */
  @action
  captureDrawerInitialState(): void {
    this.drawerInitialState = {
      title: this.$drawerForm.title,
      emailSubject: this.$drawerForm.emailSubject,
      recipients: this.$drawerForm.recipients,
      startOnDate: this.$drawerForm.startOnDate,
      time: this.$drawerForm.time,
      timezone: this.$drawerForm.timezone,
      frequency: this.$drawerForm.frequency,
      status: this.$drawerForm.status,
      customDays: [...this.$drawerForm.customDays],
      customInterval: this.$drawerForm.customInterval,
      customUnit: this.$drawerForm.customUnit,
      customMonthlyPattern: this.$drawerForm.customMonthlyPattern
    }
  }

  /**
   * Marks the form as just saved to prevent unsaved changes prompt
   */
  @action
  markAsSaved(): void {
    this.$drawerJustSaved = true
    this.captureDrawerInitialState()
  }

  /**
   * Validates the drawer form
   */
  @action
  validateDrawerForm(): boolean {
    const errors: Partial<Record<SchedulerFormField, string>> = {}

    // Title validation
    if (!this.$drawerForm.title.trim()) {
      errors.title = this.t(`${TRANS_BASE_DRAWER_VALIDATION}.titleRequired`)
    }

    // Email subject validation
    if (!this.$drawerForm.emailSubject.trim()) {
      errors.emailSubject = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.emailSubjectRequired`
      )
    }

    // Recipients validation
    const recipients = this._parseRecipients()
    const maxRecipients = EmailDigestStore.MAX_RECIPIENTS

    if (recipients.length === 0) {
      errors.recipients = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.recipientsRequired`
      )
    } else if (recipients.length > maxRecipients) {
      errors.recipients = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.tooManyRecipients`,
        {
          count: recipients.length,
          max: maxRecipients,
          exceeded: recipients.length - maxRecipients
        }
      )
    } else {
      // Check for invalid email formats
      const invalidEmails = recipients.filter(
        email => !this._isValidEmail(email)
      )
      if (invalidEmails.length > 0) {
        errors.recipients = this.tPlural(
          `${TRANS_BASE_DRAWER_VALIDATION}.invalidEmails`,
          { count: invalidEmails.length }
        )
      } else {
        // Check for duplicate emails (case-insensitive)
        const duplicates = this._findDuplicateEmails(recipients)
        if (duplicates.length > 0) {
          errors.recipients = this.tPlural(
            `${TRANS_BASE_DRAWER_VALIDATION}.duplicateEmails`,
            { count: duplicates.length }
          )
        }
      }
    }

    // Start date validation
    if (!this.$drawerForm.startOnDate) {
      errors.startOnDate = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.startOnDateRequired`
      )
    }

    // Time validation
    if (!this.$drawerForm.time) {
      errors.time = this.t(`${TRANS_BASE_DRAWER_VALIDATION}.timeRequired`)
    }

    // Timezone validation
    if (!this.$drawerForm.timezone) {
      errors.timezone = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.timezoneRequired`
      )
    }

    // Frequency validation
    if (!this.$drawerForm.frequency) {
      errors.frequency = this.t(
        `${TRANS_BASE_DRAWER_VALIDATION}.frequencyRequired`
      )
    } else if (this.$drawerForm.frequency === 'custom') {
      // For custom schedules with week unit, at least one day must be selected
      if (
        this.$drawerForm.customUnit === 'week' &&
        this.$drawerForm.customDays.length === 0
      ) {
        errors.customDays = this.t(
          `${TRANS_BASE_DRAWER_VALIDATION}.customDaysRequired`
        )
      }
      // For custom schedules with month unit, ensure startOnDate and timezone are set
      // (required for monthly pattern calculations)
      if (this.$drawerForm.customUnit === 'month') {
        if (!this.$drawerForm.startOnDate) {
          errors.startOnDate = this.t(
            `${TRANS_BASE_DRAWER_VALIDATION}.startOnDateRequired`
          )
        }
        if (!this.$drawerForm.timezone) {
          errors.timezone = this.t(
            `${TRANS_BASE_DRAWER_VALIDATION}.timezoneRequired`
          )
        }
      }
    }

    // Status validation
    if (!this.$drawerForm.status) {
      errors.status = this.t(`${TRANS_BASE_DRAWER_VALIDATION}.statusRequired`)
    }

    this.$drawerForm.validationErrors = errors
    return Object.keys(errors).length === 0
  }

  /**
   * Saves the drawer scheduler (create or update)
   * Determines whether to create or update based on whether we have an ID
   */
  @action
  async saveDrawerScheduler(): Promise<void> {
    this._setDrawerIsSaving(true)

    try {
      const recipients = this._parseRecipients()

      // Combine date and time into a single ISO string
      const startOnDate = this.$drawerForm.startOnDate
      const time = this.$drawerForm.time

      if (!startOnDate || !time) {
        throw new Error('Start date and time are required')
      }

      const startOn = this._combineDateTime(
        startOnDate,
        time,
        this.$drawerForm.timezone
      )

      // NOTE: customInterval and customUnit are NOT included in the payload
      // as the backend API does not support them yet. Only custom_days and
      // custom_monthly_pattern are sent for custom frequency schedules.
      const frequency = this.$drawerForm.frequency

      // Validate that frequency is one of the valid enum values
      const validFrequencies: EmailDigestDomain.EmailDigestSchedulers['frequency'][] =
        ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom']

      if (
        !validFrequencies.includes(
          frequency as EmailDigestDomain.EmailDigestSchedulers['frequency']
        )
      ) {
        throw new Error(`Invalid frequency: ${frequency}`)
      }

      // Check if we're updating an existing scheduler
      const existingScheduler = this.drawerStore.data

      // Ensure status is set (required field)
      const status = this.$drawerForm.status
      if (!status) {
        throw new Error('Status is required')
      }

      if (existingScheduler?.id) {
        // Update existing scheduler
        const payload: EmailDigestDomain.EmailDigestSchedulersUpdateRequest = {
          title: this.$drawerForm.title.trim(),
          email_subject: this.$drawerForm.emailSubject.trim(),
          recipients,
          start_on: startOn,
          frequency:
            frequency as EmailDigestDomain.EmailDigestSchedulers['frequency'],
          status,
          ...(frequency === 'custom' && {
            custom_days: this.$drawerForm.customDays,
            custom_monthly_pattern: this.$drawerForm.customMonthlyPattern
          })
        }

        await this.environment.emailDigestRestService.updateScheduler(
          existingScheduler.id,
          payload
        )
      } else {
        // Create new scheduler
        const payload: EmailDigestDomain.EmailDigestSchedulersCreateRequest = {
          title: this.$drawerForm.title.trim(),
          email_subject: this.$drawerForm.emailSubject.trim(),
          recipients,
          start_on: startOn,
          frequency:
            frequency as EmailDigestDomain.EmailDigestSchedulers['frequency'],
          status,
          ...(frequency === 'custom' && {
            custom_days: this.$drawerForm.customDays,
            custom_monthly_pattern: this.$drawerForm.customMonthlyPattern
          })
        }

        await this.environment.emailDigestRestService.createScheduler(payload)
      }

      this.markAsSaved()
      await this.refreshGrid()
    } catch (error) {
      this.logger.error('Failed to save scheduler:', error)
      throw error
    } finally {
      this._setDrawerIsSaving(false)
    }
  }

  /**
   * Loads a scheduler by ID for editing
   * Populates the drawer form with the scheduler's data
   */
  @action
  async loadSchedulerForEdit(schedulerId: string): Promise<void> {
    try {
      this.drawerLoader.setIsLoading(true)
      this.drawerLoader.setError(null)

      // Fetch scheduler data
      const schedulerData =
        await this.environment.emailDigestRestService.getSchedulerById(
          schedulerId
        )

      // Create entity
      const scheduler = new EmailDigestSchedulerEntity(schedulerData)

      // Set data in drawer store
      this.drawerStore.setData(scheduler)

      // Parse start_on datetime to extract date, time, and timezone
      const startOnDateTime = DateTime.fromISO(schedulerData.start_on)
      const startDate = startOnDateTime.toISODate() // YYYY-MM-DD
      const startTime = startOnDateTime.toFormat('HH:mm') // 24-hour format
      const timezone = startOnDateTime.zoneName || startOnDateTime.zone.name

      // Populate form with scheduler data - wrap in action for MobX strict mode
      action(() => {
        this.$drawerForm.title = scheduler.title
        this.$drawerForm.emailSubject = schedulerData.email_subject || ''
        this.$drawerForm.recipients = scheduler.recipients.join(', ')
        this.$drawerForm.startOnDate = startDate
        this.$drawerForm.time = startTime
        this.$drawerForm.timezone = timezone
        this.$drawerForm.frequency = scheduler.frequency
        this.$drawerShouldScrollToCustom = scheduler.frequency === 'custom'
        // Store the original backend status to detect 'error' state
        this.$drawerForm.backendStatus = scheduler.status
        // For the user-editable status field, show 'inactive' if backend has 'error'
        // This preserves the user's last active/inactive choice rather than forcing 'inactive'
        this.$drawerForm.status =
          scheduler.status === 'error' ? 'inactive' : scheduler.status
        this.$drawerForm.customDays = scheduler.customDays || []
        this.$drawerForm.customMonthlyPattern =
          scheduler.customMonthlyPattern || 'dayOfMonth'
      })()

      // Capture initial state for unsaved changes detection
      this.captureDrawerInitialState()
    } catch (error) {
      this.rootStore.logger.error('Failed to load scheduler for edit:', error)
      this.drawerLoader.setError(error as Error)
      throw error
    } finally {
      this.drawerLoader.setIsLoading(false)
    }
  }

  /**
   * Deletes a scheduler by ID
   */
  @action
  async deleteScheduler(schedulerId: string): Promise<void> {
    await this.environment.emailDigestRestService.deleteScheduler(schedulerId)
    // Refresh the grid to reflect the deletion
    await this.refreshGrid()
  }

  /**
   * Parses recipients from textarea (comma or newline separated)
   */
  private _parseRecipients(): string[] {
    return this.$drawerForm.recipients
      .split(/[,\n]/)
      .map(email => email.trim())
      .filter(email => email.length > 0)
  }

  /**
   * Finds duplicate email addresses in the recipients list (case-insensitive)
   * @returns Array of duplicate email addresses (lowercase)
   */
  private _findDuplicateEmails(emails: string[]): string[] {
    const seen = new Set<string>()
    const duplicates = new Set<string>()

    for (const email of emails) {
      const lowerEmail = email.toLowerCase()
      if (seen.has(lowerEmail)) {
        duplicates.add(lowerEmail)
      } else {
        seen.add(lowerEmail)
      }
    }

    return Array.from(duplicates)
  }

  /**
   * Validates an email address using the shared ValidEmailSchema from common library
   * This ensures consistent email validation across the platform
   */
  private _isValidEmail(email: string): boolean {
    return ReportDomain.validators.ValidEmailSchema.safeParse(email).success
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

  @computed
  get drawerHasUnsavedChanges(): boolean {
    if (this.$drawerJustSaved) {
      return false
    }

    const form = this.$drawerForm
    // Efficient custom days comparison - assumes both arrays are kept sorted
    // (enforced by toggleDrawerCustomDay which maintains sort order)
    const customDaysChanged =
      form.customDays.length !== this.drawerInitialState.customDays.length ||
      !form.customDays.every(
        (day, idx) => day === this.drawerInitialState.customDays[idx]
      )

    return (
      form.title !== this.drawerInitialState.title ||
      form.emailSubject !== this.drawerInitialState.emailSubject ||
      form.recipients !== this.drawerInitialState.recipients ||
      form.startOnDate !== this.drawerInitialState.startOnDate ||
      form.time !== this.drawerInitialState.time ||
      form.timezone !== this.drawerInitialState.timezone ||
      form.frequency !== this.drawerInitialState.frequency ||
      customDaysChanged ||
      form.customInterval !== this.drawerInitialState.customInterval ||
      form.customUnit !== this.drawerInitialState.customUnit ||
      form.customMonthlyPattern !== this.drawerInitialState.customMonthlyPattern
    )
  }

  @computed
  get drawerIsSaveButtonDisabled(): boolean {
    return this.$drawerForm.isSaving
  }

  @computed
  get drawerIsSaving(): boolean {
    return this.$drawerForm.isSaving
  }

  @computed
  get drawerTitle(): string {
    return this.$drawerForm.title
  }

  @computed
  get drawerEmailSubject(): string {
    return this.$drawerForm.emailSubject
  }

  @computed
  get drawerRecipients(): string {
    return this.$drawerForm.recipients
  }

  @computed
  get drawerStartOnDate(): string | null {
    return this.$drawerForm.startOnDate
  }

  @computed
  get drawerTime(): string | null {
    return this.$drawerForm.time
  }

  @computed
  get drawerTimezone(): string {
    return this.$drawerForm.timezone
  }

  @computed
  get drawerFrequency(): string {
    return this.$drawerForm.frequency
  }

  @computed
  get drawerStatus(): 'active' | 'inactive' | null {
    return this.$drawerForm.status
  }

  /**
   * Checks if the scheduler has a backend error status
   * Used to display error alert in the UI
   */
  @computed
  get drawerHasBackendError(): boolean {
    return this.$drawerForm.backendStatus === 'error'
  }

  @computed
  get drawerShouldScrollToCustom(): boolean {
    return this.$drawerShouldScrollToCustom
  }

  @action
  clearDrawerScrollToCustom(): void {
    this.$drawerShouldScrollToCustom = false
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

  @computed
  get drawerCustomDays(): number[] {
    return this.$drawerForm.customDays
  }

  @computed
  get drawerCustomInterval(): number {
    return this.$drawerForm.customInterval
  }

  // NOTE: customUnit is a UI-only field for preview purposes
  // The backend does not support custom intervals yet
  @computed
  get drawerCustomUnit(): 'week' | 'month' {
    return this.$drawerForm.customUnit
  }

  // NOTE: customMonthlyPattern will be sent to backend when custom frequency is used
  // However, customInterval/customUnit are not supported yet by the API
  @computed
  get drawerCustomMonthlyPattern(): 'dayOfMonth' | 'dayOfWeek' {
    return this.$drawerForm.customMonthlyPattern
  }

  /**
   * Gets the day-of-month data for custom monthly pattern
   * Returns formatted string like "2nd" based on the current start date and timezone
   * Used for the "Monthly on the 2nd" pattern option
   * @returns Object with dayWithOrdinal string, or null if required fields are missing
   */
  @computed
  get drawerCustomMonthlyDayOfMonthData(): { dayWithOrdinal: string } | null {
    const { startOnDate, timezone } = this.$drawerForm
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
   * @returns Object with weekOccurrenceTranslated and weekdayName, or null if required fields are missing
   */
  @computed
  get drawerCustomMonthlyDayOfWeekData(): {
    weekOccurrenceTranslated: string
    weekdayName: string
  } | null {
    const { startOnDate, timezone } = this.$drawerForm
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
    const { frequency, startOnDate, time, timezone } = this.$drawerForm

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
        const { customInterval, customUnit } = this.$drawerForm

        // For week-based custom schedules, show the day names
        if (customUnit === 'week') {
          if (this.$drawerForm.customDays.length === 0) {
            return null
          }

          const dayNames = this.$drawerForm.customDays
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
          const { customMonthlyPattern } = this.$drawerForm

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
    const { frequency, startOnDate, time, timezone } = this.$drawerForm

    // All fields must be present
    if (!frequency || !startOnDate || !time || !timezone) {
      return null
    }

    // Parse the start date and time in the selected timezone using Luxon
    const startDateTime = DateTime.fromFormat(
      `${startOnDate} ${time}`,
      'yyyy-MM-dd HH:mm',
      { zone: timezone }
    )

    if (!startDateTime.isValid) {
      this.logger.error(
        'Invalid date/time in drawerNextSendDate:',
        startDateTime.invalidReason
      )
      return null
    }

    // Get current time in the selected timezone
    const nowInTimezone = DateTime.now().setZone(timezone)

    // If start date is in the future, that's the next send date
    if (startDateTime > nowInTimezone) {
      return startDateTime.toJSDate()
    }

    // Calculate next occurrence based on frequency
    let nextDateTime = startDateTime

    switch (frequency) {
      case 'daily':
        // Find the next day from now
        while (nextDateTime <= nowInTimezone) {
          nextDateTime = nextDateTime.plus({ days: 1 })
        }
        break
      case 'weekly':
        // Find the next week occurrence
        while (nextDateTime <= nowInTimezone) {
          nextDateTime = nextDateTime.plus({ weeks: 1 })
        }
        break
      case 'monthly':
        // Find the next month occurrence
        while (nextDateTime <= nowInTimezone) {
          nextDateTime = nextDateTime.plus({ months: 1 })
        }
        break
      case 'quarterly':
        // Find the next quarter occurrence
        while (nextDateTime <= nowInTimezone) {
          nextDateTime = nextDateTime.plus({ months: 3 })
        }
        break
      case 'yearly':
        // Find the next year occurrence
        while (nextDateTime <= nowInTimezone) {
          nextDateTime = nextDateTime.plus({ years: 1 })
        }
        break
      case 'custom': {
        const { customInterval, customUnit, customMonthlyPattern } =
          this.$drawerForm

        if (customUnit === 'week') {
          const calculatedDate = calculateNextCustomWeeklyDate({
            startDateTime,
            nowInTimezone,
            selectedDays: this.$drawerForm.customDays,
            customInterval
          })
          if (calculatedDate) {
            nextDateTime = calculatedDate
          }
        } else {
          // Month-based custom schedules
          const calculatedDate = calculateNextCustomMonthlyDate({
            startDateTime,
            nowInTimezone,
            customInterval,
            customMonthlyPattern
          })
          if (calculatedDate) {
            nextDateTime = calculatedDate
          }
        }
        break
      }
      default:
        return null
    }

    return nextDateTime.toJSDate()
  }

  /**
   * Gets a formatted display string for the next send date and time
   * Returns null if required fields are missing
   */
  @computed
  get drawerNextSendDisplay(): string | null {
    const nextSendDate = this.drawerNextSendDate
    const timezone = this.drawerTimezone

    if (!nextSendDate || !timezone) {
      return null
    }

    const formattedDate = formatDateInTimezone(nextSendDate, timezone)
    const formattedTime = formatTimeInTimezone(nextSendDate, timezone)
    const tzAbbr = getTimezoneAbbreviation(timezone)

    return `${formattedDate} at ${formattedTime} ${tzAbbr}`
  }

  /**
   * Setters for drawer form fields
   */

  @action
  setDrawerTitle(value: string): void {
    this.$drawerForm.title = value
    this.clearDrawerFieldError('title')
  }

  @action
  setDrawerEmailSubject(value: string): void {
    this.$drawerForm.emailSubject = value
    this.clearDrawerFieldError('emailSubject')
  }

  @action
  setDrawerRecipients(value: string): void {
    this.$drawerForm.recipients = value
    this.clearDrawerFieldError('recipients')
  }

  @action
  setDrawerStartOnDate(value: string | null): void {
    this.$drawerForm.startOnDate = value
    this.clearDrawerFieldError('startOnDate')
  }

  @action
  setDrawerTime(value: string | null): void {
    this.$drawerForm.time = value
    this.clearDrawerFieldError('time')
  }

  @action
  setDrawerTimezone(value: string): void {
    this.$drawerForm.timezone = value
    this.clearDrawerFieldError('timezone')
  }

  @action
  setDrawerFrequency(value: string): void {
    this.$drawerForm.frequency = value
    this.clearDrawerFieldError('frequency')
    // Note: We intentionally do NOT reset custom fields here anymore.
    // This allows users to switch between frequencies and return to 'custom'
    // without losing their custom day selections.
    this.$drawerShouldScrollToCustom = value === 'custom'
  }

  @action
  setDrawerStatus(value: 'active' | 'inactive'): void {
    this.$drawerForm.status = value
    this.clearDrawerFieldError('status')
  }

  @action
  setDrawerCustomDays(value: number[]): void {
    this.$drawerForm.customDays = value
    this.clearDrawerFieldError('customDays')
  }

  @action
  setDrawerCustomInterval(value: number): void {
    this.$drawerForm.customInterval = value
    // NOTE: This is UI-only; not sent to backend
  }

  @action
  setDrawerCustomUnit(value: 'week' | 'month'): void {
    this.$drawerForm.customUnit = value
    // Reset days when switching to month
    if (value === 'month') {
      this.$drawerForm.customDays = []
      this.clearDrawerFieldError('customDays')
    }
    // NOTE: This is UI-only; not sent to backend
  }

  @action
  setDrawerCustomMonthlyPattern(value: 'dayOfMonth' | 'dayOfWeek'): void {
    this.$drawerForm.customMonthlyPattern = value
    // NOTE: This field is intended to be sent to backend but may not be supported yet
  }

  @action
  toggleDrawerCustomDay(day: number): void {
    const index = this.$drawerForm.customDays.indexOf(day)
    if (index > -1) {
      this.$drawerForm.customDays = this.$drawerForm.customDays.filter(
        d => d !== day
      )
    } else {
      this.$drawerForm.customDays = [...this.$drawerForm.customDays, day].sort(
        (a, b) => a - b
      )
    }
    this.clearDrawerFieldError('customDays')
  }

  @action
  private _setDrawerIsSaving(value: boolean): void {
    this.$drawerForm.isSaving = value
  }

  /**
   * Clears a specific drawer field validation error
   */
  @action
  clearDrawerFieldError(field: SchedulerFormField): void {
    const { [field]: _, ...rest } = this.$drawerForm.validationErrors
    this.$drawerForm.validationErrors = rest
  }

  hasDrawerFieldError(field: SchedulerFormField): boolean {
    return !!this.$drawerForm.validationErrors[field]
  }

  getDrawerFieldError(field: SchedulerFormField): string | undefined {
    return this.$drawerForm.validationErrors[field]
  }

  /**
   * Gets the formatted start date for the digest report (7 days ago)
   */
  get reportStartDate(): string {
    const date = new Date()
    date.setDate(date.getDate() - 7)
    return this.rootStore.environment.i18n.i18nFormatters.DATE_MEDIUM_NO_YEAR(
      date
    )
  }

  /**
   * Gets the formatted end date for the digest report (current date)
   */
  get reportEndDate(): string {
    return this.rootStore.environment.i18n.i18nFormatters.DATE_MEDIUM_NO_YEAR(
      new Date()
    )
  }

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
