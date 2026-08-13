import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createTestContext } from '@/src/test/createTestContext'

describe('MicrosoftAuthStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll() // REQUIRED - clean state
  })
  it('initializes with default values', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    expect(microsoftAuthStore.unsavedChanges).toBe(false)
    expect(microsoftAuthStore.active).toBe(false)
    expect(microsoftAuthStore.signupEnabled).toBe(false)
    expect(microsoftAuthStore.autoLogin).toBe(false)
    expect(microsoftAuthStore.activateNewAccount).toBe(false)
    expect(microsoftAuthStore.profiles).toHaveLength(0)
  })

  it('can enable signup', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.setSignupEnabled(true)
    expect(microsoftAuthStore.signupEnabled).toBe(true)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('can enable auto login', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.setAutoLogin(true)
    expect(microsoftAuthStore.autoLogin).toBe(true)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('can enable activate new account', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.setActivateNewAccount(true)
    expect(microsoftAuthStore.activateNewAccount).toBe(true)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('can add a profile', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.addProfile('Administrator', 'AdminsGroup')
    expect(microsoftAuthStore.profiles).toHaveLength(1)
    expect(microsoftAuthStore.profiles[0].roleId).toBe('Administrator')
    expect(microsoftAuthStore.profiles[0].groupName).toBe('AdminsGroup')
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('updates profile by index', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.addProfile()
    microsoftAuthStore.updateProfile(0, {
      groupName: 'UpdatedGroup',
      roleId: 'Contributor'
    })
    expect(microsoftAuthStore.profiles[0].groupName).toBe('UpdatedGroup')
    expect(microsoftAuthStore.profiles[0].roleId).toBe('Contributor')
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('removes a profile by index', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.addProfile()
    microsoftAuthStore.addProfile()
    microsoftAuthStore.removeProfile(0)
    expect(microsoftAuthStore.profiles).toHaveLength(1)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)
  })

  it('creates a default profile when removing the last one', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.addProfile('Admin', 'AdminGroup')
    microsoftAuthStore.removeProfile(0)
    expect(microsoftAuthStore.profiles).toHaveLength(1)
    expect(microsoftAuthStore.profiles[0].roleId).toBe('')
    expect(microsoftAuthStore.profiles[0].groupName).toBe('')
  })

  it('can set active state and protocol', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    microsoftAuthStore.setActive(true)
    expect(microsoftAuthStore.active).toBe(true)

    microsoftAuthStore.setProtocol('OAUTH')
    expect(microsoftAuthStore.protocol).toBe('OAUTH')
  })

  it('can set multiple profiles', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    const profiles = [
      { roleId: 'Admin', groupName: 'Admins' },
      { roleId: 'User', groupName: 'Users' }
    ]
    microsoftAuthStore.setProfiles(profiles)
    expect(microsoftAuthStore.profiles).toHaveLength(2)
    expect(microsoftAuthStore.profiles[0].roleId).toBe('Admin')
    expect(microsoftAuthStore.profiles[0].groupName).toBe('Admins')
    expect(microsoftAuthStore.profiles[1].roleId).toBe('User')
    expect(microsoftAuthStore.profiles[1].groupName).toBe('Users')
    expect(microsoftAuthStore.profiles[0].id).toBeDefined()
    expect(microsoftAuthStore.profiles[1].id).toBeDefined()
  })

  it('tracks unsaved changes automatically', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    // Initially no unsaved changes
    expect(microsoftAuthStore.unsavedChanges).toBe(false)

    // Make a change - should now have unsaved changes
    microsoftAuthStore.setSignupEnabled(true)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)

    // Save current state - should clear unsaved changes
    microsoftAuthStore.saveCurrentState()
    expect(microsoftAuthStore.unsavedChanges).toBe(false)

    // Make another change
    microsoftAuthStore.setAutoLogin(true)
    expect(microsoftAuthStore.unsavedChanges).toBe(true)

    // Revert the change back to saved state
    microsoftAuthStore.setAutoLogin(false)
    expect(microsoftAuthStore.unsavedChanges).toBe(false)
  })

  it('validates profiles correctly', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    // Add profile with group name but no role - should be invalid
    microsoftAuthStore.addProfile('', 'TestGroup')

    // Add profile with role but no group name - should be invalid
    microsoftAuthStore.addProfile(USER_ROLES.ADMIN, '')

    // Add profile with both group name and role - should be valid
    microsoftAuthStore.addProfile(USER_ROLES.VIEWER, 'ViewerGroup')

    // Add profile with no group name and no role - should be valid (empty profile)
    microsoftAuthStore.addProfile('', '')

    // Add profile with role but whitespace-only group name - should be invalid
    microsoftAuthStore.addProfile(USER_ROLES.CONTRIBUTOR, '   ')

    microsoftAuthStore.validateProfiles()

    expect(microsoftAuthStore.profiles[0].isRoleInvalid).toBe(true) // Has group but no role
    expect(microsoftAuthStore.profiles[0].isGroupNameInvalid).toBe(false) // Group name is valid when present

    expect(microsoftAuthStore.profiles[1].isRoleInvalid).toBe(false) // Role is valid when present
    expect(microsoftAuthStore.profiles[1].isGroupNameInvalid).toBe(true) // Has role but no group name

    expect(microsoftAuthStore.profiles[2].isRoleInvalid).toBe(false) // Has both group and role
    expect(microsoftAuthStore.profiles[2].isGroupNameInvalid).toBe(false) // Has both group and role

    expect(microsoftAuthStore.profiles[3].isRoleInvalid).toBe(false) // Empty profile is valid
    expect(microsoftAuthStore.profiles[3].isGroupNameInvalid).toBe(false) // Empty profile is valid

    expect(microsoftAuthStore.profiles[4].isRoleInvalid).toBe(false) // Role is valid when present
    expect(microsoftAuthStore.profiles[4].isGroupNameInvalid).toBe(true) // Has role but whitespace group name
  })

  it('can clear profile validation', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    // Add profile with group name but no role
    microsoftAuthStore.addProfile('', 'TestGroup')
    // Add profile with role but no group name
    microsoftAuthStore.addProfile(USER_ROLES.ADMIN, '')

    microsoftAuthStore.validateProfiles()

    expect(microsoftAuthStore.profiles[0].isRoleInvalid).toBe(true)
    expect(microsoftAuthStore.profiles[1].isGroupNameInvalid).toBe(true)

    // Clear all validation for first profile
    microsoftAuthStore.clearProfileValidation(0)

    expect(microsoftAuthStore.profiles[0].isRoleInvalid).toBe(false)
    expect(microsoftAuthStore.profiles[0].isGroupNameInvalid).toBe(false)

    // Original validation should still be there for second profile
    expect(microsoftAuthStore.profiles[1].isGroupNameInvalid).toBe(true)
  })

  it('can clear group name validation specifically', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    // Add profile with role but no group name
    microsoftAuthStore.addProfile(USER_ROLES.ADMIN, '')
    microsoftAuthStore.validateProfiles()

    expect(microsoftAuthStore.profiles[0].isGroupNameInvalid).toBe(true)

    // Clear only group name validation
    microsoftAuthStore.clearGroupNameValidation(0)

    expect(microsoftAuthStore.profiles[0].isGroupNameInvalid).toBe(false)
  })

  it('discardUnsavedChanges resets state to last loaded settings', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    // Simulate initial settings loaded from backend
    const initialSettings = {
      active: true,
      name: 'Test Name',
      description: 'Test Desc',
      type: 'OAUTH',
      protocol: 'OAUTH',
      signupEnabled: true,
      autoLogin: true,
      activateNewAccount: true,
      profiles: [
        { roleId: USER_ROLES.ADMIN, groupName: 'Admins' },
        { roleId: USER_ROLES.VIEWER, groupName: 'Users' }
      ],
      defaultRoleId: USER_ROLES.VIEWER
    }
    microsoftAuthStore.setLastLoadedSettings(initialSettings)
    microsoftAuthStore.discardUnsavedChanges()
    expect(microsoftAuthStore.active).toBe(true)
    expect(microsoftAuthStore.protocol).toBe('OAUTH')
    expect(microsoftAuthStore.signupEnabled).toBe(true)
    expect(microsoftAuthStore.autoLogin).toBe(true)
    expect(microsoftAuthStore.activateNewAccount).toBe(true)
    expect(microsoftAuthStore.profiles).toHaveLength(2)
    expect(microsoftAuthStore.profiles[0].roleId).toBe(USER_ROLES.ADMIN)
    expect(microsoftAuthStore.profiles[0].groupName).toBe('Admins')
    expect(microsoftAuthStore.profiles[1].roleId).toBe(USER_ROLES.VIEWER)
    expect(microsoftAuthStore.profiles[1].groupName).toBe('Users')
    expect(microsoftAuthStore.unsavedChanges).toBe(false)

    // Mutate store state
    microsoftAuthStore.setActive(false)
    microsoftAuthStore.setProtocol('MICROSOFT')
    microsoftAuthStore.setSignupEnabled(false)
    microsoftAuthStore.setAutoLogin(false)
    microsoftAuthStore.setActivateNewAccount(false)
    microsoftAuthStore.setProfiles([
      { roleId: 'Other', groupName: 'OtherGroup' }
    ])
    microsoftAuthStore.setUnsavedChanges(true)

    // Discard changes, should restore to initialSettings
    microsoftAuthStore.discardUnsavedChanges()
    expect(microsoftAuthStore.active).toBe(true)
    expect(microsoftAuthStore.protocol).toBe('OAUTH')
    expect(microsoftAuthStore.signupEnabled).toBe(true)
    expect(microsoftAuthStore.autoLogin).toBe(true)
    expect(microsoftAuthStore.activateNewAccount).toBe(true)
    expect(microsoftAuthStore.profiles).toHaveLength(2)
    expect(microsoftAuthStore.profiles[0].roleId).toBe(USER_ROLES.ADMIN)
    expect(microsoftAuthStore.profiles[0].groupName).toBe('Admins')
    expect(microsoftAuthStore.profiles[1].roleId).toBe(USER_ROLES.VIEWER)
    expect(microsoftAuthStore.profiles[1].groupName).toBe('Users')
    expect(microsoftAuthStore.unsavedChanges).toBe(false)
  })

  it('setLastLoadedSettings can be mocked and called', () => {
    // Create fresh stores
    const { microsoftAuthStore } = testContext.createStores()

    const mockSettings = {
      active: false,
      name: 'Mock Name',
      description: 'Mock Desc',
      type: 'OAUTH',
      protocol: 'OAUTH',
      signupEnabled: false,
      autoLogin: false,
      activateNewAccount: false,
      profiles: [{ roleId: USER_ROLES.ADMIN, groupName: 'MockGroup' }],
      defaultRoleId: USER_ROLES.VIEWER
    }
    const spy = vi.spyOn(microsoftAuthStore, 'setLastLoadedSettings')
    microsoftAuthStore.setLastLoadedSettings(mockSettings)
    expect(spy).toHaveBeenCalledWith(mockSettings)
    expect(microsoftAuthStore.lastLoadedSettings).toEqual(mockSettings)
    spy.mockRestore()
  })
})

