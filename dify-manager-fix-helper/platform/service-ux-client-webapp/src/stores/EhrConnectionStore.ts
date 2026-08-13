import type {
  MakeRouteMatchUnion,
  RegisteredRouter
} from '@tanstack/react-router'
import type { ColDef } from 'ag-grid-community'
import { DateTime } from 'luxon'
import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { stringUtils } from '@/library-common-resources/utils/strings'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import type { RootStore } from '@/src/stores/RootStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import type { ColumnConfig } from './GridStore'
import { BaseTableStore } from './GridStore'

/**
 * Interface for row data used in AG Grid for EHR Connection Route
 */
export interface EhrConnectionRowData extends OrganizationDomain.Organization {
  // Visible fields in the table
  system: string
  /** Only used for column declarations */
  actions: string
}

type EhrConnectionGridFieldNames = keyof EhrConnectionRowData

/**
 * Master column configuration - centralized definition of all columns and their default state
 */
export const COLUMNS_CONFIG: ColumnConfig<EhrConnectionGridFieldNames>[] = [
  {
    id: 'name',
    defaultVisible: true,
    canHide: false, // Name column is always visible and cannot be hidden
    defaultOrder: 0
  },
  {
    id: 'system',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 1
  },
  {
    id: 'updated_at',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 2
  },
  {
    id: 'frequency',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 3
  },
  {
    id: 'status',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 4
  },
  {
    id: 'actions',
    defaultVisible: true, // Actions column is always visible
    canHide: false, // Actions column is always visible and cannot be hidden
    defaultOrder: 5
  }
]

// Derive the default column visibility from the column configuration
export const DEFAULT_COLUMN_VISIBILITY = COLUMNS_CONFIG.reduce(
  (acc, column) => {
    acc[column.id] = column.defaultVisible
    return acc
  },
  {} as Record<string, boolean>
)

// Derive the default column order from the column configuration
export const DEFAULT_COLUMN_ORDER = [...COLUMNS_CONFIG]
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map(column => column.id)
  .filter(isDefined)

/**
 * Storage key for persisting EhrConnectionStore table state in localStorage
 */
export const STORAGE_KEY = 'ehrConnection_tableState'

/**
 * Default page size for the ehr connection table
 */
export const DEFAULT_PAGE_SIZE = 10

/**
 * Configuration options for the EhrConnectionStore
 */
export interface EhrConnectionStoreConfig {
  /** Whether to show column reordering functionality in the UI */
  enableColumnReordering?: boolean
}

/**
 * Manages ehr connection table state and configuration
 */
export class EhrConnectionStore extends BaseTableStore<EhrConnectionRowData> {
  @observable private $storeConfig: EhrConnectionStoreConfig = {
    enableColumnReordering: true
  }

  @observable private $isEdit: boolean = false
  @observable private $isTest: boolean = false
  @observable private $isOrganizationModalOpen: boolean = false
  @observable private $isDeleteModalOpen: boolean = false
  @observable private $isEhrNotesModalOpen: boolean = false
  @observable private $selectedOrganization: EhrConnectionRowData | null = null
  @observable private $isProcessing: boolean = false
  @observable private $hasDeleteError: boolean = false
  @observable private $rowData: EhrConnectionRowData[] = []
  @observable private $ehrVendorData: EHRVendorDomain.EHRVendor[] = []

