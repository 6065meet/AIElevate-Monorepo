import { beforeEach, describe, expect, it } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'

describe('InviteUsersStore', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll() // REQUIRED - clean state
    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpoints (order matters - specific before general)
    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    // onAny should be last as it's a catch-all
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  describe('initialization', () => {
    it('should initialize with empty form data', () => {
      const { inviteUsersStore } = testContext.createStores()

      expect(inviteUsersStore.emailSubject).toBe('')
      expect(inviteUsersStore.messageContent).toBe('')
      expect(inviteUsersStore.recipientEmails).toBe('')
      expect(inviteUsersStore.recipientCount).toBe(0)
      expect(inviteUsersStore.isValid).toBe(false)
    })
  })

  describe('email subject management', () => {
    it('should set and get email subject', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome to our platform!')
      expect(inviteUsersStore.emailSubject).toBe('Welcome to our platform!')
    })

    it('should handle empty email subject', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Some subject')
      inviteUsersStore.setEmailSubject('')
      expect(inviteUsersStore.emailSubject).toBe('')
    })
  })

  describe('message content management', () => {
    it('should set and get message content', () => {
      const { inviteUsersStore } = testContext.createStores()

      const message = 'Please join our platform by clicking the link below.'
      inviteUsersStore.setMessageContent(message)
      expect(inviteUsersStore.messageContent).toBe(message)
    })

    it('should handle empty message content', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setMessageContent('Some message')
      inviteUsersStore.setMessageContent('')
      expect(inviteUsersStore.messageContent).toBe('')
    })
  })

  describe('recipient emails management', () => {
    it('should set and get recipient emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      const emails = 'user1@example.com, user2@example.com'
      inviteUsersStore.setRecipientEmails(emails)
      expect(inviteUsersStore.recipientEmails).toBe(emails)
    })

    it('should handle empty recipient emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails('user@example.com')
      inviteUsersStore.setRecipientEmails('')
      expect(inviteUsersStore.recipientEmails).toBe('')
    })
  })

  describe('recipient count calculation', () => {
    it('should return 0 for empty recipient emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      expect(inviteUsersStore.recipientCount).toBe(0)
    })

    it('should count single email', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails('user@example.com')
      expect(inviteUsersStore.recipientCount).toBe(1)
    })

    it('should count multiple comma-separated emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com, user2@example.com, user3@example.com'
      )
      expect(inviteUsersStore.recipientCount).toBe(3)
    })

    it('should treat semicolon-separated emails as invalid (only commas allowed)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com; user2@example.com; user3@example.com'
      )
      // Should be treated as one malformed email since only commas are accepted
      expect(inviteUsersStore.recipientCount).toBe(1)
      expect(inviteUsersStore.isValid).toBe(false)
    })

    it('should treat line-break separated emails as invalid (only commas allowed)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com\nuser2@example.com\ruser3@example.com'
      )
      // Should be treated as one malformed email since only commas are accepted
      expect(inviteUsersStore.recipientCount).toBe(1)
      expect(inviteUsersStore.isValid).toBe(false)
    })

    it('should treat space-separated emails as invalid (only commas allowed)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com user2@example.com user3@example.com'
      )
      // Should be treated as one malformed email since only commas are accepted
      expect(inviteUsersStore.recipientCount).toBe(1)
      expect(inviteUsersStore.isValid).toBe(false)
    })

    it('should treat mixed separators as invalid (only commas allowed)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com, user2@example.com; user3@example.com\nuser4@example.com user5@example.com'
      )
      // Only comma-separated part is valid, rest is treated as malformed
      expect(inviteUsersStore.recipientCount).toBe(2)
      expect(inviteUsersStore.isValid).toBe(false)
    })

    it('should ignore empty entries from comma separators only', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        'user1@example.com,, user2@example.com, user3@example.com'
      )
      // Only comma-separated emails are valid, spaces in emails make them invalid
      expect(inviteUsersStore.recipientCount).toBe(3)
    })

    it('should trim whitespace from emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setRecipientEmails(
        '  user1@example.com  ,  user2@example.com  '
      )
      expect(inviteUsersStore.recipientCount).toBe(2)
    })
  })

  describe('form validation', () => {
    it('should be invalid when all fields are empty', () => {
      const { inviteUsersStore } = testContext.createStores()

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Subject line is required')
      expect(errors).toContain('Message content is required')
      expect(errors).toContain('Please enter at least one valid email address')
    })

    it('should be invalid when email subject is missing', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setMessageContent('Welcome message')
      inviteUsersStore.setRecipientEmails('user@example.com')

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Subject line is required')
    })

    it('should be invalid when message content is missing', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome Subject')
      inviteUsersStore.setRecipientEmails('user@example.com')

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Message content is required')
    })

    it('should be invalid when recipient emails are missing', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome Subject')
      inviteUsersStore.setMessageContent('Welcome message')

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Please enter at least one valid email address')
    })

    it('should be invalid with malformed email addresses', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome Subject')
      inviteUsersStore.setMessageContent('Welcome message')
      inviteUsersStore.setRecipientEmails(
        'invalid-email, user@example.com, another-invalid'
      )

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain(
        'Invalid email format: invalid-email, another-invalid'
      )
      expect(errors).not.toContain('Invalid email format: user@example.com')
    })

    it('should be valid with all required fields and valid emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome to our platform')
      inviteUsersStore.setMessageContent(
        'Please join our platform by clicking the link below.'
      )
      inviteUsersStore.setRecipientEmails('user1@example.com, user2@test.org')

      expect(inviteUsersStore.isValid).toBe(true)
      expect(inviteUsersStore.validate()).toEqual([])
    })

    it('should treat whitespace-only fields as empty', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('   ')
      inviteUsersStore.setMessageContent('\t\n  ')
      inviteUsersStore.setRecipientEmails('  \n  ')

      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Subject line is required')
      expect(errors).toContain('Message content is required')
      expect(errors).toContain('Please enter at least one valid email address')
    })
  })

  describe('email format validation', () => {
    it('should accept valid email formats', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')

      const validEmails = [
        'user@example.com',
        'test.email@domain.org',
        'user+tag@example.co.uk',
        'firstname.lastname@company.info',
        'user123@test-domain.net'
      ]

      inviteUsersStore.setRecipientEmails(validEmails.join(', '))
      expect(inviteUsersStore.isValid).toBe(true)
      expect(inviteUsersStore.validate()).toEqual([])
    })

    it('should reject invalid email formats', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')

      const invalidEmails = [
        'invalid-email',
        '@domain.com',
        'user@',
        'user@domain'
      ]

      inviteUsersStore.setRecipientEmails(invalidEmails.join(', '))
      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain(
        'Invalid email format: invalid-email, @domain.com, user@, user@domain'
      )
    })

    it('should reject emails with spaces as invalid (only commas allowed)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')

      // Email with space is treated as one invalid email since only commas are allowed
      inviteUsersStore.setRecipientEmails('user space@domain.com')
      expect(inviteUsersStore.recipientCount).toBe(1) // Treated as one malformed email
      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      // Should have error for the invalid email
      expect(errors).toContain('Invalid email format: user space@domain.com')
    })

    it('should return the first invalid email address', () => {
      const { inviteUsersStore } = testContext.createStores()

      // Test with no emails
      expect(inviteUsersStore.firstInvalidEmail).toBeNull()

      // Test with all valid emails
      inviteUsersStore.setRecipientEmails(
        'user1@example.com, user2@example.com'
      )
      expect(inviteUsersStore.firstInvalidEmail).toBeNull()

      // Test with invalid emails
      inviteUsersStore.setRecipientEmails(
        'user1@example.com, invalid-email, user2@example.com, another-invalid'
      )
      expect(inviteUsersStore.firstInvalidEmail).toBe('invalid-email')

      // Test with first email being invalid
      inviteUsersStore.setRecipientEmails('invalid-email, user@example.com')
      expect(inviteUsersStore.firstInvalidEmail).toBe('invalid-email')

      // Test with mixed separators - whole string treated as one invalid email
      inviteUsersStore.setRecipientEmails(
        'user1@example.com; bad-email user2@example.com'
      )
      expect(inviteUsersStore.firstInvalidEmail).toBe(
        'user1@example.com; bad-email user2@example.com'
      )
    })

    it('should reject user..double@domain.com as invalid email format', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')

      // Double dots in email local part are invalid
      inviteUsersStore.setRecipientEmails('user..double@domain.com')
      expect(inviteUsersStore.isValid).toBe(false)

      const errors = inviteUsersStore.validate()
      expect(errors).toContain('Invalid email format: user..double@domain.com')
    })
  })

  describe('clearAll action', () => {
    it('should clear all form data', () => {
      const { inviteUsersStore } = testContext.createStores()

      // Set some data
      inviteUsersStore.setEmailSubject('Test Subject')
      inviteUsersStore.setMessageContent('Test Message')
      inviteUsersStore.setRecipientEmails('user@example.com')

      // Verify data is set
      expect(inviteUsersStore.emailSubject).toBe('Test Subject')
      expect(inviteUsersStore.messageContent).toBe('Test Message')
      expect(inviteUsersStore.recipientEmails).toBe('user@example.com')
      expect(inviteUsersStore.recipientCount).toBe(1)

      // Clear all data
      inviteUsersStore.clearAll()

      // Verify data is cleared
      expect(inviteUsersStore.emailSubject).toBe('')
      expect(inviteUsersStore.messageContent).toBe('')
      expect(inviteUsersStore.recipientEmails).toBe('')
      expect(inviteUsersStore.recipientCount).toBe(0)
      expect(inviteUsersStore.isValid).toBe(false)
    })
  })

  describe('save method', () => {
    it('should save when data is valid', async () => {
      // Mock the service method instead of axios
      const inviteUsersSpy =
        environment.spies.onboardingRestService.spyFor('inviteUsers')
      inviteUsersSpy.mockResolvedValue({
        success: true,
        message: 'Successfully sent invitations to 2 user(s)'
      })

      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Welcome Subject')
      inviteUsersStore.setMessageContent('Welcome message')
      inviteUsersStore.setRecipientEmails('user@example.com, admin@test.org')

      // Should not throw for valid data
      await expect(inviteUsersStore.save()).resolves.not.toThrow()

      expect(inviteUsersSpy).toHaveBeenCalledWith({
        subject: 'Welcome Subject',
        message: 'Welcome message',
        emails: ['user@example.com', 'admin@test.org']
      })
    })

    it('should throw validation error when data is invalid', async () => {
      const { inviteUsersStore } = testContext.createStores()

      // Leave required fields empty
      await expect(inviteUsersStore.save()).rejects.toThrow(
        'Validation failed: Subject line is required, Message content is required, Please enter at least one valid email address'
      )
    })

    it('should throw validation error for invalid emails', async () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')
      inviteUsersStore.setRecipientEmails('invalid-email')

      await expect(inviteUsersStore.save()).rejects.toThrow(
        'Validation failed: Invalid email format: invalid-email'
      )
    })

    it('should throw validation error for mixed valid and invalid emails', async () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')
      inviteUsersStore.setRecipientEmails('valid@example.com, invalid-email')

      await expect(inviteUsersStore.save()).rejects.toThrow(
        'Validation failed: Invalid email format: invalid-email'
      )
    })
  })

  describe('load method', () => {
    it('should execute load method without throwing', async () => {
      const { inviteUsersStore } = testContext.createStores()

      // Should not throw (placeholder implementation)
      await expect(inviteUsersStore.load()).resolves.not.toThrow()
    })
  })

  describe('validateFields method', () => {
    it('should return true when all fields are valid', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Valid Subject')
      inviteUsersStore.setMessageContent('Valid message content')
      inviteUsersStore.setRecipientEmails('user@example.com')

      const result = inviteUsersStore.validateFields()
      expect(result).toBe(true)
      expect(inviteUsersStore.emailSubjectErrors).toEqual([])
      expect(inviteUsersStore.messageContentErrors).toEqual([])
      expect(inviteUsersStore.recipientEmailsErrors).toEqual([])
    })

    it('should return false and set errors for invalid fields', () => {
      const { inviteUsersStore } = testContext.createStores()

      const result = inviteUsersStore.validateFields()
      expect(result).toBe(false)
      expect(inviteUsersStore.emailSubjectErrors.length).toBeGreaterThan(0)
      expect(inviteUsersStore.messageContentErrors.length).toBeGreaterThan(0)
      expect(inviteUsersStore.recipientEmailsErrors.length).toBeGreaterThan(0)
    })

    it('should validate message content character limit', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Valid Subject')
      inviteUsersStore.setRecipientEmails('user@example.com')

      // Set message content that exceeds maximum characters (320)
      const longMessage = 'a'.repeat(321)
      inviteUsersStore.setMessageContent(longMessage)

      const result = inviteUsersStore.validateFields()
      expect(result).toBe(false)
      expect(inviteUsersStore.messageContentErrors).toContain(
        'Message content cannot exceed 320 characters'
      )
    })

    it('should validate too many recipient emails', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Valid Subject')
      inviteUsersStore.setMessageContent('Valid message')

      // Create more than 50 emails
      const emails = Array.from(
        { length: 51 },
        (_, i) => `user${i}@example.com`
      ).join(', ')
      inviteUsersStore.setRecipientEmails(emails)

      const result = inviteUsersStore.validateFields()
      expect(result).toBe(false)
      expect(inviteUsersStore.recipientEmailsErrors).toContain(
        'Maximum 50 emails allowed. You provided 51 emails.'
      )
    })
  })

  describe('clearValidationErrors method', () => {
    it('should clear all validation errors', () => {
      const { inviteUsersStore } = testContext.createStores()

      // First trigger some validation errors
      inviteUsersStore.validateFields()
      expect(
        Object.keys(inviteUsersStore.validationErrors).length
      ).toBeGreaterThan(0)

      // Clear validation errors
      inviteUsersStore.clearValidationErrors()
      expect(inviteUsersStore.validationErrors).toEqual({})
      expect(inviteUsersStore.emailSubjectErrors).toEqual([])
      expect(inviteUsersStore.messageContentErrors).toEqual([])
      expect(inviteUsersStore.recipientEmailsErrors).toEqual([])
    })
  })

  describe('handleInviteAction method', () => {
    it('should return true and call save when data is valid', async () => {
      // Mock the service method instead of axios
      const inviteUsersSpy =
        environment.spies.onboardingRestService.spyFor('inviteUsers')
      inviteUsersSpy.mockResolvedValue({
        success: true,
        message: 'Successfully sent invitations to 1 user(s)'
      })

      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Valid Subject')
      inviteUsersStore.setMessageContent('Valid message content')
      inviteUsersStore.setRecipientEmails('user@example.com')

      const result = await inviteUsersStore.handleInviteAction()
      expect(result).toBe(true)

      expect(inviteUsersSpy).toHaveBeenCalledWith({
        subject: 'Valid Subject',
        message: 'Valid message content',
        emails: ['user@example.com']
      })
    })

    it('should return false when validation fails and not call save', async () => {
      const { inviteUsersStore } = testContext.createStores()

      // Leave fields empty to cause validation failure
      const result = await inviteUsersStore.handleInviteAction()
      expect(result).toBe(false)
    })

    it('should return false when email validation fails in validateFields', async () => {
      const { inviteUsersStore } = testContext.createStores()

      // Set valid data for basic fields, but invalid emails
      inviteUsersStore.setEmailSubject('Valid Subject')
      inviteUsersStore.setMessageContent('Valid message')
      inviteUsersStore.setRecipientEmails('invalid-email') // This will fail in validateFields

      const result = await inviteUsersStore.handleInviteAction()
      expect(result).toBe(false)
    })
  })

  describe('computed properties', () => {
    describe('messageContentCharacterCount', () => {
      it('should return the correct character count', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.messageContentCharacterCount).toBe(0)

        inviteUsersStore.setMessageContent('Hello World')
        expect(inviteUsersStore.messageContentCharacterCount).toBe(11)

        inviteUsersStore.setMessageContent(
          'This is a longer message with more characters'
        )
        expect(inviteUsersStore.messageContentCharacterCount).toBe(45)
      })
    })

    describe('messageContentMaxCharacters', () => {
      it('should return the maximum character limit', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.messageContentMaxCharacters).toBe(320)
      })
    })

    describe('recipientMaxEmails', () => {
      it('should return the maximum email limit', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.recipientMaxEmails).toBe(50)
      })
    })

    describe('validationErrors', () => {
      it('should return empty object when no validation has been run', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.validationErrors).toEqual({})
      })

      it('should return validation errors after validateFields is called', () => {
        const { inviteUsersStore } = testContext.createStores()

        inviteUsersStore.validateFields()
        const errors = inviteUsersStore.validationErrors

        expect(errors).toHaveProperty('emailSubject')
        expect(errors).toHaveProperty('messageContent')
        expect(errors).toHaveProperty('recipientEmails')
      })
    })

    describe('field-specific error getters', () => {
      it('should return empty arrays when no errors exist', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.emailSubjectErrors).toEqual([])
        expect(inviteUsersStore.messageContentErrors).toEqual([])
        expect(inviteUsersStore.recipientEmailsErrors).toEqual([])
      })

      it('should return specific field errors after validation', () => {
        const { inviteUsersStore } = testContext.createStores()

        inviteUsersStore.validateFields()

        expect(inviteUsersStore.emailSubjectErrors.length).toBeGreaterThan(0)
        expect(inviteUsersStore.messageContentErrors.length).toBeGreaterThan(0)
        expect(inviteUsersStore.recipientEmailsErrors.length).toBeGreaterThan(0)
      })

      it('should return appropriate errors for message content too long', () => {
        const { inviteUsersStore } = testContext.createStores()

        inviteUsersStore.setEmailSubject('Valid Subject')
        inviteUsersStore.setRecipientEmails('user@example.com')
        inviteUsersStore.setMessageContent('a'.repeat(321))

        inviteUsersStore.validateFields()

        expect(inviteUsersStore.emailSubjectErrors).toEqual([])
        expect(inviteUsersStore.messageContentErrors).toContain(
          'Message content cannot exceed 320 characters'
        )
        expect(inviteUsersStore.recipientEmailsErrors).toEqual([])
      })

      it('should return appropriate errors for invalid recipient emails', () => {
        const { inviteUsersStore } = testContext.createStores()

        inviteUsersStore.setEmailSubject('Valid Subject')
        inviteUsersStore.setMessageContent('Valid message')
        inviteUsersStore.setRecipientEmails('invalid-email, another-invalid')

        inviteUsersStore.validateFields()

        expect(inviteUsersStore.emailSubjectErrors).toEqual([])
        expect(inviteUsersStore.messageContentErrors).toEqual([])
        expect(inviteUsersStore.recipientEmailsErrors).toContain(
          'Invalid email format: invalid-email, another-invalid'
        )
      })
    })

    describe('isValidating', () => {
      it('should return false initially', () => {
        const { inviteUsersStore } = testContext.createStores()

        expect(inviteUsersStore.isValidating).toBe(false)
      })

      it('should return false after validation completes', () => {
        const { inviteUsersStore } = testContext.createStores()

        inviteUsersStore.validateFields()
        expect(inviteUsersStore.isValidating).toBe(false)
      })
    })
  })

  describe('duplicate email validation', () => {
    it('should be invalid with duplicate emails (case-insensitive)', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')
      inviteUsersStore.setRecipientEmails(
        'user@example.com, User@example.com, another@example.com'
      )

      expect(inviteUsersStore.isValid).toBe(false)
      const errors = inviteUsersStore.validate()
      expect(errors.some(e => e.includes('Duplicate email(s) found'))).toBe(
        true
      )
      expect(errors.join(' ')).toContain('user@example.com')
    })

    it('should show duplicate error in validateFields', () => {
      const { inviteUsersStore } = testContext.createStores()

      inviteUsersStore.setEmailSubject('Subject')
      inviteUsersStore.setMessageContent('Message')
      inviteUsersStore.setRecipientEmails('a@b.com, A@b.com, c@d.com')

      const result = inviteUsersStore.validateFields()
      expect(result).toBe(false)
      expect(
        inviteUsersStore.recipientEmailsErrors.some(e =>
          e.includes('Duplicate email(s) found')
        )
      ).toBe(true)
      expect(inviteUsersStore.recipientEmailsErrors.join(' ')).toContain(
        'a@b.com'
      )
    })

    it('firstInvalidEmail should return the first duplicate (case-insensitive)', () => {
      const { inviteUsersStore } = testContext.createStores()
      inviteUsersStore.setRecipientEmails(
        'foo@bar.com, Foo@bar.com, bar@baz.com'
      )
      expect(inviteUsersStore.firstInvalidEmail).toBe('foo@bar.com')
    })
  })
})
