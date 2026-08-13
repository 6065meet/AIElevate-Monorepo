import { action, computed, makeObservable, observable } from 'mobx'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  getDefaultUserRole,
  getRolesWithDisplayNames
} from '@/src/constants/UserRoles'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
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
  sliderTickValue: number
}

export interface SaveOptions {
  onSuccess?: () => void
  onError?: (error: Error) => void
}

export interface SaveCallbacks {
  updateSettings: (
    settings: any,
    options: { onSuccess: () => void; onError: (error: Error) => void }
  ) => void
}

export interface ValidationOptions {
  focusEmailInput?: () => void
  emailSubjectRequiredMessage: string
}

export interface ToastOptions {
  title: string
  description: string
  variant: 'success' | 'destructive'
}

export type ToastFunction = (options: ToastOptions) => void

export type UpdateSettingsFunction = (
  settings: any,
  callbacks: { onSuccess: () => void; onError: (error: Error) => void }
) => void

export interface HandleSaveOptions {
  focusEmailInput?: () => void
  updateSettings: UpdateSettingsFunction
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
  @observable private $sliderTickValue = 1
  @observable private $showEmailValidation = false

  private _minExpiryTime = 1
  private _maxExpiryTime = timeIntervalsInSeconds.length
  private _roles: MagicLinkRole[] = [] // Will be initialized in constructor
  private _changesTracker =
    new UnsavedChangesTrackerStore<MagicLinkSettingsState>()
  private _lastLoadedSettings: LoginDomain.MagicLinkSettingsGetResponse | null =
    null

  /**
   * Constructs a new MagicLinkSettingsStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)

    // Initialize roles with translated display names
    const t = this.rootStore.i18nHelpers.t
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
    if (settings.sliderTickValue !== undefined)
      this._setSliderTickValue(settings.sliderTickValue)
  }

  /**
   * Sets the last loaded settings for state management
   */
  setLastLoadedSettings(
    settings: LoginDomain.MagicLinkSettingsGetResponse
  ): void {
    this._lastLoadedSettings = settings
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
    return timeIntervalsInSeconds[this.$sliderTickValue - 1]
  }

  /**
   * Loads settings from server response and updates store
   */
  loadFromServerSettings(
    settings: LoginDomain.MagicLinkSettingsGetResponse
  ): void {
    const t = this.rootStore.i18nHelpers.t
    this.setLastLoadedSettings(settings)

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

    this._setEmailSubject(
      settings.emailSubject || t('routes.config.magiclink.email.default')
    )
    this._setDefaultRoleId(settings.defaultRoleId || getDefaultUserRole())
    this._saveCurrentState()
  }

