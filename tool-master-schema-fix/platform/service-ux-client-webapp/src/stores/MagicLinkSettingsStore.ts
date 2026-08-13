import { action, computed, makeObservable, observable } from 'mobx'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  getDefaultUserRole,
  getRolesWithDisplayNames,
  isValidUserRole
} from '@/src/constants/UserRoles'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'

export type MagicLinkRole = {
  id: UserDomain.UserRoleEnum
  name: string
}

// a list of time intervals in seconds for the slider where the index corresponds to the slider tick value
// ex: 3 ticks is 30 minutes, 4 ticks is 1 hour, etc.
export const timeIntervalsInSeconds = [
  60 * 5, // 5 minutes
  60 * 15, // 15 minutes
  60 * 30, // 30 minutes
  ...Array.from({ length: 24 }, (_, i) => 60 * 60 * (i + 1)) // Every hour until 24 hours
]

export type MagicLinkSettingsState = {
  active: boolean
  signupEnabled: boolean
  activateNewAccount: boolean
  expiryTime: number
  emailSubject: string
  defaultRoleId: string
}

export interface ToastOptions {
  title: string
  description: string
  variant: 'success' | 'destructive'
}

export type ToastFunction = (options: ToastOptions) => void

export interface HandleSaveOptions {
  focusEmailInput?: () => void
  toast: ToastFunction
}

/**
 * Manages magic link authentication settings and configurations
 */
export class MagicLinkSettingsStore extends BaseStore {
  @observable private $active = false
  @observable private $signupEnabled = false
  @observable private $activateNewAccount = false
  @observable private $expiryTime = 300
  @observable private $emailSubject = 'Login to Revenue Recovery'
  @observable private $defaultRoleId = getDefaultUserRole()
  @observable private $showEmailValidation = false
  @observable private $isInitialized = false

  public readonly loader = new LoaderStore(this.rootStore)
  public readonly saveLoader = new LoaderStore(this.rootStore)

  private _minExpiryTime = 1
  private _maxExpiryTime = timeIntervalsInSeconds.length
  private _roles: MagicLinkRole[] = [] // Will be initialized in constructor
  private _changesTracker =
    new UnsavedChangesTrackerStore<MagicLinkSettingsState>()
  private _lastLoadedSettings: LoginDomain.MagicLinkSettingsGetResponse | null =
    null
  private _initPromise: Promise<void> | null = null

  /**
   * Constructs a new MagicLinkSettingsStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)

    // Initialize roles with translated display names
    const t = this.t
    this._roles = getRolesWithDisplayNames(t)

    this._saveCurrentState()
  }

  /**
   * Public Methods
   */

  /**
   * Saves the current state as the baseline for change tracking
   */
  saveCurrentState(): void {
    this._saveCurrentState()
  }

  /**
   * Saves the current settings
   */
  async save(): Promise<void> {
    // ...perform save logic (e.g., API call)...
    this._saveCurrentState()
  }

  /**
   * Updates multiple settings at once from server response
   */
  updateSettings(settings: Partial<MagicLinkSettingsState>): void {
    if (settings.active !== undefined) this._setActive(settings.active)
    if (settings.signupEnabled !== undefined)
      this._setSignupEnabled(settings.signupEnabled)
    if (settings.activateNewAccount !== undefined)
      this._setActivateNewAccount(settings.activateNewAccount)
    if (settings.expiryTime !== undefined)
      this._setExpiryTime(settings.expiryTime)
    if (settings.emailSubject !== undefined)
      this._setEmailSubject(settings.emailSubject)
    if (settings.defaultRoleId !== undefined)
      this._setDefaultRoleId(settings.defaultRoleId)
  }

  /**
   * Sets the last loaded settings for state management
   */
  setLastLoadedSettings(
    settings: LoginDomain.MagicLinkSettingsGetResponse | null
  ): void {
    this._lastLoadedSettings = settings
    this._markInitialized()
  }

  /**
   * Gets the minimum expiry time in seconds
   */
  getMinExpiryTime(): number {
    return timeIntervalsInSeconds[0]
  }

  /**
   * Gets the maximum expiry time in seconds
   */
  getMaxExpiryTime(): number {
    return timeIntervalsInSeconds[timeIntervalsInSeconds.length - 1]
  }

