import axios from 'axios'
import { action, computed, makeObservable, observable } from 'mobx'
import { nanoid } from 'nanoid'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  type FieldToFocus,
  focusOnField
} from '@/src/utils/focusFieldValidation'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'
import { ROUTES } from '../routes/config/routeConstants'

export interface Profile {
  id: string
  roleId: string
  groupName: string
  isRoleInvalid?: boolean
  roleErrorMessage?: string
  isGroupNameInvalid?: boolean
  groupNameErrorMessage?: string
}
export type ProfileState = Pick<Profile, 'roleId' | 'groupName'>
export type MicrosoftAuthState = {
  active: boolean
  protocol: string
  signupEnabled: boolean
  autoLogin: boolean
  activateNewAccount: boolean
  profiles: ProfileState[]
  defaultRole: string
}

export interface ToastOptions {
  title: string
  description?: string
  variant: 'success' | 'destructive'
}

export type ToastFunction = (options: ToastOptions) => void

export type UpdateSettingsFunction = (
  settings: LoginDomain.MicrosoftAuthSettingsGetRequest,
  callbacks: { onSuccess: () => void; onError: (error: Error) => void }
) => void

export type ValidateAccessFunction = (
  data: { tenant_id: string },
  callbacks: {
    onSuccess: () => void
    onError: (error: unknown) => void
  }
) => void

export type NavigateFunction = (options: {
  to: string
  replace?: boolean
}) => void

export interface HandleSaveOptions {
  updateSettings: UpdateSettingsFunction
  toast: ToastFunction
}

export interface HandleGrantAccessOptions {
  grantAccessUrl?: string
  navigate: NavigateFunction
}

export interface HandleAccessValidationOptions {
  validateAccess: ValidateAccessFunction
  toast: ToastFunction
  navigate: NavigateFunction
  grantAccessTenantId: string | null
}

/**
 * Manages Microsoft authentication settings and configurations
 */
export class MicrosoftAuthStore extends BaseStore {
  @observable private $active = false
  @observable private $protocol = ''
  @observable private $signupEnabled = false
  @observable private $autoLogin = false
  @observable private $activateNewAccount = false
  @observable private $profiles: Profile[] = []
  @observable private $grantAccessModalOpen = false
  @observable private $userRequestedAccess = false
  @observable private $accessValidated = false
  @observable private $validationSuccess = false
  @observable private $validationErrorMessage = ''
  @observable private $validationFailureModalOpen = false
  @observable private $deleteConfirmationOpen = false
  @observable private $profileToDeleteIndex: number | null = null
  @observable private $grantAccessTenantId: string | null = null
  @observable private $defaultRole = USER_ROLES.NO_ACCESS

  private _lastLoadedSettings: LoginDomain.MicrosoftAuthSettingsGetResponse | null =
    null
  private _changesTracker = new UnsavedChangesTrackerStore<MicrosoftAuthState>()

  /**
   * Constructs a new MicrosoftAuthStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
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
   * Adds a new profile with optional initial values
   */
  addProfile(roleId = '', groupName = ''): void {
    const newProfile = this._createNewProfile()
    newProfile.roleId = roleId
    newProfile.groupName = groupName
    this._addProfile(newProfile)
  }

  /**
   * Updates a profile at the specified index
   */
  updateProfile(index: number, updates: Partial<Profile>): void {
    this._updateProfile(index, updates)
  }

  /**
   * Removes a profile at the specified index
   */
  removeProfile(index: number): void {
    this._removeProfile(index)
  }

  /**
   * Sets all profiles at once
   */
  setProfiles(profiles: Omit<Profile, 'id'>[]): void {
    const profilesWithIds = profiles.map(profile => ({
      ...profile,
      id: nanoid()
    }))
    this._setProfiles(profilesWithIds)
  }

  /**
   * Validates all profiles for completeness
   */
  validateProfiles(): void {
    this._validateProfiles()
  }

  /**
   * Clears all validation flags for a specific profile
   */
  clearProfileValidation(index: number): void {
    this._clearProfileValidation(index)
  }