  /**
   * Formats time in seconds into a readable slider label
   */
  formatSliderLabel(seconds: number): { value: number; label: string } {
    const t = this.rootStore.i18nHelpers.t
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
   * Validates the current store state for onboarding step
   */
  async validateForOnboarding(
    options: ValidationOptions
  ): Promise<OnboardingStepValidationResult> {
    if (!this.$emailSubject?.trim()) {
      if (options.focusEmailInput) {
        options.focusEmailInput()
      }
      return {
        isValid: false,
        errorMessage: options.emailSubjectRequiredMessage
      }
    }
    return { isValid: true }
  }

  /**
   * Saves current settings using provided callbacks
   */
  async saveSettings(
    callbacks: SaveCallbacks,
    options?: SaveOptions
  ): Promise<boolean> {
    // Validate email subject
    if (!this.$emailSubject?.trim()) {
      return false
    }

    // Trim email subject
    this._setEmailSubject(this.$emailSubject.trim())

    const settings = {
      signupEnabled: this.$signupEnabled,
      activateNewAccount: this.$activateNewAccount,
      linkExpiryTime: this.$expiryTime,
      emailSubject: this.$emailSubject,
      defaultRoleId: this.$defaultRoleId
    }

    return new Promise<boolean>(resolve => {
      callbacks.updateSettings(settings, {
        onSuccess: () => {
          this._saveCurrentState()
          if (options?.onSuccess) {
            options.onSuccess()
          }
          resolve(true)
        },
        onError: (error: Error) => {
          if (options?.onError) {
            options.onError(error)
          }
          resolve(false)
        }
      })
    })
  }

  /**
   * Prepares settings for save operation and validates email subject
   */
  prepareSaveSettings(focusEmailInput?: () => void): {
    isValid: boolean
    settings?: any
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
   * Handles the main save operation with toast notifications
   */
  handleSave(options: HandleSaveOptions): void {
    this.showEmailValidationErrors()
    const prepareResult = this.prepareSaveSettings(options.focusEmailInput)

    if (!prepareResult.isValid) {
      return
    }

    const t = this.rootStore.i18nHelpers.t

    options.updateSettings(prepareResult.settings, {
      onSuccess: () => {
        this._saveCurrentState()
        options.toast({
          title: t('routes.config.magiclink.saveSuccess.title'),
          description: t('routes.config.magiclink.saveSuccess.description'),
          variant: 'success'
        })
      },
      onError: (error: Error) => {
        console.error('Failed to save settings:', error)
        options.toast({
          title: t('routes.config.magiclink.saveError.title'),
          description: t('routes.config.magiclink.saveError.description'),
          variant: 'destructive'
        })
      }
    })
  }

  /**
   * Validates store state for onboarding step with focus callback
   */
  async validateOnboardingStep(
    focusEmailInput?: () => void
  ): Promise<OnboardingStepValidationResult> {
    const t = this.rootStore.i18nHelpers.t
    this.showEmailValidationErrors()

    return this.validateForOnboarding({
      focusEmailInput,
      emailSubjectRequiredMessage: t(
        'routes.onboarding.steps.magiclink.validation.emailSubjectRequired'
      )
    })
  }

  /**
   * Saves settings for onboarding step with toast notifications
   */
  async saveOnboardingStep(
    updateSettings: UpdateSettingsFunction,
    toast: ToastFunction
  ): Promise<boolean> {
    try {
      const t = this.rootStore.i18nHelpers.t

      return await this.saveSettings(
        { updateSettings },
        {
          onSuccess: () => {
            toast({
              title: t('routes.config.magiclink.saveSuccess.title'),
              description: t('routes.config.magiclink.saveSuccess.description'),
              variant: 'success'
            })
          },
          onError: (error: Error) => {
            console.error('Failed to save settings:', error)
            toast({
              title: t('routes.config.magiclink.saveError.title'),
              description: t('routes.config.magiclink.saveError.description'),
              variant: 'destructive'
            })
          }
        }
      )
    } catch (error) {
      console.error('Failed to save magic link settings:', error)
      return false
    }
  }

  /**
   * Checks if there are unsaved changes for onboarding step
   */
  hasUnsavedChangesForStep(): boolean {
    return this.unsavedChanges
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
   * Gets the current slider tick value
   */
  @computed
  get sliderTickValue(): number {
    return this.$sliderTickValue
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
   * Sets the expiry time and updates slider accordingly
   */
  @action
  setExpiryTime(time: number): void {
    this._setExpiryTime(time)
    const sliderIndex = timeIntervalsInSeconds.findIndex(
      interval => interval === time
    )
    if (sliderIndex !== -1) {
      this._setSliderTickValue(sliderIndex + 1) // +1 because slider starts at 1
    }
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
   * Sets the slider tick value and updates expiry time accordingly
   */
  @action
  setSliderTickValue(value: number): void {
    this._setSliderTickValue(value)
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
      defaultRoleId: this.$defaultRoleId,
      sliderTickValue: this.$sliderTickValue
    }
  }

  /**
   * Saves the current state to the changes tracker
   */
  @action
  private _saveCurrentState(): void {
    this._changesTracker.saveCurrentState(this._getCurrentState())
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
    // Validate roleId before assignment
    if (typeof roleId === 'string' && getRolesWithDisplayNames) {
      const validRoles = getRolesWithDisplayNames(() => '').map(r => r.id)
      if (validRoles.includes(roleId as any)) {
        this.$defaultRoleId = roleId as UserDomain.UserRoleEnum
      } else {
        console.warn('Attempted to set invalid roleId:', roleId)
      }
    } else {
      this.$defaultRoleId = getDefaultUserRole()
    }
  }

  /**
   * Sets the slider tick value internally
   */
  @action
  private _setSliderTickValue(value: number): void {
    this.$sliderTickValue = value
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

    // Update slider tick value based on expiry time
    const sliderIndex = timeIntervalsInSeconds.findIndex(
      interval => interval === settings.linkExpiryTime
    )
    if (sliderIndex !== -1) {
      this._setSliderTickValue(sliderIndex + 1) // +1 because slider starts at 1
    }

    this._saveCurrentState()
  }

  /**
   * Static Methods
   */
}