describe('MicrosoftAuthStore (additional coverage)', () => {
  const testContext = createTestContext()

  it('setDefaultRole falls back to NO_ACCESS for invalid input', () => {
    const { microsoftAuthStore } = testContext.createStores()
    microsoftAuthStore.setDefaultRole('not_a_real_role')
    expect(microsoftAuthStore.defaultRole).toBe(USER_ROLES.NO_ACCESS)
  })

  it('setDefaultRole accepts a valid USER_ROLES value', () => {
    const { microsoftAuthStore } = testContext.createStores()
    microsoftAuthStore.setDefaultRole(USER_ROLES.ADMIN)
    expect(microsoftAuthStore.defaultRole).toBe(USER_ROLES.ADMIN)
  })

  it('firstInvalidField returns correct field and index', () => {
    const { microsoftAuthStore } = testContext.createStores()
    microsoftAuthStore.addProfile('', 'Group1') // invalid: no role
    microsoftAuthStore.addProfile(USER_ROLES.ADMIN, '') // invalid: no group
    microsoftAuthStore.validateProfiles()
    const first = microsoftAuthStore.firstInvalidField
    expect(first).toEqual({ type: 'profile', index: 0, field: 'roleId' })
  })

  it('shouldBlockNavigation returns false if no unsaved changes', () => {
    const { microsoftAuthStore } = testContext.createStores()
    expect(microsoftAuthStore.shouldBlockNavigation()).toBe(false)
  })

  it('shouldBlockNavigation returns true if unsaved changes and modal not open', () => {
    const { microsoftAuthStore } = testContext.createStores()
    microsoftAuthStore.setSignupEnabled(true)
    expect(microsoftAuthStore.shouldBlockNavigation()).toBe(true)
  })
})

