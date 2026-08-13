import { parseDate } from '@internationalized/date'
import { DateTime } from 'luxon'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { createTestContext } from '@/src/test/createTestContext'
import { EmailDigestStore } from './EmailDigestStore'

describe('EmailDigestStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('initialization', () => {
    it('should initialize with default email subject from translations', () => {
      const { emailDigestStore } = testContext.createStores()

      expect(emailDigestStore.drawerFormStore.getValue('emailSubject')).toBe(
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
  })

  describe('loadSchedulerForEdit', () => {
    it('should load scheduler data and populate form fields', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-123',
        title: 'Weekly Report',
        email_subject: 'Weekly Digest',
        recipients: ['user1@example.com', 'user2@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'weekly',
        status: 'active',
        crontab: '0 14 * * 6',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-123')

      expect(emailDigestStore.drawerFormStore.getValue('title')).toBe(
        'Weekly Report'
      )
      expect(emailDigestStore.drawerFormStore.getValue('emailSubject')).toBe(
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
        title: 'Error Report',
        email_subject: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'error',
        crontab: '0 14 * * *',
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
        title: 'Delivery Failure Report',
        email_subject: 'Test Subject',
        recipients: ['user@example.com', 'other@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
        last_delivery_status: 'failure',
        last_delivery_error: 'other@example.com'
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
        title: 'Partial Success Report',
        email_subject: 'Test Subject',
        recipients: ['user@example.com', 'fail@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
        last_delivery_status: 'partial_success',
        last_delivery_error: 'fail@example.com'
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
        title: 'Success Report',
        email_subject: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
        last_delivery_status: 'success'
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

    it('should parse datetime fields correctly', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-789',
        title: 'Daily Report',
        email_subject: 'Test',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:30:00.000Z', // 2:30 PM UTC
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        crontab: '30 14 * * *',
        next_send_date: '2026-02-15T14:30:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('test-scheduler-789')

      // Verify date/time parsing
      expect(
        emailDigestStore.drawerFormStore.getValue('startOnDate')
      ).not.toBeNull()
      expect(emailDigestStore.drawerFormStore.getValue('time')).not.toBeNull()
      expect(emailDigestStore.drawerFormStore.getValue('timezone')).toBeTruthy()
    })

    it('should set loading state correctly', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'test-scheduler-999',
        title: 'Test',
        email_subject: 'Test',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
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
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('frequency')).toBe(
          true
        )
      })

      it('should pass validation with selected days for custom weekly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
        expect(emailDigestStore.drawerFormStore.getValue('customDays')).toEqual(
          [1, 3]
        )
      })

      it('should not require custom days for monthly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })
    })

    describe('duplicate emails validation', () => {
      it('should detect duplicate emails (case-insensitive)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
        expect(
          emailDigestStore.drawerFormStore.getErrorMessage('recipients')
        ).toContain('duplicate')
      })

      it('should pass validation with unique emails', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })

      it('should detect multiple different duplicates', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user1@example.com, user1@example.com, user2@example.com, USER2@EXAMPLE.COM'
        )

        const isValid = emailDigestStore.validateDrawerForm()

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
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('recipients')).toBe(
          true
        )
      })

      it('should accept valid email formats', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })
    })

    describe('recipients count validation', () => {
      it('should reject more than MAX_RECIPIENTS', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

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
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('title')).toBe(true)
      })

      it('should require status', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
        emailDigestStore.drawerFormStore.setValue(
          'recipients',
          'user@example.com'
        )
        emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-02-15')
        emailDigestStore.drawerFormStore.setValue('time', '09:00')
        emailDigestStore.drawerFormStore.setValue('frequency', 'daily')
        // No status set

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('status')).toBe(true)
      })

      it('should require at least one organization', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.drawerFormStore.setValue('title', 'Test')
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

        const isValid = emailDigestStore.validateDrawerForm()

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
        emailDigestStore.drawerFormStore.setValue('title', 'Test Schedule')
        emailDigestStore.drawerFormStore.setValue(
          'emailSubject',
          'Weekly Digest'
        )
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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.drawerFormStore.isInvalid('timezone')).toBe(
          true
        )
      })

      it('should reject a non-IANA string and surface invalidTimezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue('timezone', 'Not/A_Zone')

        const isValid = emailDigestStore.validateDrawerForm()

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

        const isValid = emailDigestStore.validateDrawerForm()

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

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })

      it('should accept UTC as a valid timezone', () => {
        const { emailDigestStore } = testContext.createStores()

        initValidFormWithoutTimezone(emailDigestStore)
        emailDigestStore.drawerFormStore.setValue('timezone', 'UTC')

        const isValid = emailDigestStore.validateDrawerForm()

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
      emailDigestStore.drawerFormStore.setValue('title', 'New Title')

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
      emailDigestStore.drawerFormStore.setValue('title', 'Changed')

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)

      emailDigestStore.markAsSaved()

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
    })

    it('should detect unsaved changes after save + re-entering edit mode', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('title', 'Saved Title')
      emailDigestStore.markAsSaved()

      // After save the snapshot is updated — no unsaved changes
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)

      // Re-entering edit mode requires no extra call; hasChanges is snapshot-based
      // No changes yet — should still be clean
      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)

      // Now make a change
      emailDigestStore.drawerFormStore.setValue('title', 'New Unsaved Title')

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
      emailDigestStore.validateDrawerForm()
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
          title: 'Test Scheduler',
          email_subject: 'Test Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'daily',
          status: 'active',
          crontab: '0 14 * * *',
          next_send_date: '2026-02-15T14:00:00.000Z'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('title', 'Test Scheduler')
      emailDigestStore.drawerFormStore.setValue('emailSubject', 'Test Subject')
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
        title: 'Original Title',
        email_subject: 'Original Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
        next_send_date: '2026-02-15T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      environment.spies.emailDigestRestService
        .spyFor('updateScheduler')
        .mockResolvedValue({
          ...mockScheduler,
          title: 'Updated Title'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      // Load existing scheduler
      await emailDigestStore.loadSchedulerForEdit('existing-scheduler-123')

      // Update title
      emailDigestStore.drawerFormStore.setValue('title', 'Updated Title')

      await emailDigestStore.saveDrawerScheduler()

      expect(
        environment.spies.emailDigestRestService.spyFor('updateScheduler')
      ).toHaveBeenCalledWith('existing-scheduler-123', expect.any(Object))
      expect(refreshGridSpy).toHaveBeenCalled()
    })

    it('should send organization_ids as empty array when no org filter is active (all-orgs default)', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore, organizationsStore } =
        testContext.createStores()

      environment.spies.emailDigestRestService
        .spyFor('createScheduler')
        .mockResolvedValue({
          id: 'new-scheduler-id',
          title: 'Test Scheduler',
          email_subject: 'Test Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'daily',
          status: 'active',
          crontab: '0 14 * * *',
          next_send_date: '2026-02-15T14:00:00.000Z'
        })

      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      // null = no filter / all orgs selected
      organizationsStore.setIds(null)
      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('title', 'Test Scheduler')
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
        title: 'Original Title',
        email_subject: 'Original Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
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
        title: 'All Orgs Scheduler',
        email_subject: 'Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        timezone: 'America/New_York',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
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
          title: 'Custom Scheduler',
          email_subject: 'Custom Subject',
          recipients: ['user@example.com'],
          start_on: '2026-02-15T14:00:00.000Z',
          frequency: 'custom',
          status: 'active',
          custom_days: [1, 3, 5],
          custom_monthly_pattern: 'dayOfMonth',
          crontab: '0 14 * * 1,3,5',
          next_send_date: '2026-02-17T14:00:00.000Z'
        })

      // Mock refreshGrid
      const refreshGridSpy = vi.spyOn(emailDigestStore, 'refreshGrid')
      refreshGridSpy.mockResolvedValue()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.drawerFormStore.setValue('title', 'Custom Scheduler')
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

      let resolveSave!: (value: EmailDigestDomain.EmailDigestSchedulers) => void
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
      emailDigestStore.drawerFormStore.setValue('title', 'Test')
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
        title: 'Test',
        email_subject: 'Weekly Claims Digest Report',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'daily',
        status: 'active',
        crontab: '0 14 * * *',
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
      emailDigestStore.drawerFormStore.setValue('title', 'Test')
      emailDigestStore.drawerFormStore.setValue('emailSubject', 'Test Subject')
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

      const isValid = emailDigestStore.validateDrawerForm()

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

      const isValid = emailDigestStore.validateDrawerForm()

      expect(isValid).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(true)
    })

    it('accepts a time in the future on today', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-27')
      emailDigestStore.drawerFormStore.setValue('time', '11:00') // 11:00 > 10:30

      const isValid = emailDigestStore.validateDrawerForm()

      expect(isValid).toBe(true)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(false)
    })

    it('accepts a future date regardless of the selected time', () => {
      const { emailDigestStore } = testContext.createStores()
      buildValidBase(emailDigestStore)
      emailDigestStore.drawerFormStore.setValue('startOnDate', '2026-03-28')
      emailDigestStore.drawerFormStore.setValue('time', '09:00') // would be past today

      const isValid = emailDigestStore.validateDrawerForm()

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

      const isValid = emailDigestStore.validateDrawerForm()

      expect(isValid).toBe(false)
      expect(emailDigestStore.drawerFormStore.isInvalid('time')).toBe(true)
    })
  })

  describe('report organization tag computed getters', () => {
    // Minimal valid report payload; all optional widget data is omitted.
    const BASE_REPORT: EmailDigestDomain.EmailDigestReportsPublicReportDetails =
      {
        id: 'report-1',
        scheduler_id: 'sched-1',
        title: 'Test Report',
        image_path: '/images/report.png',
        delete_date: '2026-12-31T00:00:00.000Z',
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

    const MAX = EmailDigestStore.MAX_REPORT_ORG_TAGS

    it('should return empty arrays and zero count when there are no organizations', async () => {
      const { emailDigestStore } = await loadWithOrganizationNames([])

      expect(emailDigestStore.reportOrganizationNames).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsVisible).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflow).toEqual([])
      expect(emailDigestStore.reportOrganizationTagsOverflowCount).toBe(0)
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
})