  /**
   * Clears group name validation for a specific profile
   */
  clearGroupNameValidation(index: number): void {
    this._clearGroupNameValidation(index)
  }

  /**
   * Discards unsaved changes and reverts to last loaded settings
   */
  discardUnsavedChanges(): void {
    if (!this._lastLoadedSettings) return
    this._revertToSettings(this._lastLoadedSettings)
  }

  /**
   * Loads settings from server response
   */
  loadFromServerSettings(
    settings: LoginDomain.MicrosoftAuthSettingsGetResponse
  ): void {
    this._setActive(Boolean(settings.active))
    this._setProtocol(settings.protocol)
    this._setSignupEnabled(Boolean(settings.signupEnabled))
    this._setAutoLogin(Boolean(settings.autoLogin))
    this._setActivateNewAccount(Boolean(settings.activateNewAccount))
    this._setDefaultRole(settings.defaultRoleId)

    if (settings.profiles.length) {
      this.setProfiles(settings.profiles)
    } else if (!this.profiles.length) {
      this.addProfile()
    }

    this.setLastLoadedSettings(settings)
    this.saveCurrentState()
  }

  /**
   * Handles the main save operation with validation and toast notifications
   */
  handleSave(options: HandleSaveOptions): void {
    // Validate profiles before saving
    this.validateProfiles()

    // Check if there are any invalid profiles
    const hasInvalidProfiles = this.profiles.some(
      profile => profile.isRoleInvalid || profile.isGroupNameInvalid
    )

    if (hasInvalidProfiles) {
      // Focus on the first invalid field after a short delay to ensure DOM is updated
      setTimeout(() => {
        this.focusFirstInvalidField()
      }, 100)
      return
    }

    const settings = {
      signupEnabled: this.signupEnabled,
      autoLogin: this.autoLogin,
      activateNewAccount: this.activateNewAccount,
      defaultRoleId: this.defaultRole as UserDomain.UserRoleEnum,
      profiles: this.profiles
        .filter(profile => profile.groupName && profile.roleId)
        .map(({ groupName, roleId }) => ({
          groupName,
          roleId: roleId as UserDomain.UserRoleEnum
        }))
    } satisfies LoginDomain.MicrosoftAuthSettingsGetRequest

    options.updateSettings(settings, {
      onSuccess: () => {
        this.saveCurrentState()
        options.toast({
          title: this.t('routes.config.status.saveSuccess'),
          variant: 'success'
        })
      },
      onError: error => {
        console.error('Failed to save settings:', error)
        options.toast({
          title: this.t('routes.config.microsoft.saveError.title'),
          description: this.t('routes.config.microsoft.saveError.description'),
          variant: 'destructive'
        })
      }
    })
  }

  /**
   * Handles grant access functionality
   */
  handleGrantAccess(options: HandleGrantAccessOptions): void {
    if (!options.grantAccessUrl) {
      console.error('Grant access URL is undefined')
      return
    }

    window.open(options.grantAccessUrl, '_blank', 'width=600,height=780')
    this._setUserRequestedAccess(true)

    // Extract tenant ID from URL path
    const tenantId = new URL(options.grantAccessUrl).pathname.split('/')[1]
    this._setGrantAccessTenantId(tenantId)
  }

  /**
   * Handles access validation
   */
  handleAccessValidation(options: HandleAccessValidationOptions): void {
    if (!options.grantAccessTenantId) {
      console.error('Tenant ID is missing')
      return
    }

    const promptError = (error: unknown) => {
      console.error('Access validation failed:', error)
      this._setValidationErrorMessage(
        axios.isAxiosError(error) && error.response?.data?.error
          ? error.response.data.error
          : error instanceof Error
            ? error.message
            : String(error)
      )
      this._setValidationSuccess(false)
      this.handleCloseGrantAccessModal(options.navigate)
      this._setValidationFailureModalOpen(true)
    }

    options.validateAccess(
      { tenant_id: options.grantAccessTenantId },
      {
        onSuccess: () => {
          this._setValidationSuccess(true)
          this.setAccessValidated(false) // Reset checkbox after success
          this.handleCloseGrantAccessModal(options.navigate)
          options.toast({
            title: this.t(
              'routes.config.microsoft.configureLogin.grantAccess.validationSuccess.title'
            ),
            description: this.t(
              'routes.config.microsoft.configureLogin.grantAccess.validationSuccess.description'
            ),
            variant: 'success'
          })
        },
        onError: (error: unknown) => {
          promptError(error)
        }
      }
    )
  }