  /**
   * Constructs a new EhrConnectionStore instance
   */
  constructor(rootStore: RootStore, storeConfig?: EhrConnectionStoreConfig) {
    const baseConfig = {
      tableName: 'ehrConnection',
      storageKey: STORAGE_KEY,
      columnsConfig: COLUMNS_CONFIG,
      defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
      defaultColumnOrder: DEFAULT_COLUMN_ORDER,
      defaultPageSize: DEFAULT_PAGE_SIZE
    }

    super(rootStore, baseConfig)

    if (storeConfig) {
      this.$storeConfig = {
        ...this.$storeConfig,
        ...storeConfig
      }
    }

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Handles route-based modal management using early return pattern
   */
  handleRouteBasedModalManagement(
    matches: Array<MakeRouteMatchUnion<RegisteredRouter>>,
    isOnboarding: boolean
  ): void {
    // Early return if in onboarding mode - skip all routing logic
    if (isOnboarding) return

    const createMatch = matches.find(
      match => match.routeId === '/ehr-connection/organization/create'
    )

    // Handle create route
    if (createMatch) {
      this.openCreateModal()
      return
    }

    const testMatch = matches.find(
      match =>
        match.routeId === '/ehr-connection/organization/$organizationId/test'
    )

    // Handle test route
    if (testMatch) {
      this._handleTestRoute(testMatch)
      return
    }

    const editMatch = matches.find(
      match =>
        match.routeId === '/ehr-connection/organization/$organizationId/edit'
    )

    // Handle edit route
    if (editMatch) {
      this._handleEditRoute(editMatch)
      return
    }

    const isOnMainRoute = matches.some(
      match => match.routeId === '/ehr-connection'
    )

    // Handle navigation back to main route (close modal if open)
    if (isOnMainRoute && this.$isOrganizationModalOpen) {
      this.closeOrganizationModal()
      return
    }
  }

  /**
   * Maps organization data to table row format
   */
  mapOrganizationDataToRows(
    organizationData: OrganizationDomain.OrganizationSummary[]
  ): EhrConnectionRowData[] {
    return organizationData.map(org => ({
      // Visible fields in the table
      name: org.name,
      system:
        this.$ehrVendorData.find(vendor => vendor.id === org.ehr_vendor_id)
          ?.name || this.t('common.labels.notSpecified'),
      updated_at: org.last_processed_at || '',
      frequency: org.frequency,
      frequencyLabel: org.frequency
        ? this.rootStore.i18nHelpers.tUnsafe(`common.labels.${org.frequency}`)
        : this.t('common.labels.notConfigured'),
      status: OrganizationEntity.ensureOrganizationStatus(org.status),
      // Hidden fields used for data management
      id: org.id || '',
      description: org.description || '',
      connection_id: org.connection_id || '',
      frequency_start_time: org.time || '',
      ehr_vendor_id: org.ehr_vendor_id || '',
      administrators: org.administrators || [],
      notes: org.notes ?? false,
      actions: '', // Required for column definitions
      created_at: '' // Required by schema but not used in UI
    }))
  }

  /**
   * Updates row data with new/modified organization
   */
  @action
  updateRowDataWithOrganization(
    data: OrganizationDomain.OrganizationUpdateResponse
  ): void {
    const organizationData: EhrConnectionRowData = {
      id: data.id,
      name: data.name,
      description: data.description,
      connection_id: data.connection_id,
      ehr_vendor_id: data.ehr_vendor_id,
      system:
        this.$ehrVendorData.find(vendor => vendor.id === data.ehr_vendor_id)
          ?.name || this.t('common.labels.notSpecified'),
      frequency: data.frequency,
      frequency_start_time: data.frequency_start_time,
      status: OrganizationEntity.ensureOrganizationStatus(data.status),
      administrators: data.administrators || [],
      notes: data.notes ?? false,
      actions: '', // Required for column definitions
      created_at: data.created_at,
      updated_at: data.updated_at
    }

    // Remove existing organization with same ID and add updated one at beginning
    const filteredData = this.$rowData.filter(org => org.id !== data.id)
    this.$rowData = [organizationData, ...filteredData]
  }

  /**
   * Removes organization from row data
   */
  @action
  removeOrganizationFromRowData(organizationId: string): void {
    this.$rowData = this.$rowData.filter(org => org.id !== organizationId)
  }

  /**
   * Validates onboarding step
   */
  validateOnboardingStep(
    organizationData?: OrganizationDomain.OrganizationSummary[]
  ): OnboardingStepValidationResult {
    if (!organizationData || organizationData.length === 0) {
      return {
        isValid: false,
        errorMessage: this.t(
          'routes.onboarding.steps.create_organization.validation.required'
        )
      }
    }
    return { isValid: true }
  }

  /**
   * Saves onboarding step
   */
  async saveOnboardingStep(): Promise<boolean> {
    // For organization management, organizations are saved individually through their modals
    return true
  }

  /**
   * Checks for unsaved changes in onboarding step
   */
  hasUnsavedOnboardingChanges(): boolean {
    // No global unsaved changes for the organization list view
    return false
  }

  /**
   * Gets the base column definitions for the table (without cell renderers)
   */
  getBaseColumnDefinitions(): Partial<ColDef<EhrConnectionRowData>>[] {
    return [
      {
        field: 'name',
        headerName: this.t('routes.ehrConnection.columns.name'),
        minWidth: 100,
        flex: 10,
        sort: 'asc',
        comparator: (valueA: string, valueB: string) => {
          return valueA.toLowerCase().localeCompare(valueB.toLowerCase())
        }
      },
      {
        field: 'system',
        headerName: this.t('routes.ehrConnection.columns.system'),
        width: 150
      },
      {
        field: 'updated_at',
        headerName: this.t('routes.ehrConnection.columns.lastUpdated'),
        width: 200
      },
      {
        field: 'frequency',
        headerName: this.t('routes.ehrConnection.columns.frequency'),
        width: 150
      },
      {
        field: 'status',
        headerName: this.t('routes.ehrConnection.columns.status'),
        width: 150
      },
      {
        colId: 'actions',
        minWidth: 60,
        flex: 1,
        headerName: '',
        sortable: false,
        filter: false,
        resizable: false
      }
    ]
  }

  /**
   * Formats a date for display
   */
  formatDateForDisplay(dateString: string): string {
    return this._formatDate(dateString)
  }

  /**
   * Checks if a status indicates disabled state
   */
  isStatusDisabled(status: string): boolean {
    return this._isStatusDisabled(status)
  }

  /**
   * Gets formatted frequency display text
   */
  getFormattedFrequency(frequency: string): string {
    return typeof frequency === 'string' && frequency.length > 0
      ? stringUtils.capitalize(frequency)
      : this.t('common.labels.notConfigured')
  }

  /**
   * Gets status CSS classes for styling
   */
  getStatusClasses(status: string): string {
    let className = 'text-bold '

    switch (status.toLowerCase()) {
      case 'healthy':
        className +=
          'text-[#077D56] bg-[#DDF8DE] dark:text-[#36D399] dark:bg-[#193327]'
        break
      case 'error':
        className +=
          'text-[#DC2626] bg-[#FDF6F6] dark:text-[#FF7B7B] dark:bg-[#311B1B]'
        break
      default: // 'disabled'
        className +=
          'text-[#676767] bg-[#F5F5F5] dark:text-[#A0A0A0] dark:bg-[#2A2A2A]'
    }

    return className
  }

  /**
   * Gets status label for display
   */
  getStatusLabel(status: string): string {
    return this.rootStore.i18nHelpers.tUnsafe(
      `routes.ehrConnection.createOrganization.statuses.${status}`
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the store configuration
   */
  @computed
  get storeConfig(): EhrConnectionStoreConfig {
    return this.$storeConfig
  }

  /**
   * Whether column reordering is enabled in the UI
   */
  @computed
  get isColumnReorderingEnabled(): boolean {
    return this.$storeConfig.enableColumnReordering ?? true
  }

  /**
   * Gets the current edit state
   */
  @computed
  get isEdit(): boolean {
    return this.$isEdit
  }

  /**
   * Gets the current test state
   */
  @computed
  get isTest(): boolean {
    return this.$isTest
  }

  /**
   * Gets the organization modal open state
   */
  @computed
  get isOrganizationModalOpen(): boolean {
    return this.$isOrganizationModalOpen
  }

  /**
   * Gets the delete modal open state
   */
  @computed
  get isDeleteModalOpen(): boolean {
    return this.$isDeleteModalOpen
  }

  /**
   * Gets the EHR notes modal open state
   */
  @computed
  get isEhrNotesModalOpen(): boolean {
    return this.$isEhrNotesModalOpen
  }

  /**
   * Gets the selected organization
   */
  @computed
  get selectedOrganization(): EhrConnectionRowData | null {
    return this.$selectedOrganization
  }

  /**
   * Gets the processing state
   */
  @computed
  get isProcessing(): boolean {
    return this.$isProcessing
  }

  /**
   * Gets the delete error state
   */
  @computed
  get hasDeleteError(): boolean {
    return this.$hasDeleteError
  }

  /**
   * Gets the row data
   */
  @computed
  get rowData(): EhrConnectionRowData[] {
    return this.$rowData
  }

  /**
   * Gets the EHR vendor data
   */
  @computed
  get ehrVendorData(): EHRVendorDomain.EHRVendor[] {
    return this.$ehrVendorData
  }

  /**
   * Actions
   */

  /**
   * Set the column reordering configuration
   */
  @action
  setColumnReorderingEnabled(enabled: boolean): void {
    this.$storeConfig = {
      ...this.$storeConfig,
      enableColumnReordering: enabled
    }
  }

  /**
   * Sets the edit state
   */
  @action
  setIsEdit(isEdit: boolean): void {
    this.$isEdit = isEdit
  }

  /**
   * Sets the test state
   */
  @action
  setIsTest(isTest: boolean): void {
    this.$isTest = isTest
  }

  /**
   * Sets the organization modal open state
   */
  @action
  setIsOrganizationModalOpen(isOpen: boolean): void {
    this.$isOrganizationModalOpen = isOpen
  }

  /**
   * Sets the delete modal open state
   */
  @action
  setIsDeleteModalOpen(isOpen: boolean): void {
    this.$isDeleteModalOpen = isOpen
  }

  /**
   * Sets the EHR notes modal open state
   */
  @action
  setIsEhrNotesModalOpen(isOpen: boolean): void {
    this.$isEhrNotesModalOpen = isOpen
  }

  /**
   * Sets the selected organization
   */
  @action
  setSelectedOrganization(organization: EhrConnectionRowData | null): void {
    this.$selectedOrganization = organization
  }

  /**
   * Sets the processing state
   */
  @action
  setIsProcessing(isProcessing: boolean): void {
    this.$isProcessing = isProcessing
  }

  /**
   * Sets the delete error state
   */
  @action
  setHasDeleteError(hasError: boolean): void {
    this.$hasDeleteError = hasError
  }

  /**
   * Sets the row data
   */
  @action
  setRowData(data: EhrConnectionRowData[]): void {
    this.$rowData = data
  }

  /**
   * Sets the EHR vendor data
   */
  @action
  setEhrVendorData(data: EHRVendorDomain.EHRVendor[]): void {
    this.$ehrVendorData = data
  }

  /**
   * Opens the create organization modal
   */
  @action
  openCreateModal(): void {
    this.$isEdit = false
    this.$isTest = false
    this.$isOrganizationModalOpen = true
  }

  /**
   * Closes the organization modal and resets related state
   */
  @action
  closeOrganizationModal(): void {
    this.$isOrganizationModalOpen = false
    this.$isEdit = false
    this.$isTest = false
    this.$selectedOrganization = null
  }

  /**
   * Opens the edit modal for a specific organization
   */
  @action
  openEditModal(organization: EhrConnectionRowData): void {
    this.$selectedOrganization = organization
    this.$isEdit = true
    this.$isTest = false
    this.$isOrganizationModalOpen = true
  }

  /**
   * Opens the test modal for a specific organization
   */
  @action
  openTestModal(organization: EhrConnectionRowData): void {
    this.$selectedOrganization = organization
    this.$isEdit = false
    this.$isTest = true
    this.$isOrganizationModalOpen = true
  }

  /**
   * Opens the delete modal for a specific organization
   */
  @action
  openDeleteModal(organization: EhrConnectionRowData): void {
    this.$selectedOrganization = organization
    this.$hasDeleteError = false
    this.$isDeleteModalOpen = true
  }

  /**
   * Closes the delete modal and resets related state
   */
  @action
  closeDeleteModal(): void {
    this.$isDeleteModalOpen = false
    this.$selectedOrganization = null
  }

  /**
   * Opens the EHR notes modal for a specific organization
   */
  @action
  openEhrNotesModal(organization: EhrConnectionRowData): void {
    this.$selectedOrganization = organization
    this.$isEhrNotesModalOpen = true
  }

  /**
   * Closes the EHR notes modal
   */
  @action
  closeEhrNotesModal(): void {
    this.$isEhrNotesModalOpen = false
  }

  /**
   * Private Methods
   */

  /**
   * Handles test route by finding organization and opening test modal
   */
  private _handleTestRoute(
    testMatch: MakeRouteMatchUnion<RegisteredRouter>
  ): void {
    const organizationId = (
      testMatch.params as Record<string, string | undefined>
    )?.organizationId
    if (!organizationId) return

    const organization = this.$rowData.find(org => org.id === organizationId)
    if (organization) {
      this.openTestModal(organization)
    }
  }

  /**
   * Handles edit route by finding organization and opening edit modal
   */
  private _handleEditRoute(
    editMatch: MakeRouteMatchUnion<RegisteredRouter>
  ): void {
    const organizationId = (
      editMatch.params as Record<string, string | undefined>
    )?.organizationId
    if (!organizationId) return

    const organization = this.$rowData.find(org => org.id === organizationId)
    if (organization) {
      this.openEditModal(organization)
    }
  }

  /**
   * Formats a date string to a localized format
   */
  private _formatDate(dateString: string): string {
    try {
      // Try to parse the date - could be ISO format or another format
      let dateTime: DateTime
      if (dateString.includes('T') || dateString.includes('-')) {
        dateTime = DateTime.fromISO(dateString)
      } else {
        // Try to parse as a regular date string
        dateTime = DateTime.fromJSDate(new Date(dateString))
      }

      if (dateTime.isValid) {
        // Format as MM/DD/YYYY, H:MMPP for US locales
        return dateTime.toFormat('MM/dd/yyyy, h:mma')
      }
      this.logger.warn(
        `[EhrConnectionStore] Invalid date string: '${dateString}'`
      )
      // If invalid, return original string
      return dateString
    } catch (e) {
      // If parsing fails, use the original string
      this.logger.error('Date parsing failed:', e)
      return dateString
    }
  }

  /**
   * Checks if status indicates disabled state
   */
  private _isStatusDisabled(status: string): boolean {
    return (
      Boolean(status) &&
      status.toLowerCase() !== 'healthy' &&
      status.toLowerCase() !== 'error'
    )
  }

  /**
   * Static Methods
   */

  /**
   * Helper function to generate valid time values (30-minute intervals)
   */
  static generateValidTimeValues(): string[] {
    const validTimes: string[] = []

    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const dt = DateTime.fromObject({ hour, minute })
        validTimes.push(dt.toFormat('HH:mm'))
      }
    }

    return validTimes
  }

  /**
   * Helper function to validate and normalize time values
   */
  static validateAndNormalizeTime(timeValue: string): string {
    if (!timeValue) return '00:00'

    // Extract just the HH:MM portion if the time includes seconds
    const timeOnly =
      timeValue.split(':').length === 3
        ? timeValue.slice(0, 5) // Remove seconds, keep HH:MM
        : timeValue

    // Get valid time options and check if the time is valid
    const validTimes = EhrConnectionStore.generateValidTimeValues()
    if (validTimes.includes(timeOnly)) {
      return timeOnly
    }
    // Log error if time is invalid
    console.error(
      `[EhrConnectionStore] Invalid time value: '${timeValue}' normalized to '00:00'`
    )
    return '00:00'
  }

  /**
   * Generate time options at 30-minute intervals using Luxon for formatting
   */
  static generateTimeOptions(
    locale?: string
  ): { value: string; display: string }[] {
    const options: { value: string; display: string }[] = []
    const validTimeValues = EhrConnectionStore.generateValidTimeValues()

    validTimeValues.forEach(timeValue => {
      const [hour, minute] = timeValue.split(':').map(Number)
      const dt = DateTime.fromObject({ hour, minute }, { locale })

      const timeDisplay = dt.toLocaleString(DateTime.TIME_SIMPLE)
      options.push({ value: timeValue, display: timeDisplay })
    })

    return options
  }
}
