import { action, computed, makeObservable, observable } from 'mobx'
import { nanoid } from 'nanoid'
import type { Schemas } from '@/library-common-resources/schemas'
import type { SamlConfigurationResponse } from '@/src/libs/RestService/SamlRestService'
import { BaseStore } from '@/src/stores/BaseStore'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { FormStore } from '@/src/stores/FormStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  type IdentityProviderFormField,
  IdentityProviderFormSchema,
  type IdentityProviderFormState,
  type SpConfigFormField,
  SpConfigFormSchema,
  type SpConfigFormState
} from '@/src/stores/SamlConfigurationStore.schema'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'

/** UI-level profile with frontend-only fields like validation state. */
export interface Profile {
  id: string
  roleId: string
  groupName: string
  isRoleInvalid?: boolean
  roleErrorMessage?: string
  isGroupNameInvalid?: boolean
  groupNameErrorMessage?: string
}

/** Snapshot of SP-level settings used for unsaved-changes tracking. */
export interface SamlSpState extends Record<string, unknown> {
  active: boolean
  signupEnabled: boolean
  activateNewAccount: boolean
  autoLogin: boolean
  signOutgoingRequests: boolean
  spEntityId: string
  profiles: Array<{ roleId: string; groupName: string }>
  defaultRole: string
}

/**
 * Manages SAML SP configuration and default role mapping settings.
 *
 * Holds the full SAML configuration fetched from /saml/configuration,
 * tracks unsaved changes against the last-saved state, and exposes
 * methods to persist SP-level settings.
 */
export class SamlConfigurationStore extends BaseStore {
  /*
   * Read-only SP metadata and UI state — populated from API on load.
   * Editable form fields (active, signupEnabled, activateNewAccount,
   * autoLogin, signOutgoingRequests, spEntityId, defaultRole) are
   * delegated to spConfigFormStore.
   */
  @observable private $serverUrl = ''
  @observable private $acsUrl = ''
  @observable private $metadataUrl = ''
  @observable private $spPublicCertificate: string | null = null
  @observable private $profiles: Profile[] = []
  @observable private $isLoading = false
  @observable private $isLoaded = false
  @observable private $isSaving = false
  @observable private $errorMessage: string | null = null

  private _changesTracker = new UnsavedChangesTrackerStore<SamlSpState>()
  private _lastSavedState: SamlSpState | null = null

  /** Drawer store for the identity provider create/edit drawer. */
  public readonly idpDrawerStore: DrawerStore<{ providerId?: string }>

  /** Form store for the identity provider drawer form fields. */
  public readonly idpFormStore: FormStore<
    typeof IdentityProviderFormSchema.shape,
    IdentityProviderFormState,
    IdentityProviderFormField
  >

  /** Form store for SP-level configuration toggles and fields. */
  public readonly spConfigFormStore: FormStore<
    typeof SpConfigFormSchema.shape,
    SpConfigFormState,
    SpConfigFormField
  >

  /**
   * Constructs a new SamlConfigurationStore instance.
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)

    this.idpDrawerStore = new DrawerStore<{ providerId?: string }>(rootStore, {
      type: 'pane',
      defaultWidth: 'md'
    })
    this.idpDrawerStore.setOnRequestClose(() => {
      this.stores.samlIdentityProviderStore.resetTransientState()
      this.closeProviderDrawer()
    })

    this.idpFormStore = new FormStore<
      typeof IdentityProviderFormSchema.shape,
      IdentityProviderFormState,
      IdentityProviderFormField
    >(rootStore, {
      schema: IdentityProviderFormSchema,
      fieldLabels: {
        name: 'routes.config.saml.providerName',
        entityId: 'routes.config.saml.entityId',
        ssoUrl: 'routes.config.saml.ssoUrl',
        sloUrl: 'routes.config.saml.sloUrl',
        certificate: 'routes.config.saml.certificate',
        caCertificate: 'routes.config.saml.caCertificate',
        enabled: 'routes.config.saml.enabled',
        metadataUrl: 'routes.config.saml.importMetadataUrl'
      },
      focusOnValidationFailure: true
    })

    this.spConfigFormStore = new FormStore<
      typeof SpConfigFormSchema.shape,
      SpConfigFormState,
      SpConfigFormField
    >(rootStore, {
      schema: SpConfigFormSchema
    })

    this._saveCurrentState()
  }

  /**
   * Public Methods
   */

  /**
   * Fetches the full SAML configuration from the API and populates
   * all observable fields. Sets isLoading / isLoaded flags accordingly.
   */
  loadConfiguration(): Promise<void> {
    this._setLoading(true)
    this._setError(null)

    return this.environment.samlRestService
      .getSamlConfiguration()
      .then(data => {
        this._applyConfiguration(data)
        this._setLoading(false)
        this._setLoaded(true)
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.loadError'))
        this._setLoading(false)
        this.logger.error('Failed to load SAML configuration', { error })
      })
  }

