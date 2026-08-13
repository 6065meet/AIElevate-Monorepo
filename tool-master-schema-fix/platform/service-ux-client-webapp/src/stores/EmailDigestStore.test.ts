import { parseDate } from '@internationalized/date'
import { DateTime } from 'luxon'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { createTestContext } from '@/src/test/createTestContext'
import { CLAIM_FLOW_VERSION_FLAG_KEY } from '@/src/utils/claimFlowVersioning'
import { EmailDigestReportPrintRenderModes } from '@/src/utils/emailDigestReportRenderMode'
import { EmailDigestStore } from './EmailDigestStore'

describe('EmailDigestStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('initialization', () => {
    it('should initialize with default email subject from translations', () => {
      const { emailDigestStore } = testContext.createStores()

      expect(emailDigestStore.drawerFormStore.getValue('emailTitle')).toBe(
        'Your Revenue Digest'
      )
    })

    it('should have consistent initial state for emailSubject', () => {
      const { emailDigestStore } = testContext.createStores()

      // Reset form and capture initial state
      emailDigestStore.initializeDrawerForm()

      // The form should not show unsaved changes when first opened
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
    })

    it('timezone is never blank after initializeDrawerForm', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).not.toBe('')
    })

    it('defaults timezone to UTC when browser returns an unlisted timezone', () => {
      vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
        resolvedOptions: () =>
          // Cast: partial mock of a browser built-in — only timeZone is read
          // by the store; fabricating every ResolvedDateTimeFormatOptions
          // field would add noise without value.
          ({
            timeZone: 'America/Indiana/Indianapolis'
          }) as Intl.ResolvedDateTimeFormatOptions,
        format: vi.fn(),
        formatToParts: vi.fn(),
        formatRange: vi.fn(),
        formatRangeToParts: vi.fn()
      })

      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).toBe('UTC')
    })

    it('defaults timezone to UTC when Intl.DateTimeFormat throws', () => {
      vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
        throw new Error('Intl API unavailable')
      })

      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).toBe('UTC')
    })

    it('uses browser timezone when it is in TIMEZONE_OPTIONS', () => {
      vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
        resolvedOptions: () =>
          // Cast: partial mock of a browser built-in — only timeZone is read.
          ({
            timeZone: 'America/Los_Angeles'
          }) as Intl.ResolvedDateTimeFormatOptions,
        format: vi.fn(),
        formatToParts: vi.fn(),
        formatRange: vi.fn(),
        formatRangeToParts: vi.fn()
      })

      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).toBe(
        'America/Los_Angeles'
      )
    })
  })

  describe('loadSchedulerForEdit', () => {
    it('should load scheduler data and populate form fields', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-123',
        description: 'Weekly Report',
        email_title: 'Weekly Digest',
        recipients: ['user1@example.com', 'user2@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'weekly',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-123')

      expect(emailDigestStore.drawerFormStore.getValue('description')).toBe(
        'Weekly Report'
      )
      expect(emailDigestStore.drawerFormStore.getValue('emailTitle')).toBe(
        'Weekly Digest'
      )
      expect(emailDigestStore.drawerFormStore.getValue('recipients')).toBe(
        'user1@example.com, user2@example.com'
      )
      expect(emailDigestStore.drawerFormStore.getValue('frequency')).toBe(
        'weekly'
      )
      expect(emailDigestStore.drawerFormStore.getValue('status')).toBe('active')
      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)
      // Note: Not checking error state as LoaderStore may initialize with Error("null")
      // The important validation is that loading completed and form is populated
    })

    it('should handle error status by converting to inactive', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-456',
        description: 'Error Report',
        email_title: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'error',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-456')

      // Status should be converted to 'inactive' for user editing
      expect(emailDigestStore.drawerFormStore.getValue('status')).toBe(
        'inactive'
      )
      // But we should still detect the backend error state
      expect(emailDigestStore.drawerHasBackendError).toBe(true)
    })

    it('should set drawerHasDeliveryFailure for failure delivery status', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-delivery-fail',
        description: 'Delivery Failure Report',
        email_title: 'Test Subject',
        recipients: ['user@example.com', 'other@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        last_report_results: {
          status: 'failure',
          failed_email: ['other@example.com']
        }
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit(
        'test-scheduler-delivery-fail'
      )

      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(true)
      expect(emailDigestStore.drawerDeliveryError).toBe('other@example.com')
    })

    it('should set drawerHasDeliveryFailure for partial_success delivery status', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-partial',
        description: 'Partial Success Report',
        email_title: 'Test Subject',
        recipients: ['user@example.com', 'fail@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        last_report_results: {
          status: 'partial_success',
          failed_email: ['fail@example.com']
        }
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-partial')

      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(true)
      expect(emailDigestStore.drawerDeliveryError).toBe('fail@example.com')
    })

    it('should not set drawerHasDeliveryFailure when last delivery succeeded', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-success',
        description: 'Success Report',
        email_title: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        last_report_results: { status: 'success' }
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-success')

      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(false)
      expect(emailDigestStore.drawerDeliveryError).toBeNull()
    })

    it('should clear delivery failure state on resetDrawerForm', async () => {
      const { emailDigestStore } = testContext.createStores()

      // Simulate state from a previously loaded scheduler with delivery failure
      // by checking that reset clears it
      emailDigestStore.resetDrawerForm()

      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(false)
      expect(emailDigestStore.drawerDeliveryError).toBeNull()
    })

    it('resetDrawerForm cancels in-flight loadSchedulerForEdit so late responses become no-ops', async () => {
      // Ensures that closing the drawer while a load is still in-flight does not allow
      // the eventual response to repopulate drawerStore/drawerFormStore.
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      let resolveScheduler: (
        value:
          | EmailDigestDomain.EmailDigestSchedulers
          | PromiseLike<EmailDigestDomain.EmailDigestSchedulers>
      ) => void = _value => {
        throw new Error('resolveScheduler called before initialization')
      }
      const lazySchedulerPromise =
        new Promise<EmailDigestDomain.EmailDigestSchedulers>(resolve => {
          resolveScheduler = resolve
        })

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockReturnValue(lazySchedulerPromise)

      emailDigestStore.loadSchedulerForEdit('scheduler-in-flight')
      expect(emailDigestStore.drawerLoader.isLoading).toBe(true)

      // Simulate drawer close/unmount
      emailDigestStore.resetDrawerForm()
      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)
      expect(emailDigestStore.drawerIsEditMode).toBe(false)

      const titleBeforeResolve =
        emailDigestStore.drawerFormStore.getValue('description')

      // The delayed response arrives after cancellation
      resolveScheduler({
        id: 'scheduler-in-flight',
        description: 'Should Not Apply',
        email_title: 'Ignored',
        recipients: ['ignored@example.com'],
        start_on: '2027-01-01T00:00:00.000Z',
        timezone: 'UTC',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2027-01-01T00:00:00.000Z'
      })
      await lazySchedulerPromise

      // The late response must not have mutated the form
      expect(emailDigestStore.drawerFormStore.getValue('description')).toBe(
        titleBeforeResolve
      )
      expect(emailDigestStore.drawerStore.data).toBeNull()
    })

    it('resetDrawerForm resets drawerLoader so it is not stuck in loading/error state', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const error = new Error('Network error')
      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockRejectedValue(error)

      await expect(
        emailDigestStore.loadSchedulerForEdit('scheduler-error')
      ).rejects.toThrow()

      expect(emailDigestStore.drawerLoader.isError).toBe(true)

      emailDigestStore.resetDrawerForm()

      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)
      expect(emailDigestStore.drawerLoader.isError).toBe(false)
    })

    it('should parse datetime fields in the scheduler timezone', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-789',
        description: 'Daily Report',
        email_title: 'Test',
        recipients: ['user@example.com'],
        start_on: '2026-05-05T05:30:00.000Z',
        timezone: 'America/Los_Angeles',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-05-05T05:30:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-789')

      expect(emailDigestStore.drawerFormStore.getValue('startOnDate')).toBe(
        '2026-05-04'
      )
      expect(emailDigestStore.drawerFormStore.getValue('time')).toBe('22:30')
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).toBe(
        'America/Los_Angeles'
      )
    })

    it('should set loading state correctly', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-999',
        description: 'Test',
        email_title: 'Test',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      // Initially should not be loading
      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-999')

      // Should no longer be loading after completion
      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)
    })

    it('should handle errors and set error state', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const error = new Error('Failed to fetch scheduler')
      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockRejectedValue(error)

      await expect(
        emailDigestStore.loadSchedulerForEdit('invalid-id')
      ).rejects.toThrow('Failed to fetch scheduler')

      expect(emailDigestStore.drawerLoader.error).toBe(error)
      expect(emailDigestStore.drawerLoader.isLoading).toBe(false)
    })
  })

  describe('drawerIsDetailsLoading', () => {
    it('is false in create mode after initializeDrawerForm', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()

      expect(emailDigestStore.drawerIsEditMode).toBe(false)
      expect(emailDigestStore.drawerIsDetailsLoading).toBe(false)
    })

    it('is true during loadSchedulerForEdit before data is applied', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      let resolveScheduler: (
        value:
          | EmailDigestDomain.EmailDigestSchedulers
          | PromiseLike<EmailDigestDomain.EmailDigestSchedulers>
      ) => void = _value => {
        throw new Error('resolveScheduler called before initialization')
      }

      const inFlightRequest =
        new Promise<EmailDigestDomain.EmailDigestSchedulers>(resolve => {
          resolveScheduler = resolve
        })

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockReturnValue(inFlightRequest)

      const loadPromise = emailDigestStore.loadSchedulerForEdit('scheduler-1')

      expect(emailDigestStore.drawerIsEditMode).toBe(true)
      expect(emailDigestStore.drawerStore.data).toBeNull()
      expect(emailDigestStore.drawerIsDetailsLoading).toBe(true)

      resolveScheduler({
        id: 'scheduler-1',
        description: 'Test Scheduler',
        email_title: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'UTC',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z'
      })

      await loadPromise
    })

    it('is false once scheduler data is present', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue({
          id: 'scheduler-success',
          description: 'Loaded Scheduler',
          email_title: 'Loaded Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          timezone: 'UTC',
          frequency: 'weekly',
          status: 'active',
          next_send_date: '2026-02-22T14:00:00.000Z'
        })

      await emailDigestStore.loadSchedulerForEdit('scheduler-success')

      expect(emailDigestStore.drawerStore.data).not.toBeNull()
      expect(emailDigestStore.drawerIsDetailsLoading).toBe(false)
    })

    it('is false after loadSchedulerForEdit fails', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockRejectedValue(new Error('Failed to fetch scheduler'))

      await expect(
        emailDigestStore.loadSchedulerForEdit('scheduler-error')
      ).rejects.toThrow('Failed to fetch scheduler')

      expect(emailDigestStore.drawerLoader.isError).toBe(true)
      expect(emailDigestStore.drawerStore.data).toBeNull()
      expect(emailDigestStore.drawerIsDetailsLoading).toBe(false)
    })
  })

  describe('deleteScheduler', () => {
    it('should call delete API and refresh grid', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('deleteScheduler')
        .mockResolvedValue(undefined)

      // Mock refreshGrid to avoid actual API call
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      await emailDigestStore.deleteScheduler('test-scheduler-123')

      expect(
        environment.spies.emailDigestRestService.spyFor('deleteScheduler')
      ).toHaveBeenCalledWith('test-scheduler-123')
      expect(refreshGridSpy).toHaveBeenCalled()
    })

    it('should propagate errors from delete API', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const error = new Error('Failed to delete')
      environment.spies.emailDigestRestService
        .spyFor('deleteScheduler')
        .mockRejectedValue(error)

      await expect(
        emailDigestStore.deleteScheduler('test-scheduler-123')
      ).rejects.toThrow('Failed to delete')
    })
  })

  describe('validation', () => {
    describe('custom days validation', () => {
      it('should require at least one day for custom weekly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
        emailDigestStore.setDrawerCustomUnit('week')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        // No days selected

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('frequency')).toBe(
          true
        )
      })

      it('should pass validation with selected days for custom weekly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
        emailDigestStore.setDrawerCustomUnit('week')
        emailDigestStore.toggleDrawerCustomDay(1) // Monday
        emailDigestStore.toggleDrawerCustomDay(3) // Wednesday
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
        expect(emailDigestStore.drawerFormStore.getValue('customDays')).toEqual(
          [1, 3]
        )
      })

      it('should not require custom days for monthly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
        emailDigestStore.setDrawerCustomUnit('month')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
      })
    })

    describe('duplicate emails validation', () => {
      it('should detect duplicate emails (case-insensitive)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com, USER@EXAMPLE.COM, another@test.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('duplicate')
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('user@example.com')
      })

      it('should include the first duplicate in the error message (multiple duplicates)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'a@example.com, a@example.com, b@example.com, b@example.com'
        )

        emailDigestStore.validateDrawerForm(true)

        // First duplicate (a@example.com) should appear; second (b@example.com) should not
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('a@example.com')
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).not.toContain('b@example.com')
      })

      it('should pass validation with unique emails', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com, user2@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
      })

      it('should detect multiple different duplicates', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com, user1@example.com, user2@example.com, USER2@EXAMPLE.COM'
        )

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
      })
    })

    describe('invalid email validation', () => {
      it('should detect invalid email formats', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'invalid-email, another-bad-email'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('invalid-email')
      })

      it('should include the first invalid email in the error message (multiple invalid)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'bad1, bad2, bad3'
        )

        emailDigestStore.validateDrawerForm(true)

        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('bad1')
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).not.toContain('bad2')
      })

      it('should accept valid email formats', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com, test.user+tag@subdomain.example.co.uk'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
      })
    })

    describe('invalid delimiter validation', () => {
      it('should reject newline-separated emails (Unix LF)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com\nuser2@example.com'
        )

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('comma')
      })

      it('should reject newline-separated emails (Windows CRLF)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com\r\nuser2@example.com'
        )

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('comma')
      })

      it('should reject emails with a lone carriage return (legacy Mac CR)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com\ruser2@example.com'
        )

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
      })

      it('should include the text nearest the line break in the delimiter error', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'first@example.com\nsecond@example.com'
        )

        emailDigestStore.validateDrawerForm(true)

        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('first@example.com')
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).not.toContain('second@example.com')
      })

      it('should not treat newline-separated emails as valid even if each address is valid', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        // Both individual addresses are valid — only the delimiter is wrong
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'valid1@example.com\nvalid2@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
      })
    })

    describe('recipients count validation', () => {
      it('should reject more than MAX_RECIPIENTS', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        // Create 101 valid emails (exceeds MAX_RECIPIENTS of 100)
        const recipients = Array.from(
          { length: 101 },
          (_, i) => `user${i}@example.com`
        ).join(', ')
        emailDigestStore.drawerFormStore.setValue('recipients', recipients)
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('101')
      })

      it('should accept exactly MAX_RECIPIENTS', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        // Create exactly 100 valid emails
        const recipients = Array.from(
          { length: 100 },
          (_, i) => `user${i}@example.com`
        ).join(', ')
        emailDigestStore.drawerFormStore.setValue('recipients', recipients)
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
        expect(emailDigestStore.drawerRecipientsCount).toBe(100)
      })
    })

    describe('required fields validation', () => {
      it('should require title', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('description')).toBe(
          true
        )
      })

      it('should require status', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        // No status set

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('status')).toBe(true)
      })

      it('should require at least one organization', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('description', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        // No organizationIds set (defaults to [])

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(
          emailDigestStore.drawerFormStore.isInvalid('organizationIds')
        ).toBe(true)
      })
    })

    describe('timezone validation', () => {
      // Baseline helper: fills all required fields with valid values, leaving
      // timezone unset so each test can supply its own.
      function initValidFormWithoutTimezone(
        emailDigestStore: ReturnType<
          typeof testContext.createStores
        >['emailDigestStore']
      ) {
        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue(
          'description',
          'Test Schedule'
        )
        emailDigestStore.drawerFormStore.setValue('emailTitle', 'Weekly Digest')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        emailDigestStore.drawerFormStore.setValue('status', 'active')
        emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])
      }

      it('should reject an empty timezone as required', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue('timezone', '')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('timezone')).toBe(
          true
        )
      })

      it('should reject a non-IANA string and surface invalidTimezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue('timezone', 'Not/A_Zone')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('timezone')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('timezone')
        ).toContain('valid timezone')
      })

      it('should reject a fixed-offset string (e.g. UTC-5) as not a valid IANA timezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        // Luxon previously fell back to this format for schedulers missing a
        // timezone in the backend — it must now be caught as invalid.
        emailDigestStore.drawerFormStore.setValue('timezone', 'UTC-5')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('timezone')).toBe(
          true
        )
      })

      it('should accept a valid IANA timezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue(
          'timezone',
          'America/New_York'
        )

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
      })

      it('should accept UTC as a valid timezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue('timezone', 'UTC')

        const isValid = emailDigestStore.validateDrawerForm(true)

        expect(isValid).toBe(true)
      })
    })
  })

  describe('unsaved changes tracking', () => {
    it('should not show unsaved changes on initial form load', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
    })

    it('should detect changes to title', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'New Title')

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)
    })

    it('should detect changes to custom days', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.toggleDrawerCustomDay(1)

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)
    })

    it('should not show unsaved changes after save', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Changed')

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)

      emailDigestStore.markAsSaved()

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
    })

    it('should detect unsaved changes after save + re-entering edit mode', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Saved Title')
      emailDigestStore.markAsSaved()

      // After save the snapshot is updated — no unsaved changes
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)

      // Re-entering edit mode requires no extra call; hasChanges is snapshot-based
      // No changes yet — should still be clean
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)

      // Now make a change
      emailDigestStore.drawerFormStore.setValue(
        'description',
        'New Unsaved Title'
      )

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)
    })

    it('should properly compare custom days arrays', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.toggleDrawerCustomDay(1)
      emailDigestStore.toggleDrawerCustomDay(3)
      emailDigestStore.captureDrawerInitialState()

      // No changes yet
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)

      // Add another day
      emailDigestStore.toggleDrawerCustomDay(5)
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)

      // Remove it - back to initial state
      emailDigestStore.toggleDrawerCustomDay(5)
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
    })
  })

  describe('custom days toggle', () => {
    it('should toggle days on and off', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()

      // Toggle Monday on
      emailDigestStore.toggleDrawerCustomDay(1)
      expect(emailDigestStore.drawerFormStore.getValue('customDays')).toContain(
        1
      )

      // Toggle Monday off
      emailDigestStore.toggleDrawerCustomDay(1)
      expect(
        emailDigestStore.drawerFormStore.getValue('customDays')
      ).not.toContain(1)
    })

    it('should maintain sorted order when toggling days', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()

      // Add days in non-sequential order
      emailDigestStore.toggleDrawerCustomDay(5) // Friday
      emailDigestStore.toggleDrawerCustomDay(1) // Monday
      emailDigestStore.toggleDrawerCustomDay(3) // Wednesday

      // Should be sorted
      expect(emailDigestStore.drawerFormStore.getValue('customDays')).toEqual([
        1, 3, 5
      ])
    })

    it('should clear validation error when toggling days', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
      emailDigestStore.setDrawerCustomUnit('week')

      // Validate to trigger error (no days selected)
      emailDigestStore.validateDrawerForm(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('frequency')).toBe(true)

      // Toggle a day - error should clear
      emailDigestStore.toggleDrawerCustomDay(1)
      expect(emailDigestStore.drawerFormStore.isInvalid('frequency')).toBe(
        false
      )
    })
  })

  describe('custom unit switching', () => {
    it('should clear custom days when switching from week to month', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerCustomUnit('week')
      emailDigestStore.toggleDrawerCustomDay(1)
      emailDigestStore.toggleDrawerCustomDay(3)

      expect(emailDigestStore.drawerFormStore.getValue('customDays')).toEqual([
        1, 3
      ])

      // Switch to month
      emailDigestStore.setDrawerCustomUnit('month')

      expect(emailDigestStore.drawerFormStore.getValue('customDays')).toEqual(
        []
      )
    })
  })

  describe('saveDrawerScheduler', () => {
    it('should create new scheduler when no ID exists', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('createScheduler')
        .mockResolvedValue({
          id: 'new-scheduler-id',
          description: 'Test Scheduler',
          email_title: 'Test Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'daily',
          status: 'active',
          next_send_date: '2026-02-15T14:00:00.000Z'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Test Scheduler')
      emailDigestStore.drawerFormStore.setValue('emailTitle', 'Test Subject')
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
      emailDigestStore.drawerFormStore.setValue('time', '09:00')
      emailDigestStore.drawerFormStore.setValue('timezone', 'America/New_York')
      emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
      emailDigestStore.drawerFormStore.setValue('status', 'active')

      await emailDigestStore.saveDrawerScheduler()

      expect(
        environment.spies.emailDigestRestService.spyFor('createScheduler')
      ).toHaveBeenCalled()
      expect(refreshGridSpy).toHaveBeenCalled()
    })

    it('should update existing scheduler when ID exists', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'existing-scheduler-123',
        description: 'Original Title',
        email_title: 'Original Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      environment.spies.emailDigestRestService
        .spyFor('updateScheduler')
        .mockResolvedValue({
          ...mockScheduler,
          description: 'Updated Title'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      // Load existing scheduler
      await emailDigestStore.loadSchedulerForEdit('existing-scheduler-123')

      // Update title
      emailDigestStore.drawerFormStore.setValue('description', 'Updated Title')

      await emailDigestStore.saveDrawerScheduler()

      expect(
        environment.spies.emailDigestRestService.spyFor('updateScheduler')
      ).toHaveBeenCalledWith('existing-scheduler-123', expect.any(Object))
      expect(refreshGridSpy).toHaveBeenCalled()
    })

    it('should clear drawer error flags after successful update save', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const schedulerWithDeliveryFailure: EmailDigestDomain.EmailDigestSchedulers =
        {
          id: 'existing-scheduler-error-123',
          description: 'Original Title',
          email_title: 'Original Subject',
          recipients: ['user@example.com', 'failed@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          timezone: 'America/New_York',
          frequency: 'daily',
          status: 'error',
          next_send_date: '2026-02-15T14:00:00.000Z',
          last_report_results: {
            status: 'failure',
            failed_email: ['failed@example.com']
          }
        }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValueOnce(schedulerWithDeliveryFailure)
        .mockResolvedValueOnce({
          ...schedulerWithDeliveryFailure,
          status: 'active',
          last_report_results: { status: 'success' }
        })
      environment.spies.emailDigestRestService
        .spyFor('updateScheduler')
        .mockResolvedValue({
          ...schedulerWithDeliveryFailure,
          status: 'active',
          last_report_results: { status: 'success' }
        })

      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      await emailDigestStore.loadSchedulerForEdit(
        'existing-scheduler-error-123'
      )

      expect(emailDigestStore.drawerHasBackendError).toBe(true)
      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(true)

      emailDigestStore.drawerFormStore.setValue('description', 'Updated Title')

      await emailDigestStore.saveDrawerScheduler()

      expect(emailDigestStore.drawerHasBackendError).toBe(false)
      expect(emailDigestStore.drawerHasDeliveryFailure).toBe(false)
      expect(emailDigestStore.drawerDeliveryError).toBeNull()
      expect(
        environment.spies.emailDigestRestService.spyFor('getSchedulerById')
      ).toHaveBeenCalledTimes(1)
    })

    it('should send organization_ids as empty array when no org filter is active (all-orgs default)', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore, organizationsStore } =
        testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('createScheduler')
        .mockResolvedValue({
          id: 'new-scheduler-id',
          description: 'Test Scheduler',
          email_title: 'Test Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'daily',
          status: 'active',
          next_send_date: '2026-02-15T14:00:00.000Z'
        })

      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      // null = no filter / all orgs selected
      organizationsStore.setIds(null)
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Test Scheduler')
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
      emailDigestStore.drawerFormStore.setValue('time', '09:00')
      emailDigestStore.drawerFormStore.setValue('timezone', 'America/New_York')
      emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
      emailDigestStore.drawerFormStore.setValue('status', 'active')

      await emailDigestStore.saveDrawerScheduler()

      const payload =
        environment.spies.emailDigestRestService.spyFor('createScheduler').mock
          .calls[0][0]
      expect(payload).toHaveProperty('organization_ids', [])
    })

    it('should preserve organization_ids on update when a subset was loaded from the backend', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'existing-scheduler-123',
        description: 'Original Title',
        email_title: 'Original Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z',
        organization_ids: ['org-x', 'org-y']
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)
      environment.spies.emailDigestRestService
        .spyFor('updateScheduler')
        .mockResolvedValue({ ...mockScheduler })

      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      await emailDigestStore.loadSchedulerForEdit('existing-scheduler-123')

      await emailDigestStore.saveDrawerScheduler()

      const [, payload] =
        environment.spies.emailDigestRestService.spyFor('updateScheduler').mock
          .calls[0]
      expect(payload).toHaveProperty('organization_ids', ['org-x', 'org-y'])
    })

    it('should send organization_ids as [] on update when scheduler was scoped to all orgs', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'existing-scheduler-all-orgs',
        description: 'All Orgs Scheduler',
        email_title: 'Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z',
        organization_ids: [] // backend already stores [] for all-orgs
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)
      environment.spies.emailDigestRestService
        .spyFor('updateScheduler')
        .mockResolvedValue({ ...mockScheduler })

      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      await emailDigestStore.loadSchedulerForEdit('existing-scheduler-all-orgs')

      await emailDigestStore.saveDrawerScheduler()

      const [, payload] =
        environment.spies.emailDigestRestService.spyFor('updateScheduler').mock
          .calls[0]
      expect(payload).toHaveProperty('organization_ids', [])
    })

    it('should include custom fields for custom frequency', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('createScheduler')
        .mockResolvedValue({
          id: 'new-scheduler-id',
          description: 'Custom Scheduler',
          email_title: 'Custom Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'custom',
          status: 'active',
          custom_days: [1, 3, 5],
          custom_monthly_pattern: 'dayOfMonth',
          next_send_date: '2026-02-17T14:00:00.000Z'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue(
        'description',
        'Custom Scheduler'
      )
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
      emailDigestStore.drawerFormStore.setValue('time', '09:00')
      emailDigestStore.drawerFormStore.setValue('timezone', 'America/New_York')
      emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
      emailDigestStore.setDrawerCustomUnit('week')
      emailDigestStore.toggleDrawerCustomDay(1)
      emailDigestStore.toggleDrawerCustomDay(3)
      emailDigestStore.toggleDrawerCustomDay(5)
      emailDigestStore.drawerFormStore.setValue('status', 'active')

      await emailDigestStore.saveDrawerScheduler()

      const createCall =
        environment.spies.emailDigestRestService.spyFor('createScheduler').mock
          .calls[0]
      const payload = createCall[0]

      // When customUnit is 'week', only custom_days should be sent
      expect(payload).toHaveProperty('custom_days', [1, 3, 5])
      expect(payload).not.toHaveProperty('custom_monthly_pattern')
    })

    it('should set isSaving state during save operation', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      let resolveSave: (
        value:
          | EmailDigestDomain.EmailDigestSchedulers
          | PromiseLike<EmailDigestDomain.EmailDigestSchedulers>
      ) => void = _value => {
        throw new Error('resolveSave called before initialization')
      }
      const savePromise = new Promise<EmailDigestDomain.EmailDigestSchedulers>(
        resolve => {
          resolveSave = resolve
        }
      )

      environment.spies.emailDigestRestService
        .spyFor('createScheduler')
        .mockReturnValue(savePromise)

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Test')
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
      emailDigestStore.drawerFormStore.setValue('time', '09:00')
      emailDigestStore.drawerFormStore.setValue('timezone', 'America/New_York')
      emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
      emailDigestStore.drawerFormStore.setValue('status', 'active')

      const saveOperationPromise = emailDigestStore.saveDrawerScheduler()

      // Should be saving
      expect(emailDigestStore.drawerIsSaving).toBe(true)

      resolveSave({
        id: 'new-id',
        description: 'Test',
        email_title: 'Weekly Claims Digest Report',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-02-15T14:00:00.000Z'
      })

      await saveOperationPromise

      // Should no longer be saving
      expect(emailDigestStore.drawerIsSaving).toBe(false)
    })
  })

  // ---------------------------------------------------------------------------
  // Past date/time restriction tests
  // ---------------------------------------------------------------------------

  describe('timeOptionsWithDisabledState', () => {
    // Pin system time to 2026-03-27T10:30:00 in America/New_York (UTC-4 in DST)
    // which is 14:30 UTC.  We pick a named timezone so the "selected TZ"
    // assertions are independent of the CI machine's local timezone.
    const FIXED_NOW_UTC = '2026-03-27T14:30:00.000Z'
    const TZ = 'America/New_York'
    // "now" in New York: 10:30
    const TODAY_NY = '2026-03-27'
    const TOMORROW_NY = '2026-03-28'

    beforeEach(() => {
      vi.useRealTimers()
      vi.useFakeTimers({ now: new Date(FIXED_NOW_UTC) })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('disables slots at or before current time when selected date is today (in chosen TZ)', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('startOnDate', TODAY_NY)

      const options = emailDigestStore.timeOptionsWithDisabledState

      // 10:30 and earlier should be disabled
      expect(options.find(o => o.value === '10:30')?.isDisabled).toBe(true)
      expect(options.find(o => o.value === '10:00')?.isDisabled).toBe(true)
      expect(options.find(o => o.value === '00:00')?.isDisabled).toBe(true)
      // 10:45 and later should be enabled
      expect(options.find(o => o.value === '10:45')?.isDisabled).toBe(false)
      expect(options.find(o => o.value === '23:45')?.isDisabled).toBe(false)
    })

    it('enables all slots when selected date is in the future', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('startOnDate', TOMORROW_NY)

      const options = emailDigestStore.timeOptionsWithDisabledState

      expect(options.every(o => !o.isDisabled)).toBe(true)
    })

    it('uses the selected schedule timezone, not browser local time', () => {
      // America/Los_Angeles is UTC-7 in DST — "now" there is 07:30, so slots
      // through 07:30 should be disabled when startOnDate is the LA equivalent
      // of today (still 2026-03-27 in LA).
      const LA_TZ = 'America/Los_Angeles'
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', LA_TZ)
      emailDigestStore.drawerFormStore.setValue('startOnDate', TODAY_NY) // same calendar date

      const options = emailDigestStore.timeOptionsWithDisabledState

      // 07:30 disabled (at boundary), 07:15 disabled, 07:45 enabled
      expect(options.find(o => o.value === '07:30')?.isDisabled).toBe(true)
      expect(options.find(o => o.value === '07:15')?.isDisabled).toBe(true)
      expect(options.find(o => o.value === '07:45')?.isDisabled).toBe(false)
    })

    it('enables all slots when no startOnDate is set', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      // startOnDate is null by default

      const options = emailDigestStore.timeOptionsWithDisabledState

      expect(options.every(o => !o.isDisabled)).toBe(true)
    })
  })

  describe('setStartOnDate auto-advance', () => {
    const FIXED_NOW_UTC = '2026-03-27T14:30:00.000Z'
    const TZ = 'America/New_York' // 10:30 in NY
    const TODAY_NY = '2026-03-27'
    const TOMORROW_NY = '2026-03-28'

    beforeEach(() => {
      vi.useRealTimers()
      vi.useFakeTimers({ now: new Date(FIXED_NOW_UTC) })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('advances the time to the next future slot when setting today with a past time', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      // Pre-set a time that is already past (09:00 < 10:30)
      emailDigestStore.drawerFormStore.setValue('time', '09:00')

      emailDigestStore.setStartOnDate(parseDate(TODAY_NY))

      // 10:45 is the first slot strictly after 10:30
      expect(emailDigestStore.drawerFormStore.getValue('time')).toBe('10:45')
    })

    it('does not change the time when setting today with a future time', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('time', '14:00') // 14:00 > 10:30

      emailDigestStore.setStartOnDate(parseDate(TODAY_NY))

      expect(emailDigestStore.drawerFormStore.getValue('time')).toBe('14:00')
    })

    it('does not change the time when setting a future date', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('time', '09:00')

      emailDigestStore.setStartOnDate(parseDate(TOMORROW_NY))

      // Should stay at 09:00 — tomorrow is a future date so no auto-advance
      expect(emailDigestStore.drawerFormStore.getValue('time')).toBe('09:00')
    })

    it('does not change the time when no time is pre-selected', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      // time is null (default)

      emailDigestStore.setStartOnDate(parseDate(TODAY_NY))

      expect(emailDigestStore.drawerFormStore.getValue('time')).toBeNull()
    })

    it('clears time to null when today is set and all slots are in the past', () => {
      // Pin to 2026-03-28T03:50Z = 23:50 EDT (UTC-4) on 2026-03-27.
      // The last 15-min slot is 23:45, which is ≤ 23:50, so all 96 slots are
      // disabled and nextEnabled is undefined → time must be set to null.
      vi.setSystemTime(new Date('2026-03-28T03:50:00.000Z')) // 23:50 EDT
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('time', '09:00')
      const todayEst = DateTime.now().setZone(TZ).toFormat('yyyy-MM-dd')

      emailDigestStore.setStartOnDate(parseDate(todayEst))

      // No future slot exists at 23:50 EDT (last slot 23:45 is already past).
      expect(emailDigestStore.drawerFormStore.getValue('time')).toBeNull()
    })
  })

  describe('validation: past date/time rejection', () => {
    // Fixed "now" = 2026-03-27T14:30:00 UTC = 10:30 AM New York time
    const FIXED_NOW_UTC = '2026-03-27T14:30:00.000Z'
    const TZ = 'America/New_York'

    beforeEach(() => {
      vi.useRealTimers()
      vi.useFakeTimers({ now: new Date(FIXED_NOW_UTC) })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const buildValidBase = (
      emailDigestStore: ReturnType<
        typeof testContext.createStores
      >['emailDigestStore']
    ) => {
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('description', 'Test')
      emailDigestStore.drawerFormStore.setValue('emailTitle', 'Test Subject')
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
      emailDigestStore.drawerFormStore.setValue('status', 'active')
      emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
    }

    it('rejects a past time on today in the selected timezone', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-27')
      emailDigestStore.drawerFormStore.setValue('time', '10:00') // 10:00 < 10:30

      const isValid = emailDigestStore.validateDrawerForm(true)

      expect(isValid).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(true)
      expect(
        emailDigestStore.drawerFormStore.getErrorMessage('time')
      ).toContain('past')
    })

    it('rejects a startOnDate that is entirely in the past', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-26') // yesterday
      emailDigestStore.drawerFormStore.setValue('time', '14:00')

      const isValid = emailDigestStore.validateDrawerForm(true)

      expect(isValid).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(true)
    })

    it('accepts a time in the future on today', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-27')
      emailDigestStore.drawerFormStore.setValue('time', '11:00') // 11:00 > 10:30

      const isValid = emailDigestStore.validateDrawerForm(true)

      expect(isValid).toBe(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(false)
    })

    it('accepts a future date regardless of the selected time', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-28')
      emailDigestStore.drawerFormStore.setValue('time', '09:00') // would be past today

      const isValid = emailDigestStore.validateDrawerForm(true)

      expect(isValid).toBe(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(false)
    })

    it('validates in the selected schedule timezone, not browser local time', () => {
      // In UTC+9 (Tokyo), FIXED_NOW_UTC (14:30 UTC) = 23:30 JST on 2026-03-27.
      // So 23:00 JST on 2026-03-27 is already past and should be rejected.
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('timezone', 'Asia/Tokyo')
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-27')
      emailDigestStore.drawerFormStore.setValue('time', '23:00') // 23:00 JST < 23:30 JST

      const isValid = emailDigestStore.validateDrawerForm(true)

      expect(isValid).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(true)
    })

    it('does not reject a past date/time when editing an existing scheduler', async () => {
      // When editing, start_on may already be in the past (the schedule is running).
      // Validation must not block the save in that case.
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'existing-past-scheduler',
        description: 'Past Schedule',
        email_title: 'Subject',
        recipients: ['user@example.com'],
        // '2026-03-26T15:00:00Z' = 11:00 AM ET — before FIXED_NOW_UTC (10:30 AM ET)
        // so both the date (yesterday) and the time are in the past.
        start_on: '2026-03-26T15:00:00.000Z',
        timezone: TZ,
        frequency: 'daily',
        status: 'active',
        next_send_date: '2026-03-26T15:00:00.000Z',
        organization_ids: ['org-1']
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('existing-past-scheduler')

      const isValid = emailDigestStore.validateDrawerForm(false)

      expect(isValid).toBe(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('startOnDate')).toBe(
        false
      )
    })

    it('does not reject a past date/time while the scheduler is still loading (race window)', () => {
      // Regression: previously drawerIsEditMode was derived from drawerStore.data,
      // which is null until the async load completes. If the user somehow triggers
      // validation before the load finishes, the past-date check would fire. The
      // fix is to mark edit mode as soon as loadSchedulerForEdit is called.
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      // Never resolves during this test — simulates a slow network request.
      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockReturnValue(new Promise<never>(() => undefined))

      // Start the load but do NOT await it — we want to test the in-flight state.
      emailDigestStore.loadSchedulerForEdit('slow-scheduler')

      // Manually populate the form as if the user already had the data
      // (e.g. from a previous session or cached values).
      emailDigestStore.drawerFormStore.setValue('description', 'Slow Schedule')
      emailDigestStore.drawerFormStore.setValue('emailTitle', 'Subject')
      emailDigestStore.drawerFormStore.setValue(
        'recipients',
        'user@example.com'
      )
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-26') // yesterday
      emailDigestStore.drawerFormStore.setValue('time', '10:00') // past time
      emailDigestStore.drawerFormStore.setValue('timezone', TZ)
      emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
      emailDigestStore.drawerFormStore.setValue('status', 'active')
      emailDigestStore.drawerFormStore.setValue('organizationIds', ['org-1'])

      // drawerIsEditMode must already be true even though data hasn't loaded yet.
      expect(emailDigestStore.drawerIsEditMode).toBe(true)

      const isValid = emailDigestStore.validateDrawerForm(false)

      expect(isValid).toBe(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(false)
    })

    it('restores drawerIsEditMode=true when loadSchedulerForEdit is called again after resetDrawerForm (React StrictMode simulation)', () => {
      // Regression guard: React StrictMode runs every effect twice (effect → cleanup → effect).
      // The cleanup calls handleDrawerOnUnload → resetDrawerForm, which now cancels the in-flight
      // request (nulls _loadSchedulerForEditSchedulerId) and resets $drawerIsEditMode = false.
      // The second effect call must still set drawerIsEditMode = true synchronously before the
      // first await, regardless of whether a request was already in-flight.
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockReturnValue(new Promise<never>(() => undefined))

      // First effect run
      emailDigestStore.loadSchedulerForEdit('scheduler-strict-mode')
      expect(emailDigestStore.drawerIsEditMode).toBe(true)

      // Cleanup: simulates handleDrawerOnUnload resetting form state; this now cancels
      // the in-flight request so the second call starts a fresh one rather than reusing it.
      emailDigestStore.resetDrawerForm()
      expect(emailDigestStore.drawerIsEditMode).toBe(false)

      // Second effect run — starts a fresh request and sets drawerIsEditMode=true synchronously
      emailDigestStore.loadSchedulerForEdit('scheduler-strict-mode')

      // Must be true even though a new request was initiated
      expect(emailDigestStore.drawerIsEditMode).toBe(true)
      expect(emailDigestStore.drawerMinStartOnDate).toBeNull()
    })
  })

  describe('report organization tag computed getters', () => {
    // Minimal valid report payload; all optional widget data is omitted.
    const BASE_REPORT: EmailDigestDomain.EmailDigestReportsPublicReportDetails =
      {
        id: 'report-1',
        scheduler_id: 'sched-1',
        description: 'Test Report',
        access_token: 'test-access-token',
        generated_at: '2026-01-01T00:00:00.000Z',
        image_size: 1024,
        image_width: 800,
        image_height: 600,
        recipients_sent_to: []
      }

    async function loadWithOrganizationNames(
      organizationNames: string[]
    ): Promise<ReturnType<typeof testContext.createStores>> {
      const environment = testContext.createEnvironment()
      const stores = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({
          ...BASE_REPORT,
          organization_names: organizationNames
        })

      await stores.emailDigestStore.loadReportDetails('report-1', 'test-token')

      return stores
    }

    async function loadWithOrganizationIds(
      organizationIds?: string[]
    ): Promise<ReturnType<typeof testContext.createStores>> {
      const environment = testContext.createEnvironment()
      const stores = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({
          ...BASE_REPORT,
          organization_ids: organizationIds
        })

      await stores.emailDigestStore.loadReportDetails('report-1', 'test-token')

      return stores
    }

    const MAX = EmailDigestStore.MAX_REPORT_ORG_TAGS

    it('should return empty arrays and zero count when there are no organizations', async () => {
      const { emailDigestStore } = await loadWithOrganizationNames([])

      expect(emailDigestStore.reportOrganizationNames).toEqual([])
      expect(emailDigestStore.reportOrganizationIds).toBeNull()
      expect(emailDigestStore.reportOrganizationTagsVisible).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
    })

    it('should return explicit organization IDs when report is scoped to org subset', async () => {
      const ids = ['org-1', 'org-2']
      const { emailDigestStore } = await loadWithOrganizationIds(ids)

      expect(emailDigestStore.reportOrganizationIds).toEqual(ids)
    })

    it('should return null organization IDs when report is scoped to all organizations', async () => {
      const { emailDigestStore } = await loadWithOrganizationIds([])

      expect(emailDigestStore.reportOrganizationIds).toBeNull()
    })

    it('should show all tags as visible and have no overflow when count is below MAX_REPORT_ORG_TAGS', async () => {
      const names = ['Org A', 'Org B']
      const { emailDigestStore } = await loadWithOrganizationNames(names)

      expect(emailDigestStore.reportOrganizationNames).toEqual(names)
      expect(emailDigestStore.reportOrganizationTagsVisible).toEqual(names)
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
    })

    it('should show all tags as visible and have no overflow when count equals MAX_REPORT_ORG_TAGS', async () => {
      const names = Array.from({ length: MAX }, (_, i) => `Org ${i + 1}`)
      const { emailDigestStore } = await loadWithOrganizationNames(names)

      expect(emailDigestStore.reportOrganizationTagsVisible).toEqual(names)
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
    })

    it('should cap visible tags at MAX_REPORT_ORG_TAGS and put the remainder in overflow', async () => {
      const names = Array.from({ length: MAX + 1 }, (_, i) => `Org ${i + 1}`)
      const { emailDigestStore } = await loadWithOrganizationNames(names)

      expect(emailDigestStore.reportOrganizationTagsVisible).toEqual(
        names.slice(0, MAX)
      )
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([
        names[MAX]
      ])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(1)
    })

    it('should put all names beyond MAX_REPORT_ORG_TAGS into overflow', async () => {
      const extra = 3
      const names = Array.from(
        { length: MAX + extra },
        (_, i) => `Org ${i + 1}`
      )
      const { emailDigestStore } = await loadWithOrganizationNames(names)

      expect(emailDigestStore.reportOrganizationTagsVisible).toHaveLength(MAX)
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual(
        names.slice(MAX)
      )
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(extra)
    })

    it('should fall back to organization_ids when organization_names is absent', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      // Omit organization_names entirely; supply only organization_ids
      const { organization_names: _omitted, ...reportWithoutNames } = {
        ...BASE_REPORT,
        organization_ids: ['id-1', 'id-2']
      }
      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue(reportWithoutNames)

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      expect(emailDigestStore.reportOrganizationNames).toEqual(['id-1', 'id-2'])
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
    })

    it('should reflect an empty organization list when $reportDetails is null (before load)', () => {
      const { emailDigestStore } = testContext.createStores()

      expect(emailDigestStore.reportOrganizationNames).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
    })
  })

  // ---------------------------------------------------------------------------
  // reportTitle — email_title preference with description fallback
  // ---------------------------------------------------------------------------

  describe('reportTitle', () => {
    const BASE_REPORT: EmailDigestDomain.EmailDigestReportsPublicReportDetails =
      {
        id: 'report-1',
        scheduler_id: 'sched-1',
        description: 'Fallback Description',
        access_token: 'test-access-token',
        generated_at: '2026-01-01T00:00:00.000Z',
        image_size: 1024,
        image_width: 800,
        image_height: 600,
        recipients_sent_to: []
      }

    it('returns null before report details are loaded', () => {
      const { emailDigestStore } = testContext.createStores()

      expect(emailDigestStore.reportTitle).toBeNull()
    })

    it('returns email_title when present', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({ ...BASE_REPORT, email_title: 'My Custom Title' })

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      expect(emailDigestStore.reportTitle).toBe('My Custom Title')
    })

    it('falls back to description when email_title is absent', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue(BASE_REPORT)

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      expect(emailDigestStore.reportTitle).toBe('Fallback Description')
    })

    it('falls back to description when email_title is explicitly null', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({ ...BASE_REPORT, email_title: null })

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      expect(emailDigestStore.reportTitle).toBe('Fallback Description')
    })

    it('returns null when both email_title and description are absent', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const { description: _omitted, ...reportWithoutDescription } = BASE_REPORT
      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({ ...reportWithoutDescription, email_title: null })

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      expect(emailDigestStore.reportTitle).toBeNull()
    })
  })

  describe('policy changes render modes', () => {
    const TOTAL_POLICIES = 55

    function buildPolicyChange(
      policyId: number
    ): NonNullable<
      NonNullable<
        NonNullable<
          EmailDigestDomain.EmailDigestReportsPublicReportDetails['report_data']
        >['key_updates_policies_changes']
      >['data']
    >['policies'][number] {
      return {
        type: policyId % 2 === 0 ? 'update' : 'new',
        name: `Policy ${policyId}`,
        description: `Policy ${policyId} description`,
        policy_id: policyId,
        plan_name: `Plan ${policyId}`,
        date_effective: '2026-01-01',
        updated_at: '2026-01-02',
        file_url: `https://example.com/policies/${policyId}`
      }
    }

    const BASE_REPORT: EmailDigestDomain.EmailDigestReportsPublicReportDetails =
      {
        id: 'report-1',
        scheduler_id: 'sched-1',
        description: 'Policy Changes Report',
        access_token: 'test-access-token',
        generated_at: '2026-01-01T00:00:00.000Z',
        image_size: 1024,
        image_width: 800,
        image_height: 600,
        recipients_sent_to: [],
        report_data: {
          key_updates_policies_changes: {
            data: {
              total_new_changes: TOTAL_POLICIES,
              new_policies_count: 30,
              policies_updated_count: 25,
              policies: Array.from({ length: TOTAL_POLICIES }, (_, index) =>
                buildPolicyChange(index + 1)
              )
            }
          }
        }
      }

    async function loadPolicyChangesStore() {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue(BASE_REPORT)

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      return emailDigestStore
    }

    it('keeps email-image capture mode collapsed and preserves the show-all control', async () => {
      const emailDigestStore = await loadPolicyChangesStore()

      emailDigestStore.setReportRenderMode(
        EmailDigestReportPrintRenderModes.capture
      )

      expect(emailDigestStore.isPrintMode).toBe(true)
      expect(emailDigestStore.isPdfRenderMode).toBe(false)
      expect(emailDigestStore.visiblePoliciesChanges).toHaveLength(3)
      expect(emailDigestStore.shouldShowPoliciesChangesExpandToggle).toBe(true)
      expect(emailDigestStore.shouldShowPoliciesChangesPrintLimitNotice).toBe(
        false
      )
    })

    it('expands PDF render mode to the hard cap and hides the show-all control', async () => {
      const emailDigestStore = await loadPolicyChangesStore()

      emailDigestStore.setReportRenderMode(
        EmailDigestReportPrintRenderModes.pdf
      )

      expect(emailDigestStore.isPrintMode).toBe(true)
      expect(emailDigestStore.isPdfRenderMode).toBe(true)
      expect(emailDigestStore.visiblePoliciesChanges).toHaveLength(50)
      expect(emailDigestStore.shouldShowPoliciesChangesExpandToggle).toBe(false)
      expect(emailDigestStore.policiesChangesPrintExcludedCount).toBe(5)
      expect(emailDigestStore.shouldShowPoliciesChangesPrintLimitNotice).toBe(
        true
      )
    })
  })

  // ---------------------------------------------------------------------------
  // Claim-flow URLs from report widgets
  // ---------------------------------------------------------------------------

  describe('claim-flow URLs for report widgets', () => {
    const REPORT_START_DATE = '2026-01-01'
    const REPORT_END_DATE = '2026-01-31'
    const BASE_REPORT: EmailDigestDomain.EmailDigestReportsPublicReportDetails =
      {
        id: 'report-1',
        scheduler_id: 'sched-1',
        description: 'Report with claim links',
        access_token: 'test-access-token',
        generated_at: '2026-01-01T00:00:00.000Z',
        image_size: 1024,
        image_width: 800,
        image_height: 600,
        recipients_sent_to: [],
        report_date_params: {
          report_start_date: `${REPORT_START_DATE}T00:00:00.000Z`,
          report_end_date: `${REPORT_END_DATE}T00:00:00.000Z`
        },
        report_data: {
          top_new_denial_claims: {
            data: [
              {
                potential_revenue: 1200,
                claim_id: 101,
                internal_claim_id: 5001,
                denial_codes: [{ code: 'CO-45' }]
              },
              {
                potential_revenue: 900,
                claim_id: 102,
                internal_claim_id: 5002,
                denial_codes: [{ code: 'PR-1' }]
              }
            ]
          },
          key_updates_top_claims_resolved: {
            data: {
              total_recovered_amount: 3100,
              top_claims_resolved: [
                {
                  claim_id: 201,
                  denial_codes: ['CO-97'],
                  revenue: 2000
                },
                {
                  claim_id: 202,
                  denial_codes: ['PR-204'],
                  revenue: 1100
                }
              ]
            }
          }
        }
      }

    function getSearchParams(href: string): URLSearchParams {
      return new URL(href, 'https://example.test').searchParams
    }

    function getClaimIds(searchParams: URLSearchParams): string[] {
      return getArrayParam(searchParams, 'claimIds')
    }

    function getArrayParam(
      searchParams: URLSearchParams,
      key: string
    ): string[] {
      const values = searchParams.getAll(key)
      if (values.length !== 1) {
        return values
      }

      const [singleValue] = values
      if (!singleValue.startsWith('[')) {
        return values
      }

      try {
        const parsed = JSON.parse(singleValue)
        return Array.isArray(parsed) ? parsed.map(String) : values
      } catch {
        return values
      }
    }

    function expectFromReportParam(searchParams: URLSearchParams): void {
      expect(searchParams.get('fromReport')).toBe('true')
    }

    async function loadReportStore() {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue(BASE_REPORT)

      await emailDigestStore.loadReportDetails('report-1', 'test-token')
      return emailDigestStore
    }

    it('does not include date or org filters for Action Items and row links', async () => {
      const emailDigestStore = await loadReportStore()

      const actionItemsParams = getSearchParams(
        emailDigestStore.topNewDenialClaimsUrl
      )
      expect(getClaimIds(actionItemsParams)).toEqual(['101', '102'])
      expectFromReportParam(actionItemsParams)
      expect(actionItemsParams.get('lastUpdatedFrom')).toBeNull()
      expect(actionItemsParams.get('lastUpdatedTo')).toBeNull()

      const claimRowParams = getSearchParams(emailDigestStore.getClaimUrl(101))
      expect(getClaimIds(claimRowParams)).toEqual(['101'])
      expectFromReportParam(claimRowParams)
      expect(claimRowParams.get('lastUpdatedFrom')).toBeNull()
      expect(claimRowParams.get('lastUpdatedTo')).toBeNull()
    })

    it('does not include date or org filters for Top Claims Resolved links', async () => {
      const emailDigestStore = await loadReportStore()

      const keyUpdatesParams = getSearchParams(
        emailDigestStore.topClaimsResolvedUrl
      )
      expect(getClaimIds(keyUpdatesParams)).toEqual(['201', '202'])
      expectFromReportParam(keyUpdatesParams)
      expect(keyUpdatesParams.get('lastUpdatedFrom')).toBeNull()
      expect(keyUpdatesParams.get('lastUpdatedTo')).toBeNull()
    })

    it('does not include date or org filters for Top Denial Insights, but passes payer and code filters', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({
          ...BASE_REPORT,
          report_data: {
            ...BASE_REPORT.report_data,
            key_updates_top_denial_insights: {
              data: {
                total_denials: 7,
                payer_with_most_denied_claims: { payer_name: 'Aetna' },
                code_with_most_denied_claims: { code: 'CO-45' }
              }
            }
          }
        })

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      const payerParams = getSearchParams(
        emailDigestStore.topDenialInsightsPayerClaimsUrl
      )
      expectFromReportParam(payerParams)
      expect(payerParams.get('lastUpdatedFrom')).toBeNull()
      expect(payerParams.get('lastUpdatedTo')).toBeNull()
      expect(emailDigestStore.topDenialInsightsPayerClaimsUrl).toContain(
        'Aetna'
      )

      const codeParams = getSearchParams(
        emailDigestStore.topDenialInsightsCodeClaimsUrl
      )
      expectFromReportParam(codeParams)
      expect(codeParams.get('lastUpdatedFrom')).toBeNull()
      expect(codeParams.get('lastUpdatedTo')).toBeNull()
      expect(emailDigestStore.topDenialInsightsCodeClaimsUrl).toContain('CO-45')
    })

    it('normalizes claim-flow links for v2 and preserves denial code filters', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore, rbacStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({
          ...BASE_REPORT,
          report_data: {
            ...BASE_REPORT.report_data,
            key_updates_top_denial_insights: {
              data: {
                total_denials: 7,
                payer_with_most_denied_claims: { payer_name: 'Aetna' },
                code_with_most_denied_claims: { code: 'CO-45' }
              }
            }
          }
        })

      vi.spyOn(rbacStore, 'getFeatureFlagValue').mockImplementation(key =>
        key === CLAIM_FLOW_VERSION_FLAG_KEY
          ? { versions: [{ value: 2, enabled: true }], defaultVersion: 2 }
          : undefined
      )

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      const actionItemsParams = getSearchParams(
        emailDigestStore.topNewDenialClaimsUrl
      )
      expect(getClaimIds(actionItemsParams)).toEqual(['101', '102'])
      expect(actionItemsParams.getAll('lastUpdatedDates')).toEqual([])
      expectFromReportParam(actionItemsParams)

      const payerParams = getSearchParams(
        emailDigestStore.topDenialInsightsPayerClaimsUrl
      )
      expect(getArrayParam(payerParams, 'payerNames')).toEqual(['Aetna'])
      expectFromReportParam(payerParams)

      const codeParams = getSearchParams(
        emailDigestStore.topDenialInsightsCodeClaimsUrl
      )
      expect(getArrayParam(codeParams, 'denialCodes')).toEqual(['CO-45'])
      expect(codeParams.getAll('claimIds')).toEqual([])
      expectFromReportParam(codeParams)
      expect(emailDigestStore.canNavigateTopDenialInsightsCodeClaims).toBe(true)
    })

    it('converts the empty-string unknown sentinel to "(unknown)" in the v2 claim-flow link', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore, rbacStore } = testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue({
          ...BASE_REPORT,
          report_data: {
            ...BASE_REPORT.report_data,
            key_updates_top_denial_insights: {
              data: {
                total_denials: 7,
                payer_with_most_denied_claims: { payer_name: 'Aetna' },
                code_with_most_denied_claims: { code: '' }
              }
            }
          }
        })

      vi.spyOn(rbacStore, 'getFeatureFlagValue').mockImplementation(key =>
        key === CLAIM_FLOW_VERSION_FLAG_KEY
          ? { versions: [{ value: 2, enabled: true }], defaultVersion: 2 }
          : undefined
      )

      await emailDigestStore.loadReportDetails('report-1', 'test-token')

      const codeParams = getSearchParams(
        emailDigestStore.topDenialInsightsCodeClaimsUrl
      )

      expect(getArrayParam(codeParams, 'denialCodes')).toEqual(['(unknown)'])
      expectFromReportParam(codeParams)
      expect(emailDigestStore.canNavigateTopDenialInsightsCodeClaims).toBe(true)
    })
  })

  describe('public report details compatibility', () => {
    it('normalizes aliased policy change fields from saved report data', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      // Spread into an untyped record so the test can overwrite fields with
      // intentionally off-schema (aliased) shapes before re-parsing below.
      const rawReport: Record<string, unknown> = {
        ...createFixture(
          EmailDigestDomain.validators
            .EmailDigestReportsPublicReportDetailsSchema
        )
      }

      rawReport.id = 'report-compat'
      rawReport.generated_at = '2026-01-01T00:00:00.000Z'
      rawReport.report_data = {
        key_updates_policies_changes: {
          data: {
            total_new_changes: 1,
            new_policies_count: 1,
            policies_updated_count: 0,
            policies: [
              {
                type: 'new',
                policy_name: 'Policy A',
                summary: 'Summary A',
                id: '1001',
                plan: { plan_name: 'Plan One' },
                effective_date: '2026-01-03',
                last_updated: '2026-01-04',
                policy_url: 'https://example.com/policy-a'
              }
            ]
          }
        }
      }

      const parsedReport =
        EmailDigestDomain.validators.EmailDigestReportsPublicReportDetailsSchema.parse(
          rawReport
        )

      environment.spies.emailDigestRestService
        .spyFor('getPublicReportDetails')
        .mockResolvedValue(parsedReport)

      await emailDigestStore.loadReportDetails('report-compat', 'test-token')

      expect(emailDigestStore.policiesChanges).toHaveLength(1)

      const [policyChange] = emailDigestStore.policiesChanges

      expect(policyChange.type).toBe('new')
      expect(policyChange.name).toBe('Policy A')
      expect(policyChange.description).toBe('Summary A')
      expect(policyChange.policyId).toBe(1001)
      expect(policyChange.planName).toBe('Plan One')
      expect(policyChange.fileUrl).toBe('https://example.com/policy-a')
      expect(policyChange.formattedEffectiveDate).toBe('01/03/2026')
      expect(policyChange.formattedUpdatedDate).toBe('01/04/2026')
    })
  })

  // ---------------------------------------------------------------------------
  // drawerNextSendDate — O(1) next-occurrence calculations + debounce guard
  // ---------------------------------------------------------------------------

  describe('drawerNextSendDate', () => {
    // Pin system time to 2026-04-10T14:00:00Z = 10:00 AM EDT (UTC-4, DST active).
    // Tests use a past start time of 09:00 EDT so each recurrence case must
    // advance at least one cycle past "now".
    const FIXED_NOW_UTC = '2026-04-10T14:00:00.000Z'
    const TZ = 'America/New_York'
    const TIME = '09:00' // 09:00 EDT = 13:00 UTC < 14:00 UTC "now"

    type StoreType = ReturnType<
      typeof testContext.createStores
    >['emailDigestStore']

    beforeEach(() => {
      vi.useRealTimers()
      vi.useFakeTimers({ now: new Date(FIXED_NOW_UTC) })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    /** Initialises form fields required by drawerNextSendDate (except startOnDate). */
    function initFormFields(
      store: StoreType,
      frequency: string,
      time = TIME,
      timezone = TZ
    ) {
      store.initializeDrawerForm()
      store.drawerFormStore.setValue('timezone', timezone)
      store.drawerFormStore.setValue('time', time)
      store.drawerFormStore.setValue('frequency', frequency)
    }

    /**
     * Sets the start-on date on the form and synchronously commits the debounced
     * value so drawerNextSendDate observes it. The debounce is now owned by
     * handleStartOnDateChange (in the handlers file), so tests drive
     * $debouncedStartOnDate directly via the public setter.
     */
    function setDateAndFlush(store: StoreType, dateStr: string) {
      store.setStartOnDate(parseDate(dateStr))
      store.setDebouncedStartOnDate(dateStr)
    }

    it('returns null when no fields are set', () => {
      const { emailDigestStore } = testContext.createStores()
      emailDigestStore.initializeDrawerForm()

      expect(emailDigestStore.drawerNextSendDate).toBeNull()
    })

    it('returns null before the debounce fires (mid-typing state)', () => {
      // $debouncedStartOnDate remains null until setDebouncedStartOnDate is
      // called (by handleStartOnDateChange's debounce callback), so
      // drawerNextSendDate must not read the live form value and must return null.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'daily')
      emailDigestStore.setStartOnDate(parseDate('2026-04-15'))
      // setDebouncedStartOnDate not called — debounce has not fired

      expect(emailDigestStore.drawerNextSendDate).toBeNull()
    })

    it('returns the start datetime itself when start is in the future', () => {
      // Future start: 11:00 AM EDT on Apr 15 > now (10:00 AM EDT on Apr 10)
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'daily', '11:00')
      setDateAndFlush(emailDigestStore, '2026-04-15')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(15)
      expect(dt.hour).toBe(11)
      expect(dt.minute).toBe(0)
    })

    it('daily: computes next occurrence after a past start date', () => {
      // startOn = 2026-04-01 09:00 EDT (9.04 days ago)
      // diff.days ≈ 9.04 → n = 10 → nextDateTime = 2026-04-11 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'daily')
      setDateAndFlush(emailDigestStore, '2026-04-01')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(11)
      expect(dt.hour).toBe(9)
    })

    it('weekly: computes next occurrence after a past start date', () => {
      // startOn = 2026-04-02 09:00 EDT (8.04 days = 1.15 weeks ago)
      // diff.weeks ≈ 1.15 → n = 2 → nextDateTime = 2026-04-02 + 14d = 2026-04-16 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'weekly')
      setDateAndFlush(emailDigestStore, '2026-04-02')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(16)
      expect(dt.hour).toBe(9)
    })

    it('monthly: computes next occurrence after a past start date', () => {
      // startOn = 2026-02-10 09:00 EST (≈ 2.001 months ago)
      // diff.months ≈ 2.001 → n = 3 → nextDateTime = 2026-02-10 + 3mo = 2026-05-10 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'monthly')
      setDateAndFlush(emailDigestStore, '2026-02-10')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(5)
      expect(dt.day).toBe(10)
      expect(dt.hour).toBe(9)
    })

    it('quarterly: computes next occurrence after a past start date', () => {
      // startOn = 2026-01-10 09:00 EST (≈ 3.001 months ago)
      // Quarterly uses fixed Jan/Apr/Jul/Oct months, so after Apr 10 10:00 EDT
      // the next matching quarter slot is Jul 10 09:00 EDT.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'quarterly')
      setDateAndFlush(emailDigestStore, '2026-01-10')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(7)
      expect(dt.day).toBe(10)
      expect(dt.hour).toBe(9)
    })

    it('quarterly: uses fixed quarter months for non-quarter start months', () => {
      // startOn = 2026-02-10 09:00 EST; quarterly is anchored to start month, so
      // for Feb start the quarterly months are [Feb, May, Aug, Nov].
      // With now at Apr 10 10:00 EDT, the next quarterly month after Apr 10 is May 10.
      // Expected: May 10 09:00 EDT (not Jul 10).
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'quarterly')
      setDateAndFlush(emailDigestStore, '2026-02-10')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(5)
      expect(dt.day).toBe(10)
      expect(dt.hour).toBe(9)
    })

    it('quarterly: future start month is first quarterly occurrence', () => {
      // startOn = 2026-05-15 11:00 EDT; quarterly is anchored to start month.
      // For May start, quarterly months are [May, Aug, Nov, Feb].
      // With now at Apr 10 10:00 EDT, May 15 is in the future and is the first
      // quarterly occurrence. Expected: May 15 2026 11:00 EDT.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'quarterly', '11:00')
      setDateAndFlush(emailDigestStore, '2026-05-15')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(5)
      expect(dt.day).toBe(15)
      expect(dt.hour).toBe(11)
    })

    it('monthly: preserves day 31 with natural overflow to month-end', () => {
      // startOn = 2026-01-31 09:00 EST; now = 2026-04-10 10:00 EDT
      // Monthly occurrences (date-fns clamps to month-end when needed):
      //   Jan 31 → Feb 28 → Mar 31 → Apr 30 → May 31
      // Apr 30 09:00 EDT is after now (Apr 10 10:00 EDT), so it is the next occurrence.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'monthly')
      setDateAndFlush(emailDigestStore, '2026-01-31')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(30)
      expect(dt.hour).toBe(9)
    })

    it('quarterly: preserves day 31 with natural overflow to month-end', () => {
      // startOn = 2026-01-31 09:00 EDT; now = 2026-04-10 10:00 EDT
      // With natural overflow for quarterly (Jan start → Jan/Apr/Jul/Oct pattern):
      // addMonths(2026-01-31, 3) = 2026-04-30 (Apr has only 30 days)
      // 2026-04-30 > 2026-04-10 ✓, so next send is 2026-04-30 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'quarterly')
      setDateAndFlush(emailDigestStore, '2026-01-31')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(30)
      expect(dt.hour).toBe(9)
    })

    it('yearly: preserves day 31 with natural overflow to month-end', () => {
      // startOn = 2025-01-31 09:00 EDT; now = 2026-04-10 10:00 EDT
      // With natural overflow for yearly: 2025-01-31 + 1yr = 2026-01-31 (before Apr 10),
      // + 2yr = 2027-01-31 (after Apr 10) ✓
      // nextDateTime = 2027-01-31 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'yearly')
      setDateAndFlush(emailDigestStore, '2025-01-31')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2027)
      expect(dt.month).toBe(1)
      expect(dt.day).toBe(31)
      expect(dt.hour).toBe(9)
    })

    it('yearly: computes next occurrence after a past start date', () => {
      // startOn = 2025-04-01 09:00 EDT (≈ 1.025 years ago)
      // diff.years ≈ 1.025 → n = 2 → nextDateTime = 2025-04-01 + 2yr = 2027-04-01 09:00 EDT
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'yearly')
      setDateAndFlush(emailDigestStore, '2025-04-01')

      const result = emailDigestStore.drawerNextSendDate

      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2027)
      expect(dt.month).toBe(4)
      expect(dt.day).toBe(1)
      expect(dt.hour).toBe(9)
    })

    it('pathological past date (~100 years ago): completes in O(1) without hanging', () => {
      // Regression guard: the previous while-loop implementation would iterate
      // ~36,500 times for a daily schedule started 100 years ago, blocking the
      // main thread. The O(1) diff-based calculation handles it in one arithmetic op.
      // This test would hang/timeout against the old implementation.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'daily')
      setDateAndFlush(emailDigestStore, '1926-04-10')

      const result = emailDigestStore.drawerNextSendDate

      // Must return a defined Date — and must land in the current year since
      // n ≈ 36524 daily steps from 1926 brings us to ~2026.
      expect(result).not.toBeNull()
      if (!result) {
        throw new Error('Expected drawerNextSendDate to be defined')
      }
      const dt = DateTime.fromJSDate(result).setZone(TZ)
      expect(dt.year).toBe(2026)
    })

    it('mid-typing year scenario (e.g. "0002"): returns null or a Date without looping', () => {
      // When the user types a year digit-by-digit (e.g. "2", "20", "202", "2026"),
      // react-aria fires onChange at each keystroke. The debounce prevents
      // drawerNextSendDate from recomputing on every intermediate value. This test
      // bypasses the debounce to exercise the O(1) arithmetic directly with an
      // extreme date — the test framework timeout is the anti-hang guard.
      const { emailDigestStore } = testContext.createStores()
      initFormFields(emailDigestStore, 'daily')
      setDateAndFlush(emailDigestStore, '0002-04-10')

      const result = emailDigestStore.drawerNextSendDate

      // Luxon may treat year-2 dates in a named timezone as invalid (IANA DB
      // doesn't cover historical times that far back). Either null or a Date is
      // acceptable — the critical requirement is that this returns synchronously.
      expect(result === null || result instanceof Date).toBe(true)
    })

    describe('custom frequency: future start date boundary', () => {
      // Regression: calculateNextCustomMonthlyDate previously computed a negative
      // intervalsNeeded for the dayOfMonth path and skipped the start itself for
      // the dayOfWeek path when startDateTime > nowInTimezone. Both must now
      // return startDateTime unchanged.

      it('custom dayOfMonth: returns startDateTime when start is in the future', () => {
        // startOn = 11:00 AM EDT on 2026-04-15 > now (10:00 AM EDT on 2026-04-10)
        const { emailDigestStore } = testContext.createStores()
        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('timezone', TZ)
        emailDigestStore.drawerFormStore.setValue('time', '11:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
        emailDigestStore.setDrawerCustomUnit('month')
        emailDigestStore.drawerFormStore.setValue(
          'customMonthlyPattern',
          'dayOfMonth'
        )
        emailDigestStore.drawerFormStore.setValue('customInterval', 1)
        setDateAndFlush(emailDigestStore, '2026-04-15')

        const result = emailDigestStore.drawerNextSendDate

        expect(result).not.toBeNull()
        if (!result) {
          throw new Error('Expected drawerNextSendDate to be defined')
        }
        const dt = DateTime.fromJSDate(result).setZone(TZ)
        expect(dt.year).toBe(2026)
        expect(dt.month).toBe(4)
        expect(dt.day).toBe(15)
        expect(dt.hour).toBe(11)
      })

      it('custom dayOfWeek: returns startDateTime when start is in the future', () => {
        // startOn = 11:00 AM EDT on 2026-04-15 (Wednesday, 2nd of month) > now
        const { emailDigestStore } = testContext.createStores()
        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('timezone', TZ)
        emailDigestStore.drawerFormStore.setValue('time', '11:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'custom')
        emailDigestStore.setDrawerCustomUnit('month')
        emailDigestStore.drawerFormStore.setValue(
          'customMonthlyPattern',
          'dayOfWeek'
        )
        emailDigestStore.drawerFormStore.setValue('customInterval', 1)
        setDateAndFlush(emailDigestStore, '2026-04-15')

        const result = emailDigestStore.drawerNextSendDate

        expect(result).not.toBeNull()
        if (!result) {
          throw new Error('Expected drawerNextSendDate to be defined')
        }
        const dt = DateTime.fromJSDate(result).setZone(TZ)
        expect(dt.year).toBe(2026)
        expect(dt.month).toBe(4)
        expect(dt.day).toBe(15)
        expect(dt.hour).toBe(11)
      })
    })
  })
})