describe('MicrosoftAuthStore init / loader / isBusy', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  const serverSettings: LoginDomain.MicrosoftAuthSettingsGetResponse = {
    name: 'Microsoft',
    description: 'Microsoft OAuth',
    active: true,
    type: 'microsoft',
    protocol: 'oauth2',
    signupEnabled: true,
    autoLogin: false,
    activateNewAccount: true,
    profiles: [
      { groupName: 'Admins', roleId: USER_ROLES.ADMIN },
      { groupName: 'Viewers', roleId: USER_ROLES.VIEWER }
    ],
    defaultRoleId: USER_ROLES.VIEWER
  }

  it('flips isInitialized only after a successful load and reflects isBusy during load', async () => {
    const environment = testContext.createEnvironment()
    const { microsoftAuthStore } = testContext.createStores()

    let resolveGet: (
      value: LoginDomain.MicrosoftAuthSettingsGetResponse
    ) => void = () => {
      throw new Error('resolveGet not assigned yet')
    }
    const pending = new Promise<LoginDomain.MicrosoftAuthSettingsGetResponse>(
      resolve => {
        resolveGet = resolve
      }
    )

    environment.spies.restService
      .spyFor('getMicrosoftAuthSettings')
      .mockReturnValue(pending)

    expect(microsoftAuthStore.isInitialized).toBe(false)
    expect(microsoftAuthStore.isBusy).toBe(false)

    const initPromise = microsoftAuthStore.init()

    expect(microsoftAuthStore.loader.isLoading).toBe(true)
    expect(microsoftAuthStore.isBusy).toBe(true)
    expect(microsoftAuthStore.isInitialized).toBe(false)

    resolveGet(serverSettings)
    await initPromise

    expect(microsoftAuthStore.isInitialized).toBe(true)
    expect(microsoftAuthStore.loader.isLoading).toBe(false)
    expect(microsoftAuthStore.isBusy).toBe(false)
    expect(microsoftAuthStore.protocol).toBe('oauth2')
    expect(microsoftAuthStore.profiles).toHaveLength(2)
  })

  it('initializes with editable defaults when the org has no settings yet (fresh org)', async () => {
    const environment = testContext.createEnvironment()
    const { microsoftAuthStore } = testContext.createStores()

    // A freshly-provisioned org returns null from getMicrosoftAuthSettings.
    environment.spies.restService
      .spyFor('getMicrosoftAuthSettings')
      .mockResolvedValue(null)

    await expect(microsoftAuthStore.init()).resolves.toBeUndefined()

    // A null response must not surface as a loader error — that would crash
    // the settings page to the error boundary. It should render defaults.
    expect(microsoftAuthStore.loader.isError).toBe(false)
    expect(microsoftAuthStore.isInitialized).toBe(true)
    expect(microsoftAuthStore.loader.isLoading).toBe(false)
    expect(microsoftAuthStore.active).toBe(false)
    expect(microsoftAuthStore.profiles).toHaveLength(1)
    expect(microsoftAuthStore.unsavedChanges).toBe(false)
  })

  it('de-dupes concurrent init() calls by reusing the in-flight promise', async () => {
    const environment = testContext.createEnvironment()
    const { microsoftAuthStore } = testContext.createStores()

    const getSpy = environment.spies.restService
      .spyFor('getMicrosoftAuthSettings')
      .mockResolvedValue(serverSettings)

    await Promise.all([
      microsoftAuthStore.init(),
      microsoftAuthStore.init(),
      microsoftAuthStore.init()
    ])

    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(microsoftAuthStore.isInitialized).toBe(true)

    await microsoftAuthStore.init()
    expect(getSpy).toHaveBeenCalledTimes(1)
  })

  it('captures errors on loader without rethrowing and without leaving isLoading true', async () => {
    const environment = testContext.createEnvironment()
    const { microsoftAuthStore } = testContext.createStores()

    const boom = new Error('boom')
    environment.spies.restService
      .spyFor('getMicrosoftAuthSettings')
      .mockRejectedValueOnce(boom)

    await expect(microsoftAuthStore.init()).resolves.toBeUndefined()

    expect(microsoftAuthStore.loader.isError).toBe(true)
    expect(microsoftAuthStore.loader.error?.message).toBe('boom')
    expect(microsoftAuthStore.loader.isLoading).toBe(false)
    expect(microsoftAuthStore.isBusy).toBe(false)
    expect(microsoftAuthStore.isInitialized).toBe(false)
  })

  it('isBusy tracks the save lifecycle', async () => {
    const environment = testContext.createEnvironment()
    const { microsoftAuthStore } = testContext.createStores()

    // Provide at least one valid profile so handleSave passes validation.
    microsoftAuthStore.addProfile(USER_ROLES.ADMIN, 'Admins')

    let resolvePut: (
      value: LoginDomain.MicrosoftAuthSettingsGetResponse
    ) => void = () => {
      throw new Error('resolvePut not assigned yet')
    }
    const pending = new Promise<LoginDomain.MicrosoftAuthSettingsGetResponse>(
      resolve => {
        resolvePut = resolve
      }
    )

    environment.spies.restService
      .spyFor('putMicrosoftAuthSettings')
      .mockReturnValue(pending)

    const toast = vi.fn()
    const savePromise = microsoftAuthStore.handleSave({ toast })

    expect(microsoftAuthStore.saveLoader.isLoading).toBe(true)
    expect(microsoftAuthStore.isBusy).toBe(true)

    resolvePut(serverSettings)
    await savePromise

    expect(microsoftAuthStore.saveLoader.isLoading).toBe(false)
    expect(microsoftAuthStore.isBusy).toBe(false)
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success' })
    )
  })
})