  /**
   * Gets the expiry time in seconds from the current slider tick value
   */
  getSecondsFromSliderTickValue(): number {
    const idx = this.sliderTickValue - 1
    if (
      idx < 0 ||
      idx >= timeIntervalsInSeconds.length ||
      !Number.isInteger(idx)
    ) {
      // Fallback to minimum interval if out of bounds
      return timeIntervalsInSeconds[0]
    }
    return timeIntervalsInSeconds[idx]
  }

  /**
   * Loads settings from server response and updates store
   */
  loadFromServerSettings(
    settings: LoginDomain.MagicLinkSettingsGetResponse | null
  ): void {
    this.setLastLoadedSettings(settings)

    // A freshly-provisioned org has no Magic Link settings yet, so the server
    // responds with null. Keep the store's editable defaults in that case
    // instead of dereferencing a null response, which previously threw and
    // crashed the settings page to the error boundary.
    if (settings) {
      this._setActive(Boolean(settings.active))
      this._setSignupEnabled(settings.signupEnabled)
      this._setActivateNewAccount(settings.activateNewAccount)

      // Handle expiry time with closest interval fallback
      if (timeIntervalsInSeconds.includes(settings.linkExpiryTime)) {
        this._setExpiryTime(settings.linkExpiryTime)
      } else {
        const closestInterval = this._findClosestTimeInterval(
          settings.linkExpiryTime
        )
        this._setExpiryTime(closestInterval)
      }
    }

    this._setEmailSubject(
      settings?.emailSubject || this.t('routes.config.magiclink.email.default')
    )
    this._setDefaultRoleId(settings?.defaultRoleId || getDefaultUserRole())
    this._saveCurrentState()
  }

  /**
   * Formats time in seconds into a readable slider label
   */
  formatSliderLabel(seconds: number): { value: number; label: string } {
    const t = this.t
    let value = seconds / 60 // Convert seconds to minutes
    let label = t('routes.config.magiclink.expiryTime.minutes')

    if (value >= 60) {
      value = value / 60 // Convert minutes to hours
      if (value === 1) {
        label = t('routes.config.magiclink.expiryTime.hour')
      } else {
        label = t('routes.config.magiclink.expiryTime.hours')
      }
    }

    return { value, label }
  }

  /**
   * Prepares settings for save operation and validates email subject
   */
  prepareSaveSettings(focusEmailInput?: () => void): {
    isValid: boolean
    settings?: LoginDomain.MagicLinkSettingsGetRequest
  } {
    if (!this.$emailSubject?.trim()) {
      if (focusEmailInput) {
        focusEmailInput()
      }
      return { isValid: false }
    }

    this._setEmailSubject(this.$emailSubject.trim())

    const settings = {
      signupEnabled: this.$signupEnabled,
      activateNewAccount: this.$activateNewAccount,
      linkExpiryTime: this.$expiryTime,
      emailSubject: this.$emailSubject,
      defaultRoleId: this.$defaultRoleId
    }

    return { isValid: true, settings }
  }

  /**
   * Loads settings from the server and populates the store.
   * Reuses the in-flight promise if called concurrently and no-ops after a
   * successful load. Errors are captured on `loader` so routes can render an
   * error boundary; callers invoke this fire-and-forget and never see a
   * rejection.
   */
  async init(): Promise<void> {
    if (this.$isInitialized && !this.loader.isError) return
    if (this._initPromise) return this._initPromise

    this._initPromise = (async () => {
      this.loader.setIsLoading(true)
      try {
        const settings =
          await this.environment.restService.getMagicLinkSettings()
        this.loadFromServerSettings(settings)
        this.loader.setIsLoading(false)
      } catch (error) {
        this.loader.setError(error)
      } finally {
        this._initPromise = null
      }
    })()

    return this._initPromise
  }