  /**
   * Persists the current SP-level settings (sign outgoing requests,
   * entity ID) to the API and updates the saved baseline on success.
   */
  saveSpConfiguration(): Promise<void> {
    if (this.$isSaving) return Promise.resolve()

    this._setError(null)
    this._setSaving(true)

    const form = this.spConfigFormStore.getParsedValues()
    const profiles = this.$profiles
      .filter(profile => profile.roleId && profile.groupName)
      .map(profile => ({
        role_id: profile.roleId,
        group_name: profile.groupName
      }))

    return this.environment.samlRestService
      .updateSpConfiguration({
        active: form.active,
        signup_enabled: form.signupEnabled,
        activate_new_account: form.activateNewAccount,
        auto_login: form.autoLogin,
        profiles,
        default_role_id: form.defaultRole,
        sign_outgoing_requests: form.signOutgoingRequests,
        sp_entity_id: form.spEntityId
      })
      .then(() => this._saveCurrentState())
      .catch(error => {
        this._setError(this.t('routes.config.saml.saveError'))
        this.logger.error('Failed to save SAML SP configuration', { error })
      })
      .finally(() => this._setSaving(false))
  }

  /**
   * Captures the current observable state as the baseline for
   * unsaved-changes detection.
   */
  saveCurrentState(): void {
    this._saveCurrentState()
  }

  /**
   * Appends a new empty role-mapping profile to the list.
   * Optionally accepts initial role and group values.
   */
  addProfile(roleId = '', groupName = ''): void {
    const profile = this._createNewProfile()
    profile.roleId = roleId
    profile.groupName = groupName
    this._addProfile(profile)
  }

  /**
   * Updates a single role-mapping profile at the given index.
   */
  updateProfile(index: number, updates: Partial<Profile>): void {
    this._updateProfile(index, updates)
  }

  /**
   * Removes the role-mapping profile at the given index.
   * Ensures at least one empty profile remains.
   */
  removeProfile(index: number): void {
    this._removeProfile(index)
  }

  /**
   * Replaces all profiles with the given server-provided list,
   * assigning frontend-only IDs to each entry.
   */
  setProfiles(serverProfiles: Schemas.Profile[]): void {
    const profiles = serverProfiles.map(serverProfile => ({
      id: nanoid(),
      roleId: serverProfile.role_id,
      groupName: serverProfile.group_name
    }))

    this._setProfiles(profiles)
  }

  /**
   * Opens the IdP drawer for a new provider and clears stale drawer state.
   */
  openCreateProviderDrawer(): void {
    this.resetIdpForm()
    this.idpDrawerStore.setData({}).open()
  }

  /**
   * Opens the IdP drawer for editing an existing provider.
   */
  openEditProviderDrawer(provider: Schemas.SamlIdentityProvider): void {
    this._resetIdpForm({
      name: provider.name,
      entityId: provider.entity_id,
      ssoUrl: provider.sso_url,
      sloUrl: provider.slo_url ?? '',
      certificate: provider.certificate,
      caCertificate: provider.ca_certificate ?? '',
      enabled: provider.enabled,
      metadataUrl: ''
    })
    this.idpDrawerStore.setData({ providerId: provider.id }).open()
  }

  /**
   * Closes the visible IdP drawer and clears its form.
   */
  closeProviderDrawer(): void {
    this.idpDrawerStore.close()
    this.resetIdpForm()
  }

  /**
   * Resets the IdP drawer form to create-mode defaults.
   */
  resetIdpForm(): void {
    this._resetIdpForm(this._getDefaultIdpFormState())
  }

  /**
   * Reverts all SP-level fields to the last-saved baseline,
   * discarding any unsaved edits.
   */
  discardUnsavedChanges(): void {
    if (this._lastSavedState) {
      this._revertToState(this._lastSavedState)
    }
  }

  /**
   * Computed Properties
   */

  /** Whether the SAML feature is active for this tenant. */
  @computed get active() {
    return this.spConfigFormStore.getValue('active')
  }

  /** Whether new user signup via SAML is enabled. */
  @computed get signupEnabled() {
    return this.spConfigFormStore.getValue('signupEnabled')
  }

  /** Whether new SAML accounts are auto-activated. */
  @computed get activateNewAccount() {
    return this.spConfigFormStore.getValue('activateNewAccount')
  }

  /** Whether SAML auto-login is enabled. */
  @computed get autoLogin() {
    return this.spConfigFormStore.getValue('autoLogin')
  }

  /** Whether outgoing AuthnRequests should be signed. */
  @computed get signOutgoingRequests() {
    return this.spConfigFormStore.getValue('signOutgoingRequests')
  }

  /** The SP Entity ID (editable by admin). */
  @computed get spEntityId() {
    return this.spConfigFormStore.getValue('spEntityId')
  }

  /** Read-only SAML server URL for this tenant. */
  @computed get serverUrl() {
    return this.$serverUrl
  }

  /** Read-only Assertion Consumer Service URL. */
  @computed get acsUrl() {
    return this.$acsUrl
  }

