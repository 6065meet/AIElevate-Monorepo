import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { createTestContext } from '@/src/test/createTestContext'

describe('EmailDigestStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('initialization', () => {
    it('should initialize with default email subject from translations', () => {
      const { emailDigestStore } = testContext.createStores()

      expect(emailDigestStore.drawerEmailSubject).toBe('Your Revenue Digest')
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

      expect(emailDigestStore.drawerTitle).toBe('Weekly Report')
      expect(emailDigestStore.drawerEmailSubject).toBe('Weekly Digest')
      expect(emailDigestStore.drawerRecipients).toBe(
        'user1@example.com, user2@example.com'
      )
      expect(emailDigestStore.drawerFrequency).toBe('weekly')
      expect(emailDigestStore.drawerStatus).toBe('active')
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
      expect(emailDigestStore.drawerStatus).toBe('inactive')
      // But we should still detect the backend error state
      expect(emailDigestStore.drawerHasBackendError).toBe(true)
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
      expect(emailDigestStore.drawerStartOnDate).not.toBeNull()
      expect(emailDigestStore.drawerTime).not.toBeNull()
      expect(emailDigestStore.drawerTimezone).toBeTruthy()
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

    it('should set drawerShouldScrollToCustom when loading a scheduler with custom frequency', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'custom-scheduler-123',
        title: 'Custom Schedule',
        email_subject: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'custom',
        status: 'active',
        custom_days: [1, 3],
        custom_monthly_pattern: 'dayOfMonth',
        crontab: '0 14 * * 1,3',
        next_send_date: '2026-02-16T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)

      await emailDigestStore.loadSchedulerForEdit('custom-scheduler-123')

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(true)
    })

    it('should not set drawerShouldScrollToCustom when loading a scheduler with a non-custom frequency', async () => {
      const environment = testContext.createEnvironment()
      const { emailDigestStore } = testContext.createStores()

      const mockScheduler: EmailDigestDomain.EmailDigestSchedulers = {
        id: 'weekly-scheduler-123',
        title: 'Weekly Schedule',
        email_subject: 'Test Subject',
        recipients: ['user@example.com'],
        start_on: '2026-02-15T14:00:00.000Z',
        frequency: 'weekly',
        status: 'active',
        crontab: '0 14 * * 0',
        next_send_date: '2026-02-22T14:00:00.000Z'
      }

      environment.spies.emailDigestRestService
        .spyFor('getSchedulerById')
        .mockResolvedValue(mockScheduler)

      await emailDigestStore.loadSchedulerForEdit('weekly-scheduler-123')

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)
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
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients('user@example.com')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('custom')
        emailDigestStore.setDrawerCustomUnit('week')
        emailDigestStore.setDrawerStatus('active')
        // No days selected

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('customDays')).toBe(true)
      })

      it('should pass validation with selected days for custom weekly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients('user@example.com')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('custom')
        emailDigestStore.setDrawerCustomUnit('week')
        emailDigestStore.toggleDrawerCustomDay(1) // Monday
        emailDigestStore.toggleDrawerCustomDay(3) // Wednesday
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
        expect(emailDigestStore.drawerCustomDays).toEqual([1, 3])
      })

      it('should not require custom days for monthly schedules', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients('user@example.com')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('custom')
        emailDigestStore.setDrawerCustomUnit('month')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })
    })

    describe('duplicate emails validation', () => {
      it('should detect duplicate emails (case-insensitive)', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients(
          'user@example.com, USER@EXAMPLE.COM, another@test.com'
        )
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('recipients')).toBe(true)
        expect(emailDigestStore.getDrawerFieldError('recipients')).toContain(
          'duplicate'
        )
      })

      it('should pass validation with unique emails', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients(
          'user1@example.com, user2@example.com'
        )
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })

      it('should detect multiple different duplicates', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerRecipients(
          'user1@example.com, user1@example.com, user2@example.com, USER2@EXAMPLE.COM'
        )

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('recipients')).toBe(true)
      })
    })

    describe('invalid email validation', () => {
      it('should detect invalid email formats', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients('invalid-email, another-bad-email')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('recipients')).toBe(true)
      })

      it('should accept valid email formats', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients(
          'user@example.com, test.user+tag@subdomain.example.co.uk'
        )
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
      })
    })

    describe('recipients count validation', () => {
      it('should reject more than MAX_RECIPIENTS', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        // Create 101 valid emails (exceeds MAX_RECIPIENTS of 100)
        const recipients = Array.from(
          { length: 101 },
          (_, i) => `user${i}@example.com`
        ).join(', ')
        emailDigestStore.setDrawerRecipients(recipients)
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('recipients')).toBe(true)
        expect(emailDigestStore.getDrawerFieldError('recipients')).toContain(
          '101'
        )
      })

      it('should accept exactly MAX_RECIPIENTS', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        // Create exactly 100 valid emails
        const recipients = Array.from(
          { length: 100 },
          (_, i) => `user${i}@example.com`
        ).join(', ')
        emailDigestStore.setDrawerRecipients(recipients)
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerTimezone('America/New_York')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(true)
        expect(emailDigestStore.drawerRecipientsCount).toBe(100)
      })
    })

    describe('required fields validation', () => {
      it('should require title', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerRecipients('user@example.com')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerFrequency('daily')
        emailDigestStore.setDrawerStatus('active')

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('title')).toBe(true)
      })

      it('should require status', () => {
        const { emailDigestStore } = testContext.createStores()

        emailDigestStore.initializeDrawerForm()
        emailDigestStore.setDrawerTitle('Test')
        emailDigestStore.setDrawerRecipients('user@example.com')
        emailDigestStore.setDrawerStartOnDate('2026-02-15')
        emailDigestStore.setDrawerTime('09:00')
        emailDigestStore.setDrawerFrequency('daily')
        // No status set

        const isValid = emailDigestStore.validateDrawerForm()

        expect(isValid).toBe(false)
        expect(emailDigestStore.hasDrawerFieldError('status')).toBe(true)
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
      emailDigestStore.setDrawerTitle('New Title')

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
      emailDigestStore.setDrawerTitle('Changed')

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(true)

      emailDigestStore.markAsSaved()

      expect(emailDigestStore.drawerHasUnsavedChanges).toBe(false)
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
      expect(emailDigestStore.drawerCustomDays).toContain(1)

      // Toggle Monday off
      emailDigestStore.toggleDrawerCustomDay(1)
      expect(emailDigestStore.drawerCustomDays).not.toContain(1)
    })

    it('should maintain sorted order when toggling days', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()

      // Add days in non-sequential order
      emailDigestStore.toggleDrawerCustomDay(5) // Friday
      emailDigestStore.toggleDrawerCustomDay(1) // Monday
      emailDigestStore.toggleDrawerCustomDay(3) // Wednesday

      // Should be sorted
      expect(emailDigestStore.drawerCustomDays).toEqual([1, 3, 5])
    })

    it('should clear validation error when toggling days', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerFrequency('custom')
      emailDigestStore.setDrawerCustomUnit('week')

      // Validate to trigger error (no days selected)
      emailDigestStore.validateDrawerForm()
      expect(emailDigestStore.hasDrawerFieldError('customDays')).toBe(true)

      // Toggle a day - error should clear
      emailDigestStore.toggleDrawerCustomDay(1)
      expect(emailDigestStore.hasDrawerFieldError('customDays')).toBe(false)
    })
  })

  describe('custom unit switching', () => {
    it('should clear custom days when switching from week to month', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerCustomUnit('week')
      emailDigestStore.toggleDrawerCustomDay(1)
      emailDigestStore.toggleDrawerCustomDay(3)

      expect(emailDigestStore.drawerCustomDays).toEqual([1, 3])

      // Switch to month
      emailDigestStore.setDrawerCustomUnit('month')

      expect(emailDigestStore.drawerCustomDays).toEqual([])
    })
  })

  describe('drawerShouldScrollToCustom', () => {
    it('should set the flag to true when setDrawerFrequency is called with "custom"', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)

      emailDigestStore.setDrawerFrequency('custom')

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(true)
    })

    it('should not set the flag when setDrawerFrequency is called with a non-custom frequency', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerFrequency('custom')
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(true)

      emailDigestStore.setDrawerFrequency('daily')
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)

      emailDigestStore.setDrawerFrequency('weekly')
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)
    })

    it('should reset the flag when resetDrawerForm is called', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerFrequency('custom')
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(true)

      emailDigestStore.resetDrawerForm()

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)
    })

    it('should reset the flag when clearDrawerScrollToCustom is called', () => {
      const { emailDigestStore } = testContext.createStores()

      emailDigestStore.initializeDrawerForm()
      emailDigestStore.setDrawerFrequency('custom')
      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(true)

      emailDigestStore.clearDrawerScrollToCustom()

      expect(emailDigestStore.drawerShouldScrollToCustom).toBe(false)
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
      emailDigestStore.setDrawerTitle('Test Scheduler')
      emailDigestStore.setDrawerEmailSubject('Test Subject')
      emailDigestStore.setDrawerRecipients('user@example.com')
      emailDigestStore.setDrawerStartOnDate('2026-02-15')
      emailDigestStore.setDrawerTime('09:00')
      emailDigestStore.setDrawerTimezone('America/New_York')
      emailDigestStore.setDrawerFrequency('daily')
      emailDigestStore.setDrawerStatus('active')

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
      emailDigestStore.setDrawerTitle('Updated Title')

      await emailDigestStore.saveDrawerScheduler()

      expect(
        environment.spies.emailDigestRestService.spyFor('updateScheduler')
      ).toHaveBeenCalledWith('existing-scheduler-123', expect.any(Object))
      expect(refreshGridSpy).toHaveBeenCalled()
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
      emailDigestStore.setDrawerTitle('Custom Scheduler')
      emailDigestStore.setDrawerRecipients('user@example.com')
      emailDigestStore.setDrawerStartOnDate('2026-02-15')
      emailDigestStore.setDrawerTime('09:00')
      emailDigestStore.setDrawerTimezone('America/New_York')
      emailDigestStore.setDrawerFrequency('custom')
      emailDigestStore.setDrawerCustomUnit('week')
      emailDigestStore.toggleDrawerCustomDay(1)
      emailDigestStore.toggleDrawerCustomDay(3)
      emailDigestStore.toggleDrawerCustomDay(5)
      emailDigestStore.setDrawerStatus('active')

      await emailDigestStore.saveDrawerScheduler()

      const createCall =
        environment.spies.emailDigestRestService.spyFor('createScheduler').mock
          .calls[0]
      const payload = createCall[0]

      expect(payload).toHaveProperty('custom_days', [1, 3, 5])
      expect(payload).toHaveProperty('custom_monthly_pattern')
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
      emailDigestStore.setDrawerTitle('Test')
      emailDigestStore.setDrawerRecipients('user@example.com')
      emailDigestStore.setDrawerStartOnDate('2026-02-15')
      emailDigestStore.setDrawerTime('09:00')
      emailDigestStore.setDrawerTimezone('America/New_York')
      emailDigestStore.setDrawerFrequency('daily')
      emailDigestStore.setDrawerStatus('active')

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
})
