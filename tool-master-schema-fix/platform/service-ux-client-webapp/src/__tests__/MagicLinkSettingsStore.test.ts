import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createTestContext } from '@/src/test/createTestContext'

describe('MagicLinkSettingsStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll() // REQUIRED - clean state
  })

  it('should initialize with default values', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
    expect(magicLinkSettingsStore.active).toBe(false)
    expect(magicLinkSettingsStore.signupEnabled).toBe(false)
    expect(magicLinkSettingsStore.activateNewAccount).toBe(false)
    expect(magicLinkSettingsStore.minExpiryTime).toBe(1)
    expect(magicLinkSettingsStore.maxExpiryTime).toBe(27)
    expect(magicLinkSettingsStore.expiryTime).toBe(300)
    expect(magicLinkSettingsStore.emailSubject).toBe(
      'Login to Revenue Recovery'
    )
    expect(magicLinkSettingsStore.defaultRoleId).toBe(USER_ROLES.VIEWER)
  })

  it('should update active when setActive is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setActive(true)
    expect(magicLinkSettingsStore.active).toBe(true)
  })

  it('should update signupEnabled and unsavedChanges when setSignupEnabled is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setSignupEnabled(true)
    expect(magicLinkSettingsStore.signupEnabled).toBe(true)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update activateNewAccount and unsavedChanges when setActivateNewAccount is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setActivateNewAccount(true)
    expect(magicLinkSettingsStore.activateNewAccount).toBe(true)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update expiryTime and unsavedChanges when setExpiryTime is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setExpiryTime(30)
    expect(magicLinkSettingsStore.expiryTime).toBe(30)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update emailSubject and unsavedChanges when setEmailSubject is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setEmailSubject('New Subject')
    expect(magicLinkSettingsStore.emailSubject).toBe('New Subject')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update defaultRoleId and unsavedChanges when setDefaultRoleId is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setDefaultRoleId(USER_ROLES.ADMIN)
    expect(magicLinkSettingsStore.defaultRoleId).toBe(USER_ROLES.ADMIN)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update sliderTickValue and unsavedChanges when setSliderTickValue is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setSliderTickValue(10)
    expect(magicLinkSettingsStore.sliderTickValue).toBe(10)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  it('should update all properties when settings are updated', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    const settings: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Email',
      description: 'Use email for Magic Link',
      active: true,
      type: 'magiclink',
      protocol: 'Ailevate',
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 60 * 30,
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: USER_ROLES.CONTRIBUTOR
    }

    magicLinkSettingsStore.setActive(settings.active)
    magicLinkSettingsStore.setSignupEnabled(settings.signupEnabled)
    magicLinkSettingsStore.setActivateNewAccount(settings.activateNewAccount)
    magicLinkSettingsStore.setExpiryTime(settings.linkExpiryTime)
    magicLinkSettingsStore.setEmailSubject(settings.emailSubject)
    magicLinkSettingsStore.setDefaultRoleId(settings.defaultRoleId)

    expect(magicLinkSettingsStore.active).toBe(settings.active)
    expect(magicLinkSettingsStore.signupEnabled).toBe(settings.signupEnabled)
    expect(magicLinkSettingsStore.activateNewAccount).toBe(
      settings.activateNewAccount
    )
    expect(magicLinkSettingsStore.expiryTime).toBe(settings.linkExpiryTime)
    expect(magicLinkSettingsStore.emailSubject).toBe(settings.emailSubject)
    expect(magicLinkSettingsStore.defaultRoleId).toBe(settings.defaultRoleId)
    expect(magicLinkSettingsStore.sliderTickValue).toBe(3)
  })

  it('should return correct seconds from sliderTickValue', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setSliderTickValue(2)
    expect(magicLinkSettingsStore.getSecondsFromSliderTickValue()).toBe(60 * 15) // 15 minutes in seconds

    magicLinkSettingsStore.setSliderTickValue(3)
    expect(magicLinkSettingsStore.getSecondsFromSliderTickValue()).toBe(60 * 30) // 30 minutes in seconds
  })

  it('should return correct min and max expiry times', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    expect(magicLinkSettingsStore.getMinExpiryTime()).toBe(300) // 5 minutes in seconds
    expect(magicLinkSettingsStore.getMaxExpiryTime()).toBe(86400) // 24 hours in seconds
  })

  it('should have no unsaved changes after initialization', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
  })

  it('should reset unsavedChanges after saveCurrentState is called', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setSignupEnabled(true)
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)

    magicLinkSettingsStore.saveCurrentState()
    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
  })

  it('should detect when a property is changed and restored to its saved state', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    magicLinkSettingsStore.setEmailSubject('New Subject')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)

    magicLinkSettingsStore.setEmailSubject('Login to Revenue Recovery')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
  })

  it('should preserve lastSavedState when multiple properties are changed and saved', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    // Make several changes
    magicLinkSettingsStore.setSignupEnabled(true)
    magicLinkSettingsStore.setEmailSubject('Test Email')
    magicLinkSettingsStore.setDefaultRoleId(USER_ROLES.ADMIN)

    // Save the state
    magicLinkSettingsStore.saveCurrentState()
    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)

    // Change one property
    magicLinkSettingsStore.setEmailSubject('Different Email')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)

    // Change it back
    magicLinkSettingsStore.setEmailSubject('Test Email')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)

    // Verify other saved properties remain
    expect(magicLinkSettingsStore.signupEnabled).toBe(true)
    expect(magicLinkSettingsStore.defaultRoleId).toBe(USER_ROLES.ADMIN)
  })

  it('should discard unsaved changes and revert to last loaded settings', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    const initialSettings: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Email',
      description: 'Use email for Magic Link',
      active: true,
      type: 'magiclink',
      protocol: 'Ailevate',
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 60 * 30, // 30 minutes
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: 'role_contributor'
    }

    // Set initial settings
    magicLinkSettingsStore.setLastLoadedSettings(initialSettings)
    magicLinkSettingsStore.setActive(initialSettings.active)
    magicLinkSettingsStore.setSignupEnabled(initialSettings.signupEnabled)
    magicLinkSettingsStore.setActivateNewAccount(
      initialSettings.activateNewAccount
    )
    magicLinkSettingsStore.setExpiryTime(initialSettings.linkExpiryTime)
    magicLinkSettingsStore.setEmailSubject(initialSettings.emailSubject)
    magicLinkSettingsStore.setDefaultRoleId(initialSettings.defaultRoleId)
    magicLinkSettingsStore.saveCurrentState()

    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)

    // Make changes
    magicLinkSettingsStore.setActive(false)
    magicLinkSettingsStore.setSignupEnabled(false)
    magicLinkSettingsStore.setActivateNewAccount(false)
    magicLinkSettingsStore.setExpiryTime(60 * 15) // 15 minutes
    magicLinkSettingsStore.setEmailSubject('Different Subject')
    magicLinkSettingsStore.setDefaultRoleId('role_admin')

    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)

    // Discard changes, should restore to initialSettings
    magicLinkSettingsStore.discardUnsavedChanges()

    expect(magicLinkSettingsStore.active).toBe(true)
    expect(magicLinkSettingsStore.signupEnabled).toBe(true)
    expect(magicLinkSettingsStore.activateNewAccount).toBe(true)
    expect(magicLinkSettingsStore.expiryTime).toBe(60 * 30)
    expect(magicLinkSettingsStore.emailSubject).toBe(
      'Welcome to Revenue Recovery'
    )
    expect(magicLinkSettingsStore.defaultRoleId).toBe('role_contributor')
    expect(magicLinkSettingsStore.sliderTickValue).toBe(3) // Should be 3 for 30 minutes
    expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
  })

  it('should not discard changes if no last loaded settings exist', () => {
    // Create fresh stores
    const { magicLinkSettingsStore } = testContext.createStores()

    // Make some changes without setting last loaded settings
    magicLinkSettingsStore.setSignupEnabled(true)
    magicLinkSettingsStore.setEmailSubject('Test Subject')

    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)

    // Try to discard changes - should not change anything since no last loaded settings
    magicLinkSettingsStore.discardUnsavedChanges()

    expect(magicLinkSettingsStore.signupEnabled).toBe(true)
    expect(magicLinkSettingsStore.emailSubject).toBe('Test Subject')
    expect(magicLinkSettingsStore.unsavedChanges).toBe(true)
  })

  describe('Email Validation', () => {
    it('should initialize email validation state as false', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      expect(magicLinkSettingsStore.showEmailValidation).toBe(false)
      expect(magicLinkSettingsStore.isEmailSubjectValid).toBe(true) // Default email subject is valid
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(false)
    })

    it('should show and hide email validation errors', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      // Show validation errors
      magicLinkSettingsStore.showEmailValidationErrors()
      expect(magicLinkSettingsStore.showEmailValidation).toBe(true)

      // Hide validation errors
      magicLinkSettingsStore.hideEmailValidationErrors()
      expect(magicLinkSettingsStore.showEmailValidation).toBe(false)
    })

    it('should validate email subject correctly', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      // Valid email subject
      magicLinkSettingsStore.setEmailSubject('Valid Subject')
      expect(magicLinkSettingsStore.isEmailSubjectValid).toBe(true)

      // Empty email subject
      magicLinkSettingsStore.setEmailSubject('')
      expect(magicLinkSettingsStore.isEmailSubjectValid).toBe(false)

      // Only whitespace
      magicLinkSettingsStore.setEmailSubject('   ')
      expect(magicLinkSettingsStore.isEmailSubjectValid).toBe(false)

      // Valid subject with whitespace
      magicLinkSettingsStore.setEmailSubject('  Valid Subject  ')
      expect(magicLinkSettingsStore.isEmailSubjectValid).toBe(true)
    })

    it('should show validation error when validation is enabled and email is invalid', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      // Set invalid email and show validation
      magicLinkSettingsStore.setEmailSubject('')
      magicLinkSettingsStore.showEmailValidationErrors()

      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(true)

      // Valid email should not show error
      magicLinkSettingsStore.setEmailSubject('Valid Subject')
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(false)
    })

    it('should reset validation state when using setEmailSubjectWithValidation with valid input', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      // Set up validation error state
      magicLinkSettingsStore.setEmailSubject('')
      magicLinkSettingsStore.showEmailValidationErrors()
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(true)

      // Use setEmailSubjectWithValidation with valid input
      magicLinkSettingsStore.setEmailSubjectWithValidation('Valid Subject')
      expect(magicLinkSettingsStore.showEmailValidation).toBe(false)
      expect(magicLinkSettingsStore.emailSubject).toBe('Valid Subject')
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(false)
    })

    it('should not reset validation state when using setEmailSubjectWithValidation with invalid input', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      // Set up validation error state
      magicLinkSettingsStore.setEmailSubject('')
      magicLinkSettingsStore.showEmailValidationErrors()
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(true)

      // Use setEmailSubjectWithValidation with invalid input
      magicLinkSettingsStore.setEmailSubjectWithValidation('   ')
      expect(magicLinkSettingsStore.showEmailValidation).toBe(true)
      expect(magicLinkSettingsStore.emailSubject).toBe('   ')
      expect(magicLinkSettingsStore.shouldShowEmailValidationError).toBe(true)
    })

    it('should hide validation errors when discarding changes', () => {
      // Create fresh stores
      const { magicLinkSettingsStore } = testContext.createStores()

      const initialSettings: LoginDomain.MagicLinkSettingsGetResponse = {
        name: 'Email',
        description: 'Use email for Magic Link',
        active: true,
        type: 'magiclink',
        protocol: 'Ailevate',
        signupEnabled: true,
        activateNewAccount: true,
        linkExpiryTime: 60 * 30,
        emailSubject: 'Welcome to Revenue Recovery',
        defaultRoleId: 'role_contributor'
      }

      // Set initial settings and show validation errors
      magicLinkSettingsStore.setLastLoadedSettings(initialSettings)
      magicLinkSettingsStore.showEmailValidationErrors()
      expect(magicLinkSettingsStore.showEmailValidation).toBe(true)

      // Discard changes should hide validation errors
      magicLinkSettingsStore.discardUnsavedChanges()
      expect(magicLinkSettingsStore.showEmailValidation).toBe(false)
    })
  })

  describe('init / loader / isBusy', () => {
    const serverSettings: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Email',
      description: 'Use email for Magic Link',
      active: true,
      type: 'magiclink',
      protocol: 'Ailevate',
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 60 * 30,
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: USER_ROLES.CONTRIBUTOR
    }

    it('initializes with editable defaults when the org has no settings yet (fresh org)', async () => {
      const environment = testContext.createEnvironment()
      const { magicLinkSettingsStore } = testContext.createStores()

      // A freshly-provisioned org returns null from getMagicLinkSettings.
      environment.spies.restService
        .spyFor('getMagicLinkSettings')
        .mockResolvedValue(null)

      await expect(magicLinkSettingsStore.init()).resolves.toBeUndefined()

      // A null response must not surface as a loader error — that would crash
      // the settings page to the error boundary. It should render defaults.
      expect(magicLinkSettingsStore.loader.isError).toBe(false)
      expect(magicLinkSettingsStore.isInitialized).toBe(true)
      expect(magicLinkSettingsStore.loader.isLoading).toBe(false)
      expect(magicLinkSettingsStore.active).toBe(false)
      expect(magicLinkSettingsStore.emailSubject).toBe(
        'Login to Revenue Recovery'
      )
      expect(magicLinkSettingsStore.defaultRoleId).toBe(USER_ROLES.VIEWER)
      expect(magicLinkSettingsStore.unsavedChanges).toBe(false)
    })

    it('flips isInitialized only after a successful load and reflects isBusy during load', async () => {
      const environment = testContext.createEnvironment()
      const { magicLinkSettingsStore } = testContext.createStores()

      let resolveGet: (
        value: LoginDomain.MagicLinkSettingsGetResponse
      ) => void = () => {
        throw new Error('resolveGet not assigned yet')
      }
      const pending = new Promise<LoginDomain.MagicLinkSettingsGetResponse>(
        resolve => {
          resolveGet = resolve
        }
      )

      environment.spies.restService
        .spyFor('getMagicLinkSettings')
        .mockReturnValue(pending)

      expect(magicLinkSettingsStore.isInitialized).toBe(false)
      expect(magicLinkSettingsStore.isBusy).toBe(false)

      const initPromise = magicLinkSettingsStore.init()

      expect(magicLinkSettingsStore.loader.isLoading).toBe(true)
      expect(magicLinkSettingsStore.isBusy).toBe(true)
      expect(magicLinkSettingsStore.isInitialized).toBe(false)

      resolveGet(serverSettings)
      await initPromise

      expect(magicLinkSettingsStore.isInitialized).toBe(true)
      expect(magicLinkSettingsStore.loader.isLoading).toBe(false)
      expect(magicLinkSettingsStore.isBusy).toBe(false)
      expect(magicLinkSettingsStore.emailSubject).toBe(
        serverSettings.emailSubject
      )
    })

    it('de-dupes concurrent init() calls by reusing the in-flight promise', async () => {
      const environment = testContext.createEnvironment()
      const { magicLinkSettingsStore } = testContext.createStores()

      const getSpy = environment.spies.restService
        .spyFor('getMagicLinkSettings')
        .mockResolvedValue(serverSettings)

      await Promise.all([
        magicLinkSettingsStore.init(),
        magicLinkSettingsStore.init(),
        magicLinkSettingsStore.init()
      ])

      expect(getSpy).toHaveBeenCalledTimes(1)
      expect(magicLinkSettingsStore.isInitialized).toBe(true)

      // A subsequent call after a successful load should also no-op.
      await magicLinkSettingsStore.init()
      expect(getSpy).toHaveBeenCalledTimes(1)
    })

    it('captures errors on loader without rethrowing and without leaving isLoading true', async () => {
      const environment = testContext.createEnvironment()
      const { magicLinkSettingsStore } = testContext.createStores()

      const boom = new Error('boom')
      environment.spies.restService
        .spyFor('getMagicLinkSettings')
        .mockRejectedValueOnce(boom)

      await expect(magicLinkSettingsStore.init()).resolves.toBeUndefined()

      expect(magicLinkSettingsStore.loader.isError).toBe(true)
      expect(magicLinkSettingsStore.loader.error?.message).toBe('boom')
      expect(magicLinkSettingsStore.loader.isLoading).toBe(false)
      expect(magicLinkSettingsStore.isBusy).toBe(false)
      expect(magicLinkSettingsStore.isInitialized).toBe(false)
    })

    it('isBusy tracks the save lifecycle', async () => {
      const environment = testContext.createEnvironment()
      const { magicLinkSettingsStore } = testContext.createStores()

      let resolvePut: (
        value: LoginDomain.MagicLinkSettingsGetResponse
      ) => void = () => {
        throw new Error('resolvePut not assigned yet')
      }
      const pending = new Promise<LoginDomain.MagicLinkSettingsGetResponse>(
        resolve => {
          resolvePut = resolve
        }
      )

      environment.spies.restService
        .spyFor('putMagicLinkSettings')
        .mockReturnValue(pending)

      const toast = vi.fn()
      const savePromise = magicLinkSettingsStore.handleSave({ toast })

      expect(magicLinkSettingsStore.saveLoader.isLoading).toBe(true)
      expect(magicLinkSettingsStore.isBusy).toBe(true)

      resolvePut(serverSettings)
      await savePromise

      expect(magicLinkSettingsStore.saveLoader.isLoading).toBe(false)
      expect(magicLinkSettingsStore.isBusy).toBe(false)
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'success' })
      )
    })
  })
})