  /**
   * Opens the grant access modal and navigates to the appropriate route
   */
  handleOpenGrantAccessModal(navigate: NavigateFunction): void {
    this._setGrantAccessModalOpen(true)
    navigate({
      to: ROUTES.MICROSOFT_GRANT_ACCESS_AND_VALIDATE,
      replace: false
    })
  }

  /**
   * Closes the grant access modal and navigates back
   */
  handleCloseGrantAccessModal(navigate: NavigateFunction): void {
    // Always reset the access validated checkbox when closing the modal,
    // regardless of validation success, to ensure a fresh state for the next attempt.
    this.setAccessValidated(false)
    if (!this.validationSuccess) {
      this._setUserRequestedAccess(false)
    }
    navigate({ to: ROUTES.MICROSOFT, replace: false })
  }

  /**
   * Handles profile deletion with confirmation if needed
   */
  handleDeleteProfile(index: number): void {
    const profile = this.profiles[index]
    if (!profile.groupName && !profile.roleId) {
      this.removeProfile(index)
    } else {
      this._setProfileToDeleteIndex(index)
      this._setDeleteConfirmationOpen(true)
    }
  }

  /**
   * Confirms profile deletion
   */
  confirmDeleteProfile(): void {
    if (this.profileToDeleteIndex !== null) {
      this.removeProfile(this.profileToDeleteIndex)
    }
    this._setDeleteConfirmationOpen(false)
    this._setProfileToDeleteIndex(null)
  }

  /**
   * Cancels profile deletion
   */
  cancelDeleteProfile(): void {
    this._setDeleteConfirmationOpen(false)
    this._setProfileToDeleteIndex(null)
  }

  /**
   * Determines if navigation should be blocked due to unsaved changes
   */
  shouldBlockNavigation(): boolean {
    // Don't block if there are no unsaved changes
    if (!this.unsavedChanges) return false

    // Don't block if the grant access modal is open (navigating to grant access route)
    if (this.grantAccessModalOpen) return false

    return true
  }

  /**
   * Handles validation failure modal retry
   */
  handleValidationFailureRetry(navigate: NavigateFunction): void {
    this._setValidationFailureModalOpen(false)
    this._setAccessValidated(false)
    this._setValidationSuccess(false)
    this._setValidationErrorMessage('')

    setTimeout(() => {
      navigate({
        to: ROUTES.MICROSOFT_GRANT_ACCESS_AND_VALIDATE,
        replace: false
      })
    }, 100)
  }

  /**
   * Handles validation failure modal cancel
   */
  handleValidationFailureCancel(navigate: NavigateFunction): void {
    this._setValidationFailureModalOpen(false)
    navigate({ to: ROUTES.MICROSOFT, replace: false })
  }

  /**
   * Sets grant access tenant ID
   */
  setGrantAccessTenantId(tenantId: string | null): void {
    this._setGrantAccessTenantId(tenantId)
  }