  /** Read-only SP metadata URL for IdP auto-configuration. */
  @computed get metadataUrl() {
    return this.$metadataUrl
  }

  /** Read-only SP public certificate (PEM). */
  @computed get spPublicCertificate() {
    return this.$spPublicCertificate
  }

  /** Current role-mapping profiles with frontend IDs. */
  @computed get profiles() {
    return this.$profiles
  }

  /** Tenant-level default role ID. */
  @computed get defaultRole() {
    return this.spConfigFormStore.getValue('defaultRole')
  }

  /** Whether the initial configuration load is in progress. */
  @computed get isLoading() {
    return this.$isLoading
  }

  /** Whether the initial configuration has been loaded. */
  @computed get isLoaded() {
    return this.$isLoaded
  }

  /** Whether an SP configuration save is in progress. */
  @computed get isSaving() {
    return this.$isSaving
  }

  /** Last error message, or null if no error. */
  @computed get errorMessage() {
    return this.$errorMessage
  }

  /** Whether the current state differs from the last-saved baseline. */
  @computed get hasUnsavedChanges() {
    return this._changesTracker.hasUnsavedChanges(this._getCurrentState())
  }

  /**
   * Actions
   */

  @action private _setLoading(loading: boolean) {
    this.$isLoading = loading
  }

  @action private _setLoaded(loaded: boolean) {
    this.$isLoaded = loaded
  }

  @action private _setSaving(saving: boolean) {
    this.$isSaving = saving
  }

  @action private _setError(message: string | null) {
    this.$errorMessage = message
  }

  /**
   * Applies a server response to all observable SP-level fields.
   */
  @action private _applyConfiguration(data: SamlConfigurationResponse): void {
    this.spConfigFormStore.resetTo({
      active: data.active,
      signupEnabled: data.signup_enabled,
      activateNewAccount: data.activate_new_account,
      autoLogin: data.auto_login,
      signOutgoingRequests: data.sign_outgoing_requests,
      spEntityId: data.sp_entity_id,
      defaultRole: data.default_role_id
    })

    this.$serverUrl = data.server_url
    this.$acsUrl = data.acs_url
    this.$metadataUrl = data.metadata_url
    this.$spPublicCertificate = data.sp_public_certificate

    this.setProfiles(data.profiles)

    if (!data.profiles.length) {
      this.addProfile()
    }

    this._saveCurrentState()
  }

  @action private _createNewProfile(): Profile {
    return { id: nanoid(), roleId: '', groupName: '' }
  }

  @action private _addProfile(profile: Profile) {
    this.$profiles = [...this.$profiles, profile]
  }

  @action private _updateProfile(index: number, updates: Partial<Profile>) {
    const copy = [...this.$profiles]

    if (index >= 0 && index < copy.length) {
      copy[index] = { ...copy[index], ...updates }
      this.$profiles = copy
    }
  }

  @action private _removeProfile(index: number) {
    if (index >= 0 && index < this.$profiles.length) {
      this.$profiles = this.$profiles.filter(
        (_profile, profileIndex) => profileIndex !== index
      )
    }

    if (!this.$profiles.length) {
      this.addProfile()
    }
  }

  @action private _setProfiles(profiles: Profile[]) {
    this.$profiles = profiles
  }

  @action private _resetIdpForm(state: IdentityProviderFormState) {
    this.idpFormStore.resetTo(state)
  }

  @action private _revertToState(state: SamlSpState) {
    this.spConfigFormStore.resetTo({
      active: state.active,
      signupEnabled: state.signupEnabled,
      activateNewAccount: state.activateNewAccount,
      autoLogin: state.autoLogin,
      signOutgoingRequests: state.signOutgoingRequests,
      spEntityId: state.spEntityId,
      defaultRole: state.defaultRole
    })

    this._setProfiles(
      state.profiles.map((savedProfile, index) => ({
        id: this.$profiles[index]?.id ?? nanoid(),
        roleId: savedProfile.roleId,
        groupName: savedProfile.groupName
      }))
    )
  }

  /**
   * Private Methods
   */

  private _getCurrentState(): SamlSpState {
    const form = this.spConfigFormStore.getSnapshot()

    return {
      active: form.active,
      signupEnabled: form.signupEnabled,
      activateNewAccount: form.activateNewAccount,
      autoLogin: form.autoLogin,
      signOutgoingRequests: form.signOutgoingRequests,
      spEntityId: form.spEntityId,
      profiles: this.$profiles.map(profile => ({
        roleId: profile.roleId,
        groupName: profile.groupName
      })),
      defaultRole: form.defaultRole
    }
  }

  private _saveCurrentState() {
    const state = this._getCurrentState()
    this._lastSavedState = state
    this._changesTracker.saveCurrentState(state)
  }

  private _getDefaultIdpFormState(): IdentityProviderFormState {
    return {
      name: '',
      entityId: '',
      ssoUrl: '',
      sloUrl: '',
      certificate: '',
      caCertificate: '',
      enabled: true,
      metadataUrl: ''
    }
  }
}
