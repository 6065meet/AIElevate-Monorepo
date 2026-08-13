import { action, computed, makeObservable, observable } from 'mobx'
import { nanoid } from 'nanoid'
import {
  isDomain,
  isIPv4,
  isIPv6
} from '@/library-common-resources/utils/guards/patterns'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import { focusOnField } from '@/src/utils/focusFieldValidation'
import getStateHash from '../libs/helpers/getStateHash'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'
import { ListManager } from './ListManager'

export interface ToastOptions {
  title: string
  description?: string
  variant: 'success' | 'destructive'
}

export type ToastFunction = (options: ToastOptions) => void

export type FocusFieldCallback = () => void

export type SaveSettingsFunction = (
  request: SecuritySettingsDomain.SecuritySettingsCreateRequest,
  callbacks: {
    onSuccess: () => void
    onError: (error: Error) => void
  }
) => void

export interface HandleSaveOptions {
  toast: ToastFunction
  focusFirstInvalidField: FocusFieldCallback
}

export interface OnboardingValidationOptions {
  focusFirstInvalidField: FocusFieldCallback
}

export interface OnboardingSaveOptions {
  saveSettings: SaveSettingsFunction
  toast: ToastFunction
  focusFirstInvalidField: FocusFieldCallback
}

export interface IpList {
  id: string
  ip: string
  description: string
  createdAt: Date
}

export interface DomainList {
  id: string
  domain: string
  description: string
  createdAt: Date
}

export type SecuritySettingsState = {
  ipsActive: boolean
  domainsActive: boolean
  ips: Array<{
    ip: string
    description: string
    createdAt: string
  }>
  domains: Array<{
    domain: string
    description: string
    createdAt: string
  }>
}

/**
 * Interface for tracking field-specific validation errors
 */
export interface FieldValidationErrors {
  /** Maps entry index to field errors */
  ipEntries: Record<number, { ip?: string; description?: string }>
  domainEntries: Record<number, { domain?: string; description?: string }>
}

/**
 * Manages security settings including IP and domain filtering
 */
export class SecuritySettingsStore extends BaseStore {
  @observable private $ipsActive = false
  @observable private $domainsActive = false
  @observable private $ipsManager: ListManager<IpList>
  @observable private $domainsManager: ListManager<DomainList>
  @observable private $stateHash: string = ''
  @observable private $isLoading = false
  @observable private $isInitialized = false
  @observable private $fieldErrors: FieldValidationErrors = {
    ipEntries: {},
    domainEntries: {}
  }

  private _changesTracker =
    new UnsavedChangesTrackerStore<SecuritySettingsState>()

  /**
   * Constructs a new SecuritySettingsStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    this.$ipsManager = new ListManager<IpList>(() => ({
      id: nanoid(),
      ip: '',
      description: '',
      createdAt: new Date()
    }))

    this.$domainsManager = new ListManager<DomainList>(() => ({
      id: nanoid(),
      domain: '',
      description: '',
      createdAt: new Date()
    }))

    makeObservable(this)
    this._generateStateHash()
  }

  /**
   * Public Methods
   */

  isIpRemovable(index: number, entry: IpList): boolean {
    return this.ipsActive && !(index === 0 && !entry.ip && !entry.description)
  }

  isDomainRemovable(index: number, entry: DomainList): boolean {
    return (
      this.domainsActive &&
      !(index === 0 && !entry.domain && !entry.description)
    )
  }

  isIpDescriptionEditable(index: number, entry: IpList): boolean {
    return this.ipsActive
  }

  isDomainDescriptionEditable(index: number, entry: DomainList): boolean {
    return this.domainsActive
  }

  isIpAddressEditable(index: number, entry: IpList): boolean {
    return this.ipsActive
  }

  isDomainEditable(index: number, entry: DomainList): boolean {
    return this.domainsActive
  }

