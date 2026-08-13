import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { createTestContext } from '@/src/test/createTestContext'
import {
  handleDrawerOnLoad,
  handleSave
} from './EmailDigestDrawerLayout.handlers'

const testContext = createTestContext()

beforeEach(() => {
  testContext.restoreAll()
})

const flushMicrotasks = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

function injectToastSpy(): ReturnType<typeof vi.fn> {
  const toastSpy = vi
    .fn()
    .mockReturnValue({ id: 'test', dismiss: vi.fn(), update: vi.fn() })
  const environment = testContext.createEnvironment()

  // _setToastFunctions is a no-op in the test environment, so assign the
  // (optional, mutable) property directly.
  environment.toastFunctions = {
    toast: toastSpy,
    dismiss: vi.fn(),
    toasts: []
  }

  return toastSpy
}

/**
 * Builds a minimal but schema-valid scheduler entity for drawer fixtures.
 */
function createSchedulerEntity(id: string): EmailDigestSchedulerEntity {
  return new EmailDigestSchedulerEntity({
    id,
    description: 'Test scheduler',
    email_title: 'Test email',
    recipients: [],
    start_on: '2026-01-01T00:00:00+00:00',
    frequency: 'daily',
    status: 'active'
  })
}

describe('EmailDigestDrawerLayout.handlers handleSave', () => {
  it('does not validate or save when no organizations are available', async () => {
    const environment = testContext.createEnvironment()
    const { emailDigestStore } = testContext.createStores()

    environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValue([])
    await emailDigestStore.rootStore.stores.organizationsStore.init()
    const validateSpy = vi.spyOn(emailDigestStore, 'validateDrawerForm')
    const saveSpy = vi.spyOn(emailDigestStore, 'saveDrawerScheduler')

    const onSave = handleSave(emailDigestStore)
    onSave()

    expect(validateSpy).not.toHaveBeenCalled()
    expect(saveSpy).not.toHaveBeenCalled()
  })

  it('sets a Description field error when API returns duplicate scheduler ValidationError', async () => {
    const toastSpy = injectToastSpy()
    const { emailDigestStore } = testContext.createStores()

    vi.spyOn(emailDigestStore, 'validateDrawerForm').mockReturnValue(true)
    vi.spyOn(emailDigestStore, 'saveDrawerScheduler').mockRejectedValue({
      response: {
        data: {
          type: 'ValidationError',
          error:
            'A scheduler with the description "Ilya Test 1" already exists.'
        }
      }
    })

    const setCustomErrorSpy = vi.spyOn(
      emailDigestStore.drawerFormStore,
      'setCustomError'
    )
    const focusFirstInvalidControlSpy = vi.spyOn(
      emailDigestStore.drawerFormStore,
      'focusFirstInvalidControl'
    )
    const onSave = handleSave(emailDigestStore)
    onSave()

    await flushMicrotasks()

    expect(setCustomErrorSpy).toHaveBeenCalledWith(
      'description',
      'A scheduler with the description "Ilya Test 1" already exists.'
    )
    expect(focusFirstInvalidControlSpy).toHaveBeenCalledOnce()
    expect(toastSpy).not.toHaveBeenCalled()
  })

  it('shows destructive toast for non-duplicate save errors', async () => {
    const toastSpy = injectToastSpy()
    const { emailDigestStore } = testContext.createStores()

    vi.spyOn(emailDigestStore, 'validateDrawerForm').mockReturnValue(true)
    vi.spyOn(emailDigestStore, 'saveDrawerScheduler').mockRejectedValue(
      new Error('Network unavailable')
    )

    const setCustomErrorSpy = vi.spyOn(
      emailDigestStore.drawerFormStore,
      'setCustomError'
    )
    const onSave = handleSave(emailDigestStore)
    onSave()

    await flushMicrotasks()

    expect(setCustomErrorSpy).not.toHaveBeenCalledWith(
      'description',
      expect.stringContaining('already exists')
    )
    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'destructive'
      })
    )
  })
})

describe('EmailDigestDrawerLayout.handlers handleDrawerOnLoad', () => {
  it('redirects invalid details loads into details edit mode', async () => {
    const environment = testContext.createEnvironment()
    const { emailDigestStore } = testContext.createStores()

    const navigateSpy = environment.spies.router.spyFor('navigate')

    vi.spyOn(emailDigestStore, 'loadSchedulerForEdit').mockImplementation(
      async () => {
        emailDigestStore.drawerStore.setData(
          createSchedulerEntity('existing-scheduler-error-123')
        )
      }
    )
    vi.spyOn(emailDigestStore, 'validateDrawerForm').mockReturnValue(false)

    handleDrawerOnLoad(emailDigestStore, 'existing-scheduler-error-123', true)()

    await flushMicrotasks()

    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/email-digest/$schedulerId/edit/details',
      params: { schedulerId: 'existing-scheduler-error-123' },
      search: { mode: 'edit' },
      replace: true
    })
    expect(emailDigestStore.pendingEditModeValidationFocus).toBe(true)
  })

  it('keeps the generated reports tab when an errored scheduler fails view-mode validation', async () => {
    const environment = testContext.createEnvironment()
    const { emailDigestStore } = testContext.createStores()

    const navigateSpy = environment.spies.router.spyFor('navigate')

    vi.spyOn(emailDigestStore, 'loadSchedulerForEdit').mockImplementation(
      async () => {
        emailDigestStore.drawerStore.setData(
          createSchedulerEntity('existing-scheduler-error-123')
        )
        // Kept cast: $drawerBackendStatus is a private observable only written
        // by the real loadSchedulerForEdit, which this test replaces entirely;
        // reaching in is the only way to simulate the errored-scheduler state
        // without re-implementing the load path.
        ;(
          emailDigestStore as unknown as Record<string, unknown>
        ).$drawerBackendStatus = 'error'
      }
    )
    vi.spyOn(emailDigestStore, 'validateDrawerForm').mockReturnValue(false)

    handleDrawerOnLoad(
      emailDigestStore,
      'existing-scheduler-error-123',
      true,
      'reports'
    )()

    await flushMicrotasks()

    expect(navigateSpy).not.toHaveBeenCalled()
    expect(emailDigestStore.pendingEditModeValidationFocus).toBe(false)
    expect(emailDigestStore.pendingViewModeFocus).toBe(false)
    expect(emailDigestStore.drawerIsPostLoadValidating).toBe(false)
  })
})
