import { action, computed, makeObservable, observable } from 'mobx'
import { nanoid } from 'nanoid'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { isValidUserRole, USER_ROLES } from '@/src/constants/UserRoles'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  type FieldToFocus,
  focusOnField
} from '@/src/utils/focusFieldValidation'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'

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

export interface HandleSaveOptions {
  toast: ToastFunction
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
  @observable private $deleteConfirmationOpen = false
  @observable private $profileToDeleteIndex: number | null = null
  @observable private $defaultRole = USER_ROLES.NO_ACCESS
  @observable private $isInitialized = false

  public readonly loader = new LoaderStore(this.rootStore)
  public readonly saveLoader = new LoaderStore(this.rootStore)

  private _lastLoadedSettings: LoginDomain.MicrosoftAuthSettingsGetResponse | null =
    null
  private _changesTracker = new UnsavedChangesTrackerStore<MicrosoftAuthState>()
  private _initPromise: Promise<void> | null = null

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
    settings: LoginDomain.MicrosoftAuthSettingsGetResponse | null
  ): void {
    // A freshly-provisioned org has no Microsoft auth settings yet, so the
    // server responds with null. Keep the store's editable defaults in that
    // case instead of dereferencing a null response, which previously threw
    // and crashed the settings page to the error boundary.
    if (settings) {
      this._setActive(Boolean(settings.active))
      this._setProtocol(settings.protocol)
      this._setSignupEnabled(Boolean(settings.signupEnabled))
      this._setAutoLogin(Boolean(settings.autoLogin))
      this._setActivateNewAccount(Boolean(settings.activateNewAccount))
      this._setDefaultRole(settings.defaultRoleId)

      if (settings.profiles.length) {
        this.setProfiles(settings.profiles)
      }
    }

    if (!this.profiles.length) {
      this.addProfile()
    }

    this.setLastLoadedSettings(settings)
    this.saveCurrentState()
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
          await this.environment.restService.getMicrosoftAuthSettings()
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
   * Handles the main save operation with validation and toast notifications
   */
  async handleSave(options: HandleSaveOptions): Promise<void> {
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
      defaultRoleId: this.defaultRole,
      profiles: this.profiles
        .filter(
          (profile): profile is Profile & { roleId: UserDomain.UserRoleEnum } =>
            Boolean(profile.groupName) && isValidUserRole(profile.roleId)
        )
        .map(({ groupName, roleId }) => ({
          groupName,
          roleId
        }))
    } satisfies LoginDomain.MicrosoftAuthSettingsGetRequest

    this.saveLoader.setIsLoading(true)
    try {
      await this.environment.restService.putMicrosoftAuthSettings(settings)
      this.saveCurrentState()
      this.saveLoader.setIsLoading(false)
      options.toast({
        title: this.t('routes.config.status.saveSuccess'),
        variant: 'success'
      })
    } catch (error) {
      console.error('Failed to save settings:', error)
      this.saveLoader.setError(error)
      options.toast({
        title: this.t('routes.config.microsoft.saveError.title'),
        description: this.t('routes.config.microsoft.saveError.description'),
        variant: 'destructive'
      })
    }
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
    return this.unsavedChanges
  }

  /**
   * Sets the last loaded settings for state management
   */
  setLastLoadedSettings(
    settings: LoginDomain.MicrosoftAuthSettingsGetResponse | null
  ): void {
    this._lastLoadedSettings = settings
    this._markInitialized()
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

  /**
   * Checks if the store has been initialized with settings
   */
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
   * Gets the current default role
   */
  @computed
  get defaultRole(): UserDomain.UserRoleEnum {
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

  @action
  private _markInitialized(): void {
    this.$isInitialized = true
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
    if (isValidUserRole(roleId)) {
      this.$defaultRole = roleId
      return
    }

    this.$defaultRole = USER_ROLES.NO_ACCESS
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