  /**
   * Loads security settings from the server
   */
  async loadSecuritySettings(): Promise<void> {
    if (this.$isLoading) {
      return
    }

    try {
      this.setIsLoading(true)
      const response =
        await this.environment.securitySettingsRestService.getSecuritySettings(
          {}
        )
      this.populateFromResponse(response)
      this.markAsInitialized()
    } catch (error) {
      console.error('Failed to load security settings:', error)
      throw error
    } finally {
      this.setIsLoading(false)
    }
  }

  /**
   * Populates store data from API response
   */
  populateFromResponse(
    response: SecuritySettingsDomain.SecuritySettingsGetResponse
  ): void {
    const { properties } = response

    this.setIpsActive(properties.ipSettings.active)
    this.setDomainsActive(properties.domainSettings.active)

    const ips = properties.ipSettings.ips.map(ip => ({
      id: nanoid(),
      ip: ip.ip,
      description: ip.description,
      createdAt: new Date(ip.createdAt)
    }))
    this.setIps(ips)

    const domains = properties.domainSettings.domains.map(domain => ({
      id: nanoid(),
      domain: domain.domain,
      description: domain.description,
      createdAt: new Date(domain.createdAt)
    }))
    this.setDomains(domains)
  }

  /**
   * Checks if current state matches the saved state
   */
  isStatePristine(): boolean {
    const currentHash = getStateHash(this._getHashableState())
    return currentHash === this.$stateHash
  }

  /**
   * Converts store data to configuration object
   */
  toConfigObject() {
    return {
      domainSettings: {
        active: this.domainsActive,
        domains: this.domains.map(domain => ({
          domain: domain.domain,
          description: domain.description,
          createdAt: domain.createdAt.toISOString()
        }))
      },
      ipSettings: {
        active: this.ipsActive,
        ips: this.ips.map(ip => ({
          ip: ip.ip,
          description: ip.description,
          createdAt: ip.createdAt.toISOString()
        }))
      }
    }
  }

  /**
   * Validates current security settings
   */
  validate(list?: 'ips' | 'domains'): boolean {
    // Reset validation
    let isValid = true
    this.clearFieldErrors()

    // Validate IPs - only if IP filtering is active
    if (['ips', undefined].includes(list) && this.ipsActive) {
      if (
        this.ips.filter(ip => ip.ip.trim() || ip.description.trim()).length ===
        0
      ) {
        // If no valid entries exist, mark the first entry as requiring both fields
        if (this.ips.length === 0) {
          // Add an entry if none exist to show validation errors
          this.addIp()
        }
        this.setFieldError('ip', 0, {
          ip: this.t(
            'routes.config.securitySettings.ipAllowList.validation.required'
          ),
          description: this.t(
            'routes.config.securitySettings.ipAllowList.validation.descriptionRequired'
          )
        })
        isValid = false
      } else {
        // Validate all entries
        for (let i = 0; i < this.ips.length; i++) {
          const entry = this.ips[i]
          const errors: { ip?: string; description?: string } = {}

          // Skip completely empty entries (they're optional)
          if (!entry.ip.trim() && !entry.description.trim()) {
            continue
          }

          // Validate IP field
          if (!entry.ip.trim()) {
            errors.ip = this.t(
              'routes.config.securitySettings.ipAllowList.validation.required'
            )
          } else if (!isIPv4(entry.ip) && !isIPv6(entry.ip)) {
            errors.ip = this.t(
              'routes.config.securitySettings.ipAllowList.validation.invalidFormat'
            )
          }

          // Validate description field
          if (!entry.description.trim()) {
            errors.description = this.t(
              'routes.config.securitySettings.ipAllowList.validation.descriptionRequired'
            )
          }

          // Set errors if any exist
          if (Object.keys(errors).length > 0) {
            this.setFieldError('ip', i, errors)
            isValid = false
          }
        }
      }
    }

    // Validate domains - only if domain filtering is active
    if (['domains', undefined].includes(list) && this.domainsActive) {
      if (
        this.domains.filter(
          domain => domain.domain.trim() || domain.description.trim()
        ).length === 0
      ) {
        // If no valid entries exist, mark the first entry as requiring both fields
        if (this.domains.length === 0) {
          // Add an entry if none exist to show validation errors
          this.addDomain()
        }
        this.setFieldError('domain', 0, {
          domain: this.t(
            'routes.config.securitySettings.domainList.validation.required'
          ),
          description: this.t(
            'routes.config.securitySettings.domainList.validation.descriptionRequired'
          )
        })
        isValid = false
      } else {
        // Validate all entries
        for (let i = 0; i < this.domains.length; i++) {
          const entry = this.domains[i]
          const errors: { domain?: string; description?: string } = {}

          // Skip completely empty entries (they're optional)
          if (!entry.domain.trim() && !entry.description.trim()) {
            continue
          }

          // Validate domain field
          if (!entry.domain.trim()) {
            errors.domain = this.t(
              'routes.config.securitySettings.domainList.validation.required'
            )
          } else if (!isDomain(entry.domain)) {
            errors.domain = this.t(
              'routes.config.securitySettings.domainList.validation.invalidFormat'
            )
          }

          // Validate description field
          if (!entry.description.trim()) {
            errors.description = this.t(
              'routes.config.securitySettings.domainList.validation.descriptionRequired'
            )
          }

          // Set errors if any exist
          if (Object.keys(errors).length > 0) {
            this.setFieldError('domain', i, errors)
            isValid = false
          }
        }
      }
    }

    return isValid
  }