  /**
   * Sets the last loaded settings for state management
   */
  setLastLoadedSettings(
    settings: LoginDomain.MicrosoftAuthSettingsGetResponse
  ): void {
    this._lastLoadedSettings = settings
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
   * Gets the current protocol
   */
  @computed
  get protocol(): string {
    return this.$protocol
  }

  /**
   * Gets the current signup enabled state
   */
  @computed
  get signupEnabled(): boolean {
    return this.$signupEnabled
  }

  /**
   * Gets the current auto login state
   */
  @computed
  get autoLogin(): boolean {
    return this.$autoLogin
  }

  /**
   * Gets the current activate new account state
   */
  @computed
  get activateNewAccount(): boolean {
    return this.$activateNewAccount
  }

  /**
   * Gets the current profiles array
   */
  @computed
  get profiles(): Profile[] {
    return this.$profiles
  }

  /**
   * Gets the grant access modal open state
   */
  @computed
  get grantAccessModalOpen(): boolean {
    return this.$grantAccessModalOpen
  }

  /**
   * Gets the user requested access state
   */
  @computed
  get userRequestedAccess(): boolean {
    return this.$userRequestedAccess
  }

  /**
   * Gets the access validated state
   */
  @computed
  get accessValidated(): boolean {
    return this.$accessValidated
  }

  /**
   * Gets the validation success state
   */
  @computed
  get validationSuccess(): boolean {
    return this.$validationSuccess
  }

  /**
   * Gets the validation error message
   */
  @computed
  get validationErrorMessage(): string {
    return this.$validationErrorMessage
  }

  /**
   * Gets the validation failure modal open state
   */
  @computed
  get validationFailureModalOpen(): boolean {
    return this.$validationFailureModalOpen
  }

  /**
   * Gets the delete confirmation modal open state
   */
  @computed
  get deleteConfirmationOpen(): boolean {
    return this.$deleteConfirmationOpen
  }

  /**
   * Gets the profile to delete index
   */
  @computed
  get profileToDeleteIndex(): number | null {
    return this.$profileToDeleteIndex
  }

  /**
   * Gets the grant access tenant ID
   */
  @computed
  get grantAccessTenantId(): string | null {
    return this.$grantAccessTenantId
  }

  /**
   * Gets the current default role
   */
  @computed
  get defaultRole(): string {
    return this.$defaultRole
  }

  /**
   * Gets the last loaded settings
   */
  get lastLoadedSettings(): LoginDomain.MicrosoftAuthSettingsGetResponse | null {
    return this._lastLoadedSettings
  }

  /**
   * Checks if there are unsaved changes
   */
  @computed
  get unsavedChanges(): boolean {
    return this._changesTracker.hasUnsavedChanges(this._getCurrentState())
  }

  /**
   * Gets the first invalid field for focus management
   */
  @computed
  get firstInvalidField(): FieldToFocus | null {
    for (let i = 0; i < this.profiles.length; i++) {
      const profile = this.profiles[i]

      if (profile.isGroupNameInvalid) {
        return { type: 'profile', index: i, field: 'groupName' }
      }

      if (profile.isRoleInvalid) {
        return { type: 'profile', index: i, field: 'roleId' }
      }
    }

    return null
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
   * Actions
   */

  /**
   * Sets the active state
   */
  @action
  setActive(active: boolean): void {
    this._setActive(active)
  }

  /**
   * Sets the protocol
   */
  @action
  setProtocol(protocol: string): void {
    this._setProtocol(protocol)
  }

  /**
   * Sets the signup enabled state
   */
  @action
  setSignupEnabled(enabled: boolean): void {
    this._setSignupEnabled(enabled)
  }

  /**
   * Sets the auto login state
   */
  @action
  setAutoLogin(autoLogin: boolean): void {
    this._setAutoLogin(autoLogin)
  }

  /**
   * Sets the activate new account state
   */
  @action
  setActivateNewAccount(activate: boolean): void {
    this._setActivateNewAccount(activate)
  }

  /**
   * Sets the default role
   */
  @action
  setDefaultRole(roleId: keyof typeof USER_ROLES | string): void {
    this._setDefaultRole(roleId)
  }

  /**
   * Sets the grant access modal open state
   */
  @action
  setGrantAccessModalOpen(open: boolean): void {
    this._setGrantAccessModalOpen(open)
  }

  /**
   * Sets the user requested access state
   */
  @action
  setUserRequestedAccess(requested: boolean): void {
    this._setUserRequestedAccess(requested)
  }

  /**
   * Sets the access validated state
   */
  @action
  setAccessValidated(validated: boolean): void {
    this._setAccessValidated(validated)
  }

  /**
   * Sets the validation success state
   */
  @action
  setValidationSuccess(success: boolean): void {
    this._setValidationSuccess(success)
  }

  /**
   * Sets the validation error message
   */
  @action
  setValidationErrorMessage(message: string): void {
    this._setValidationErrorMessage(message)
  }

  /**
   * Sets the validation failure modal open state
   */
  @action
  setValidationFailureModalOpen(open: boolean): void {
    this._setValidationFailureModalOpen(open)
  }

  /**
   * Sets unsaved changes state (legacy compatibility method)
   */
  @action
  setUnsavedChanges(value: boolean): void {
    if (!value) {
      this._saveCurrentState()
    }
  }

  /**
   * Sets the delete confirmation modal open state
   */
  @action
  setDeleteConfirmationOpen(open: boolean): void {
    this._setDeleteConfirmationOpen(open)
  }

  /**
   * Sets the profile to delete index
   */
  @action
  setProfileToDeleteIndex(index: number | null): void {
    this._setProfileToDeleteIndex(index)
  }

  /**
   * Private Methods
   */

  /**
   * Gets the current state for change tracking
   */
  private _getCurrentState(): MicrosoftAuthState {
    return {
      active: this.$active,
      protocol: this.$protocol,
      signupEnabled: this.$signupEnabled,
      autoLogin: this.$autoLogin,
      activateNewAccount: this.$activateNewAccount,
      profiles: this.$profiles.map(profile => ({
        roleId: profile.roleId,
        groupName: profile.groupName
      })),
      defaultRole: this.$defaultRole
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
   * Creates a new profile with unique ID
   */
  private _createNewProfile(): Profile {
    return { id: nanoid(), roleId: '', groupName: '' }
  }

  /**
   * Sets the active state internally
   */
  @action
  private _setActive(active: boolean): void {
    this.$active = active
  }

  /**
   * Sets the protocol internally
   */
  @action
  private _setProtocol(protocol: string): void {
    this.$protocol = protocol
  }

  /**
   * Sets the signup enabled state internally
   */
  @action
  private _setSignupEnabled(enabled: boolean): void {
    this.$signupEnabled = enabled
  }

  /**
   * Sets the auto login state internally
   */
  @action
  private _setAutoLogin(autoLogin: boolean): void {
    this.$autoLogin = autoLogin
  }

  /**
   * Sets the activate new account state internally
   */
  @action
  private _setActivateNewAccount(activate: boolean): void {
    this.$activateNewAccount = activate
  }

  /**
   * Sets the default role internally
   */
  @action
  private _setDefaultRole(roleId: keyof typeof USER_ROLES | string): void {
    // Accepts either a valid USER_ROLES key or a string (for legacy/server data)
    // biome-ignore lint/suspicious/noExplicitAny: Need to check if string roleId is in the enum values array
    if (Object.values(USER_ROLES).includes(roleId as any)) {
      this.$defaultRole = roleId as (typeof USER_ROLES)[keyof typeof USER_ROLES]
    } else {
      this.$defaultRole = USER_ROLES.NO_ACCESS
    }
  }

  /**
   * Adds a profile to the profiles array
   */
  @action
  private _addProfile(profile: Profile): void {
    this.$profiles = [...this.$profiles, profile]
  }

  /**
   * Updates a profile at the specified index
   */
  @action
  private _updateProfile(index: number, updates: Partial<Profile>): void {
    const profile = this.$profiles[index]
    if (!profile) return

    // Ensure roleId is a string if it's being updated
    if ('roleId' in updates) {
      updates.roleId = String(updates.roleId)
    }

    this.$profiles[index] = { ...profile, ...updates }
  }

  /**
   * Removes a profile at the specified index
   */
  @action
  private _removeProfile(index: number): void {
    if (index < 0 || index >= this.$profiles.length) return

    const newProfiles = this.$profiles.filter((_, i) => i !== index)

    // Ensure at least one profile exists
    if (newProfiles.length === 0) {
      newProfiles.push(this._createNewProfile())
    }

    this.$profiles = newProfiles
  }

  /**
   * Sets all profiles at once
   */
  @action
  private _setProfiles(profiles: Profile[]): void {
    this.$profiles = profiles
  }

  /**
   * Sets the grant access modal open state internally
   */
  @action
  private _setGrantAccessModalOpen(open: boolean): void {
    this.$grantAccessModalOpen = open
  }

  /**
   * Sets the user requested access state internally
   */
  @action
  private _setUserRequestedAccess(requested: boolean): void {
    this.$userRequestedAccess = requested
  }

  /**
   * Sets the access validated state internally
   */
  @action
  private _setAccessValidated(validated: boolean): void {
    this.$accessValidated = validated
  }

  /**
   * Sets the validation success state internally
   */
  @action
  private _setValidationSuccess(success: boolean): void {
    this.$validationSuccess = success
  }

  /**
   * Sets the validation error message internally
   */
  @action
  private _setValidationErrorMessage(message: string): void {
    this.$validationErrorMessage = message
  }

  /**
   * Sets the validation failure modal open state internally
   */
  @action
  private _setValidationFailureModalOpen(open: boolean): void {
    this.$validationFailureModalOpen = open
  }

  /**
   * Sets the delete confirmation modal open state internally
   */
  @action
  private _setDeleteConfirmationOpen(open: boolean): void {
    this.$deleteConfirmationOpen = open
  }

  /**
   * Sets the profile to delete index internally
   */
  @action
  private _setProfileToDeleteIndex(index: number | null): void {
    this.$profileToDeleteIndex = index
  }

  /**
   * Sets the grant access tenant ID internally
   */
  @action
  private _setGrantAccessTenantId(tenantId: string | null): void {
    this.$grantAccessTenantId = tenantId
  }

  /**
   * Validates all profiles for required fields
   */
  @action
  private _validateProfiles(): void {
    const groupNames = new Set<string>()
    this.$profiles.forEach(profile => {
      const hasRoleId = !!profile.roleId.trim()
      const hasGroupName = !!profile.groupName.trim()

      // If profile has a group name but no role, mark role as invalid
      profile.isRoleInvalid = hasGroupName && !hasRoleId
      profile.roleErrorMessage = profile.isRoleInvalid
        ? this.t('routes.config.microsoft.roles.validation.roleRequired')
        : undefined

      // If profile has a role but no group name (or blank group name), mark group name as invalid
      profile.isGroupNameInvalid = hasRoleId && !hasGroupName
      profile.groupNameErrorMessage = profile.isGroupNameInvalid
        ? this.t('routes.config.microsoft.roles.validation.groupNameRequired')
        : undefined
      if (hasGroupName) {
        // Check for duplicate group names (case-insensitive)
        const normalizedGroupName = profile.groupName.trim().toLowerCase()
        const isDuplicate = groupNames.has(normalizedGroupName)
        if (!isDuplicate) groupNames.add(normalizedGroupName)
        if (!profile.isGroupNameInvalid && isDuplicate) {
          profile.isGroupNameInvalid = true
          profile.groupNameErrorMessage = this.t(
            'routes.config.microsoft.roles.validation.duplicateGroup'
          )
        }
      }
    })
  }

  /**
   * Clears all validation flags for a specific profile
   */
  @action
  private _clearProfileValidation(index: number): void {
    const profile = this.$profiles[index]
    if (!profile) return

    profile.isRoleInvalid = false
    profile.isGroupNameInvalid = false
  }

  /**
   * Clears group name validation for a specific profile
   */
  @action
  private _clearGroupNameValidation(index: number): void {
    const profile = this.$profiles[index]
    if (!profile) return

    profile.isGroupNameInvalid = false
  }

  /**
   * Reverts the store state to the provided settings
   */
  @action
  private _revertToSettings(
    settings: LoginDomain.MicrosoftAuthSettingsGetResponse
  ): void {
    this._setActive(Boolean(settings.active))
    this._setProtocol(settings.protocol)
    this._setSignupEnabled(settings.signupEnabled)
    this._setAutoLogin(settings.autoLogin)
    this._setActivateNewAccount(settings.activateNewAccount)
    this._setDefaultRole(settings.defaultRoleId)
    this.setProfiles(settings.profiles)
    this._saveCurrentState()
  }
}