  /**
   * Handles the main save operation with toast notifications
   */
  async handleSave(options: HandleSaveOptions): Promise<void> {
    this.showEmailValidationErrors()
    const prepareResult = this.prepareSaveSettings(options.focusEmailInput)

    if (!prepareResult.isValid || !prepareResult.settings) {
      return
    }

    const t = this.t

    this.saveLoader.setIsLoading(true)
    try {
      await this.environment.restService.putMagicLinkSettings(
        prepareResult.settings
      )
      this._saveCurrentState()
      this.saveLoader.setIsLoading(false)
      options.toast({
        title: t('routes.config.magiclink.saveSuccess.title'),
        description: t('routes.config.magiclink.saveSuccess.description'),
        variant: 'success'
      })
    } catch (error) {
      console.error('Failed to save settings:', error)
      this.saveLoader.setError(error)
      options.toast({
        title: t('routes.config.magiclink.saveError.title'),
        description: t('routes.config.magiclink.saveError.description'),
        variant: 'destructive'
      })
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current active state
   */
  @computed
  get active(): boolean {
    return this.$active
  }

  @computed
  get isInitialized(): boolean {
    return this.$isInitialized
  }

  /**
   * True while a load or save request is in flight. Consumers should gate
   * form controls on this so no interaction can race a pending request.
   */
  @computed
  get isBusy(): boolean {
    return this.loader.isLoading || this.saveLoader.isLoading
  }

  /**
   * Gets the current signup enabled state
   */
  @computed
  get signupEnabled(): boolean {
    return this.$signupEnabled
  }

  /**
   * Gets the current activate new account state
   */
  @computed
  get activateNewAccount(): boolean {
    return this.$activateNewAccount
  }

  /**
   * Gets the current expiry time in seconds
   */
  @computed
  get expiryTime(): number {
    return this.$expiryTime
  }

  /**
   * Gets the current email subject
   */
  @computed
  get emailSubject(): string {
    return this.$emailSubject
  }

  /**
   * Gets the current default role ID
   */
  @computed
  get defaultRoleId(): string {
    return this.$defaultRoleId
  }

  /**
   * Gets the current slider tick value (computed from expiry time)
   */
  @computed
  get sliderTickValue(): number {
    const index = timeIntervalsInSeconds.findIndex(
      interval => interval === this.$expiryTime
    )
    return index !== -1 ? index + 1 : 1 // +1 because slider starts at 1
  }

  /**
   * Gets the minimum expiry time
   */
  get minExpiryTime(): number {
    return this._minExpiryTime
  }

  /**
   * Gets the maximum expiry time
   */
  get maxExpiryTime(): number {
    return this._maxExpiryTime
  }

  /**
   * Gets the available roles
   */
  get roles(): MagicLinkRole[] {
    return this._roles
  }

  /**
   * Gets the last loaded settings
   */
  get lastLoadedSettings(): LoginDomain.MagicLinkSettingsGetResponse | null {
    return this._lastLoadedSettings
  }

  /**
   * Gets the email validation state
   */
  @computed
  get showEmailValidation(): boolean {
    return this.$showEmailValidation
  }

  /**
   * Checks if email subject is valid (not empty when trimmed)
   */
  @computed
  get isEmailSubjectValid(): boolean {
    return Boolean(this.$emailSubject?.trim())
  }

  /**
   * Checks if email validation should be shown and email is invalid
   */
  @computed
  get shouldShowEmailValidationError(): boolean {
    return this.$showEmailValidation && !this.isEmailSubjectValid
  }

  /**
   * Checks if there are unsaved changes
   */
  @computed
  get unsavedChanges(): boolean {
    return this._changesTracker.hasUnsavedChanges(this._getCurrentState())
  }

  /**
   * Actions
   */

  /**
   * Discards unsaved changes and reverts to last loaded settings
   */
  @action
  discardUnsavedChanges(): void {
    if (!this._lastLoadedSettings) return
    this.hideEmailValidationErrors()
    this._revertToSettings(this._lastLoadedSettings)
  }

  /**
   * Sets the active state
   */
  @action
  setActive(active: boolean): void {
    this._setActive(active)
  }

  /**
   * Sets the signup enabled state
   */
  @action
  setSignupEnabled(enabled: boolean): void {
    this._setSignupEnabled(enabled)
  }

  /**
   * Sets the activate new account state
   */
  @action
  setActivateNewAccount(activate: boolean): void {
    this._setActivateNewAccount(activate)
  }

  /**
   * Sets the expiry time
   */
  @action
  setExpiryTime(time: number): void {
    this._setExpiryTime(time)
  }

  /**
   * Sets the email subject
   */
  @action
  setEmailSubject(subject: string): void {
    this._setEmailSubject(subject)
  }

  /**
   * Sets the default role ID
   */
  @action
  setDefaultRoleId(roleId: string): void {
    this._setDefaultRoleId(roleId)
  }

  /**
   * Sets the slider tick value by updating the expiry time
   */
  @action
  setSliderTickValue(value: number): void {
    this._setExpiryTime(timeIntervalsInSeconds[value - 1])
  }

  /**
   * Shows email validation errors
   */
  @action
  showEmailValidationErrors(): void {
    this.$showEmailValidation = true
  }

  /**
   * Hides email validation errors
   */
  @action
  hideEmailValidationErrors(): void {
    this.$showEmailValidation = false
  }

  /**
   * Sets email subject with automatic validation state management
   */
  @action
  setEmailSubjectWithValidation(subject: string): void {
    this._setEmailSubject(subject)
    // Reset validation state when user starts typing and value becomes valid
    if (this.$showEmailValidation && subject.trim()) {
      this.$showEmailValidation = false
    }
  }

  /**
   * Private Methods
   */

  /**
   * Finds the closest time interval to the given time
   */
  private _findClosestTimeInterval(targetTime: number): number {
    let closestInterval = timeIntervalsInSeconds[0]
    let minDifference = Math.abs(closestInterval - targetTime)

    timeIntervalsInSeconds.forEach(interval => {
      const difference = Math.abs(interval - targetTime)
      if (difference < minDifference) {
        minDifference = difference
        closestInterval = interval
      }
    })

    return closestInterval
  }

  /**
   * Gets the current state for change tracking
   */
  private _getCurrentState(): MagicLinkSettingsState {
    return {
      active: this.$active,
      signupEnabled: this.$signupEnabled,
      activateNewAccount: this.$activateNewAccount,
      expiryTime: this.$expiryTime,
      emailSubject: this.$emailSubject,
      defaultRoleId: this.$defaultRoleId
    }
  }

  /**
   * Saves the current state to the changes tracker
   */
  @action
  private _saveCurrentState(): void {
    this._changesTracker.saveCurrentState(this._getCurrentState())
  }

  @action
  private _markInitialized(): void {
    this.$isInitialized = true
  }

  /**
   * Sets the active state internally
   */
  @action
  private _setActive(active: boolean): void {
    this.$active = active
  }

  /**
   * Sets the signup enabled state internally
   */
  @action
  private _setSignupEnabled(enabled: boolean): void {
    this.$signupEnabled = enabled
  }

  /**
   * Sets the activate new account state internally
   */
  @action
  private _setActivateNewAccount(activate: boolean): void {
    this.$activateNewAccount = activate
  }

  /**
   * Sets the expiry time internally
   */
  @action
  private _setExpiryTime(time: number): void {
    this.$expiryTime = time
  }

  /**
   * Sets the email subject internally
   */
  @action
  private _setEmailSubject(subject: string): void {
    this.$emailSubject = subject
  }

  /**
   * Sets the default role ID internally
   */
  @action
  private _setDefaultRoleId(roleId: string): void {
    // Guard against non-string values arriving from untyped callers at runtime
    if (typeof roleId !== 'string') {
      this.$defaultRoleId = getDefaultUserRole()
      return
    }

    // Validate roleId before assignment
    if (isValidUserRole(roleId)) {
      this.$defaultRoleId = roleId
      return
    }

    console.warn('Attempted to set invalid roleId:', roleId)
  }

  /**
   * Reverts the store state to the provided settings
   */
  @action
  private _revertToSettings(
    settings: LoginDomain.MagicLinkSettingsGetResponse
  ): void {
    this._setActive(Boolean(settings.active))
    this._setSignupEnabled(settings.signupEnabled)
    this._setActivateNewAccount(settings.activateNewAccount)
    this._setExpiryTime(settings.linkExpiryTime)
    this._setEmailSubject(settings.emailSubject)
    this._setDefaultRoleId(settings.defaultRoleId)

    this._saveCurrentState()
  }

  /**
   * Static Methods
   */
}