  /**
   * Saves security settings to the server
   */
  async saveSecuritySettings(): Promise<void> {
    if (!this.validate()) {
      throw new Error('Validation failed: Please check your inputs.')
    }

    const request = {
      config: {
        ipSettings: {
          active: this.ipsActive,
          ips: this.ips.map(ip => ({
            ip: ip.ip,
            description: ip.description,
            createdAt: ip.createdAt.toISOString()
          }))
        },
        domainSettings: {
          active: this.domainsActive,
          domains: this.domains.map(domain => ({
            domain: domain.domain,
            description: domain.description,
            createdAt: domain.createdAt.toISOString()
          }))
        }
      }
    } satisfies SecuritySettingsDomain.SecuritySettingsCreateRequest

    try {
      await this.environment.securitySettingsRestService.postSecuritySettings(
        request
      )
      this._generateStateHash()
    } catch (error) {
      console.error('Failed to save security settings:', error)
      throw error
    }
  }

  /**
   * Refreshes the state hash
   */
  refreshStateHash(): void {
    this._generateStateHash()
  }

  /**
   * Handles the main save operation with toast notifications
   */
  async handleSave(options: HandleSaveOptions): Promise<boolean> {
    //first validate
    if (!this.validate()) {
      options.focusFirstInvalidField()
      return false
    }
    // now try to save
    try {
      await this.saveSecuritySettings()
      options.toast({
        title: this.t('common.labels.successfullySaved'),
        description: this.t(
          'routes.config.securitySettings.saveSuccessDescription'
        ),
        variant: 'success'
      })
      return true
    } catch (error) {
      console.error('Failed to save security settings:', error)
      options.toast({
        title: this.t('common.labels.failedToSave'),
        description: this.t(
          'routes.config.securitySettings.saveFailureDescription'
        ),
        variant: 'destructive'
      })
      return false
    }
  }

  /**
   * Handles validation with speed bump dialog if security not configured
   */
  async handleOnboardingValidation(
    options: OnboardingValidationOptions
  ): Promise<OnboardingStepValidationResult> {
    // Normal validation for non-onboarding or when security is configured
    const isValid = this.validate()

    if (isValid && this.isSecurityNotConfigured) {
      // Show onboarding confirmation dialog before allowing to proceed without configuring security
      this.stores.onboardingStore.setSuppressLoadingAnimation(true)

      // Dynamically import required components to avoid circular dependencies
      const { TypedTrans } = await import('@/src/components/common/TypedTrans')
      const { Alert, ButtonVariant, ButtonSubVariant } = await import(
        '@/service-design-system'
      )
      const { createElement } = await import('react')

      const confirmed = await this.ui.showConfirm(
        createElement(
          Alert,
          { variant: 'warn' },
          createElement(TypedTrans, {
            i18nKey:
              'routes.config.securitySettings.onboardingConfirmDialog.description'
          })
        ),
        {
          title: this.t(
            'routes.config.securitySettings.onboardingConfirmDialog.title'
          ),
          confirmLabel: this.t(
            'routes.config.securitySettings.onboardingConfirmDialog.continueLabel'
          ),
          cancelLabel: this.t(
            'routes.config.securitySettings.onboardingConfirmDialog.cancelLabel'
          ),
          className: 'min-w-[37.8125rem]',
          confirmButtonProps: {
            variant: ButtonVariant.OUTLINE,
            subVariant: ButtonSubVariant.DESTRUCTIVE
          }
        }
      )
      this.stores.onboardingStore.setSuppressLoadingAnimation(false)

      if (!confirmed) {
        // User cancelled, don't proceed
        return { isValid: false }
      }

      // User confirmed, proceed since we already validated
      return { isValid: true }
    }

    if (!isValid) {
      // Focus on the first invalid field after a short delay to ensure DOM is updated
      setTimeout(() => {
        options.focusFirstInvalidField()
      }, 100)
    }

    return {
      isValid,
      errorMessage: isValid
        ? undefined
        : this.t('routes.config.securitySettings.validation.description')
    }
  }

  /**
   * Handles onboarding step save with validation and toast notifications
   */
  async handleOnboardingSave(options: OnboardingSaveOptions): Promise<boolean> {
    // Validate first
    if (!this.validate()) {
      options.toast({
        title: this.t('routes.config.securitySettings.validation.title'),
        description: this.t(
          'routes.config.securitySettings.validation.description'
        ),
        variant: 'destructive'
      })
      // Focus on the first invalid field
      setTimeout(() => {
        options.focusFirstInvalidField()
      }, 100)
      return false
    }

    const config = this.toConfigObject()

    return await new Promise<boolean>(resolve => {
      options.saveSettings(
        { config },
        {
          onSuccess: () => {
            this.refreshStateHash()
            resolve(true)
          },
          onError: error => {
            console.error('Failed to save security settings:', error)
            options.toast({
              title: this.t('routes.config.securitySettings.saveError.title'),
              description: this.t(
                'routes.config.securitySettings.saveError.description'
              ),
              variant: 'destructive'
            })
            resolve(false)
          }
        }
      )
    })
  }

  /**
   * Checks if there are unsaved changes for onboarding step
   */
  hasUnsavedChangesForStep(): boolean {
    return this.unsavedChanges
  }

  /**
   * Handles leave action by discarding changes
   */
  async handleLeaveWithoutSaving(): Promise<void> {
    this.clearFieldErrors()
    await this.discardChanges()
  }

  /**
   * Focuses the first invalid field using the global helper
   */
  focusFirstInvalidField(): void {
    const firstInvalid = this.firstInvalidField
    if (!firstInvalid) return

    focusOnField(firstInvalid)
  }

  /**
   * Computed Properties
   */

  @computed
  get isIpCreationAllowed(): boolean {
    return this.ipsActive && !this.ips.some(ip => !ip.ip || !ip.description)
  }

  @computed
  get isDomainCreationAllowed(): boolean {
    return (
      this.domainsActive &&
      !this.domains.some(domain => !domain.domain || !domain.description)
    )
  }

  /**
   * Gets the state hash
   */
  @computed
  get stateHash(): string {
    return this.$stateHash
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets whether the store is initialized
   */
  @computed
  get isInitialized(): boolean {
    return this.$isInitialized
  }

  /**
   * Gets whether IP filtering is active
   */
  @computed
  get ipsActive(): boolean {
    return this.$ipsActive
  }

  /**
   * Gets whether domain filtering is active
   */
  @computed
  get domainsActive(): boolean {
    return this.$domainsActive
  }

  /**
   * Gets the IP list
   */
  @computed
  get ips(): IpList[] {
    return this.$ipsManager.list
  }

  /**
   * Gets the domain list
   */
  @computed
  get domains(): DomainList[] {
    return this.$domainsManager.list
  }

  /**
   * Check if there are unsaved changes using the new tracker
   */
  @computed
  get unsavedChanges(): boolean {
    return this._changesTracker.hasUnsavedChanges(this._getCurrentState())
  }

  /**
   * Checks if IP allow list form should be shown
   */
  @computed
  get showIPAllowListForm(): boolean {
    return this.ipsActive || this.ips.length > 0
  }

  /**
   * Checks if domain list form should be shown
   */
  @computed
  get showDomainListForm(): boolean {
    return this.domainsActive || this.domains.length > 0
  }

  /**
   * Check if IP allow list is invalid
   */
  @computed
  get isIpAllowListInvalid(): boolean {
    return Object.keys(this.$fieldErrors.ipEntries).length > 0
  }

  /**
   * Check if domain list is invalid
   */
  @computed
  get isDomainListInvalid(): boolean {
    // check if any domain entry has errors
    return Object.keys(this.$fieldErrors.domainEntries).length > 0
  }

  /**
   * Get field-specific validation errors
   */
  @computed
  get fieldErrors(): FieldValidationErrors {
    return this.$fieldErrors
  }

  /**
   * Get the first invalid field for focus management
   * Returns an object with type, index, and field name
   */
  @computed
  get firstInvalidField(): {
    type: 'ip' | 'domain'
    index: number
    field: 'ip' | 'domain' | 'description'
  } | null {
    // Check IP entries first
    for (let i = 0; i < this.ips.length; i++) {
      const errors = this.$fieldErrors.ipEntries[i]
      if (errors) {
        if (errors.ip) {
          return { type: 'ip', index: i, field: 'ip' }
        }
        if (errors.description) {
          return { type: 'ip', index: i, field: 'description' }
        }
      }
    }

    // Check domain entries
    for (let i = 0; i < this.domains.length; i++) {
      const errors = this.$fieldErrors.domainEntries[i]
      if (errors) {
        if (errors.domain) {
          return { type: 'domain', index: i, field: 'domain' }
        }
        if (errors.description) {
          return { type: 'domain', index: i, field: 'description' }
        }
      }
    }

    return null
  }

  /**
   * Checks if security is not configured (neither IP nor domain filtering is active)
   */
  @computed
  get isSecurityNotConfigured(): boolean {
    return !this.ipsActive && !this.domainsActive
  }

  /**
   * Actions
   */

  /**
   * Discards all unsaved changes and reloads the last saved settings from the server
   */
  @action
  async discardChanges(): Promise<void> {
    console.log('Discarding unsaved changes...')
    await this.loadSecuritySettings()
    this.refreshStateHash()
    console.log('Unsaved changes discarded.')
  }

  /**
   * Sets IP filtering active state
   */
  @action
  setIpsActive(value: boolean, autoCreateFirst: boolean = false): void {
    this.$ipsActive = value
    if (value && !this.ips.length && autoCreateFirst) {
      // add an empty entry for user convenience
      this.addIp()
    } else if (!value) {
      // Remove blank entries when disabling IP filtering
      this.removeBlankIpEntries()
    }
  }

  /**
   * Sets domain filtering active state
   */
  @action
  setDomainsActive(value: boolean, autoCreateFirst: boolean = false): void {
    this.$domainsActive = value
    if (value && !this.domains.length && autoCreateFirst) {
      // add an empty entry for user convenience
      this.addDomain()
    } else if (!value) {
      // Remove blank entries when disabling domain filtering
      this.removeBlankDomainEntries()
    }
  }

  /**
   * Sets loading state
   */
  @action
  setIsLoading(value: boolean): void {
    this.$isLoading = value
  }

  /**
   * Marks store as initialized and generates state hash
   */
  @action
  markAsInitialized(): void {
    this.$isInitialized = true
    this._generateStateHash()
  }

  /**
   * Adds new IP entry to the list
   */
  @action
  addIp(ip = '', description = ''): void {
    this.$ipsManager.add({
      ip,
      description,
      createdAt: new Date()
    })
  }

  /**
   * Updates existing IP entry
   */
  @action
  updateIp(index: number, updates: Partial<IpList>): void {
    // Check if IP list was disabled before the update

    if ('ip' in updates) {
      updates.ip = String(updates.ip)
    }
    if ('description' in updates) {
      updates.description = String(updates.description)
    }

    this.$ipsManager.update(index, updates)

    // Clear field-specific errors for this entry when user starts typing
    this.clearFieldErrorsForEntry('ip', index)
  }

  /**
   * Updates specific field of an IP entry and clears only that field's error
   */
  @action
  updateIpField(
    index: number,
    field: 'ip' | 'description',
    value: string
  ): void {
    // Check if IP list was disabled before the update

    const updates: Partial<IpList> = { [field]: value }
    this.$ipsManager.update(index, updates)

    // Clear error only for the specific field being updated
    this.clearFieldErrorForSpecificField('ip', index, field)
  }

  /**
   * Removes IP entry from the list
   */
  @action
  removeIp(index: number): void {
    this.$ipsManager.remove(index)

    // Clear field errors for this entry and reindex remaining errors
    const newIpErrors: Record<number, { ip?: string; description?: string }> =
      {}
    Object.entries(this.$fieldErrors.ipEntries).forEach(([i, errors]) => {
      const entryIndex = parseInt(i)
      if (entryIndex < index) {
        // Keep entries before the removed one
        newIpErrors[entryIndex] = errors
      } else if (entryIndex > index) {
        // Shift entries after the removed one down by 1
        newIpErrors[entryIndex - 1] = errors
      }
      // Skip the removed entry (entryIndex === index)
    })
    this.$fieldErrors.ipEntries = newIpErrors
  }

  /**
   * Sets the entire IP list
   */
  @action
  setIps(ips: Omit<IpList, 'id'>[]): void {
    this.$ipsManager.set(ips)
  }

  /**
   * Removes IP entries that have blank values for both IP and description
   */
  @action
  private removeBlankIpEntries(): void {
    const nonBlankIps = this.ips.filter(
      ip => ip.ip.trim() || ip.description.trim()
    )
    this.setIps(nonBlankIps)

    // Clear field errors since we're removing entries
    this.$fieldErrors.ipEntries = {}
  }

  /**
   * Adds new domain entry to the list
   */
  @action
  addDomain(domain = '', description = ''): void {
    this.$domainsManager.add({
      domain,
      description,
      createdAt: new Date()
    })
  }

  /**
   * Updates existing domain entry
   */
  @action
  updateDomain(index: number, updates: Partial<DomainList>): void {
    // Check if domain list was disabled before the update

    if ('domain' in updates) {
      updates.domain = String(updates.domain)
    }
    if ('description' in updates) {
      updates.description = String(updates.description)
    }

    this.$domainsManager.update(index, updates)

    // Clear field-specific errors for this entry when user starts typing
    this.clearFieldErrorsForEntry('domain', index)
  }

  /**
   * Updates specific field of a domain entry and clears only that field's error
   */
  @action
  updateDomainField(
    index: number,
    field: 'domain' | 'description',
    value: string
  ): void {
    // Check if domain list was disabled before the update

    const updates: Partial<DomainList> = { [field]: value }
    this.$domainsManager.update(index, updates)

    // Clear error only for the specific field being updated
    this.clearFieldErrorForSpecificField('domain', index, field)
  }

  /**
   * Removes domain entry from the list
   */
  @action
  removeDomain(index: number): void {
    this.$domainsManager.remove(index)

    // Clear field errors for this entry and reindex remaining errors
    const newDomainErrors: Record<
      number,
      { domain?: string; description?: string }
    > = {}
    Object.entries(this.$fieldErrors.domainEntries).forEach(([i, errors]) => {
      const entryIndex = parseInt(i)
      if (entryIndex < index) {
        // Keep entries before the removed one
        newDomainErrors[entryIndex] = errors
      } else if (entryIndex > index) {
        // Shift entries after the removed one down by 1
        newDomainErrors[entryIndex - 1] = errors
      }
      // Skip the removed entry (entryIndex === index)
    })
    this.$fieldErrors.domainEntries = newDomainErrors
  }

  /**
   * Sets the entire domain list
   */
  @action
  setDomains(domains: Omit<DomainList, 'id'>[]): void {
    this.$domainsManager.set(domains)
  }

  /**
   * Removes domain entries that have blank values for both domain and description
   */
  @action
  private removeBlankDomainEntries(): void {
    const nonBlankDomains = this.domains.filter(
      domain => domain.domain.trim() || domain.description.trim()
    )
    this.setDomains(nonBlankDomains)

    // Clear field errors since we're removing entries
    this.$fieldErrors.domainEntries = {}
  }

  /**
   * Sets field-specific validation errors
   */
  @action
  setFieldError(
    type: 'ip' | 'domain',
    index: number,
    errors:
      | { ip?: string; description?: string }
      | { domain?: string; description?: string }
  ): void {
    if (type === 'ip') {
      this.$fieldErrors.ipEntries[index] = errors
    } else {
      this.$fieldErrors.domainEntries[index] = errors
    }
  }

  /**
   * Clears field-specific validation errors
   */
  @action
  clearFieldErrors(): void {
    this.$fieldErrors = {
      ipEntries: {},
      domainEntries: {}
    }
  }

  /**
   * Clears field errors for a specific entry
   */
  @action
  clearFieldErrorsForEntry(type: 'ip' | 'domain', index: number): void {
    if (type === 'ip') {
      delete this.$fieldErrors.ipEntries[index]
    } else {
      delete this.$fieldErrors.domainEntries[index]
    }
  }

  /**
   * Clears error for a specific field within an entry
   */
  @action
  clearFieldErrorForSpecificField(
    type: 'ip' | 'domain',
    index: number,
    field: 'ip' | 'domain' | 'description'
  ): void {
    if (type === 'ip') {
      if (this.$fieldErrors.ipEntries[index]) {
        if (field === 'ip') {
          delete this.$fieldErrors.ipEntries[index].ip
        } else if (field === 'description') {
          delete this.$fieldErrors.ipEntries[index].description
        }
        // Remove the entire entry if no errors remain
        if (Object.keys(this.$fieldErrors.ipEntries[index]).length === 0) {
          delete this.$fieldErrors.ipEntries[index]
        }
      }
    } else {
      if (this.$fieldErrors.domainEntries[index]) {
        if (field === 'domain') {
          delete this.$fieldErrors.domainEntries[index].domain
        } else if (field === 'description') {
          delete this.$fieldErrors.domainEntries[index].description
        }
        // Remove the entire entry if no errors remain
        if (Object.keys(this.$fieldErrors.domainEntries[index]).length === 0) {
          delete this.$fieldErrors.domainEntries[index]
        }
      }
    }
  }

  /**
   * Private Methods
   */

  /**
   * Gets the current state for change tracking
   */
  private _getCurrentState(): SecuritySettingsState {
    return {
      ipsActive: this.$ipsActive,
      domainsActive: this.$domainsActive,
      ips: this.ips
        .filter(ip => ip.ip.trim() || ip.description.trim())
        .map(ip => ({
          ip: ip.ip,
          description: ip.description,
          createdAt: ip.createdAt.toISOString()
        })),
      domains: this.domains
        .filter(domain => domain.domain.trim() || domain.description.trim())
        .map(domain => ({
          domain: domain.domain,
          description: domain.description,
          createdAt: domain.createdAt.toISOString()
        }))
    }
  }

  /**
   * Generates a hash of the current state
   */
  @action
  private _generateStateHash(): void {
    this.$stateHash = getStateHash(this._getHashableState())
    this._changesTracker.saveCurrentState(this._getCurrentState())
  }

  /**
   * Returns the state data for hashing
   */
  private _getHashableState() {
    return {
      ipsActive: this.$ipsActive,
      domainsActive: this.$domainsActive,
      ips: this.ips.filter(ip => ip.ip.trim() || ip.description.trim()),
      domains: this.domains.filter(
        domain => domain.domain.trim() || domain.description.trim()
      )
    }
  }

  /**
   * Static Methods
   */
}
