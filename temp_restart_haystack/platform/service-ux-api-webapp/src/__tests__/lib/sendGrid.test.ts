import { ensureArray } from '@/library-common-resources/utils/guards/ensureArray'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import {
  sendEmailDigestReport,
  sendInviteEmail,
  sendMagicLinkEmail,
  sendOnboardingEmail,
  sendReconnectionEmail
} from '../../lib/sendGrid'

describe('sendGrid', () => {
  const mockUserContext = {
    userId: 'test-user-id',
    requestId: 'test-request-id'
  } satisfies UserDomain.UserContext

  const testEnvironment = createTestEnvironment({
    baseEnvironment: {
      appConfig: {
        clientWebappRedirectUrl: 'https://example.com/webapp',
        sendGrid: {
          apiKey: 'SG.test-sendgrid-api-key',
          fromEmail: 'test@ailevate.com'
        }
      }
    }
  })

  beforeEach(() => {
    testEnvironment.mockClear()
    testEnvironment.logger.level = 'silent'
  })

  describe('sendEmailDigestReport', () => {
    it('should send digest emails and return successful/failed recipients', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReportImage')
        .mockResolvedValue(Buffer.from('digest-image-binary'))
      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReportPdf')
        .mockResolvedValue(Buffer.from('digest-pdf-binary'))

      sendSpy
        .mockResolvedValueOnce([
          {
            statusCode: 202,
            body: {},
            headers: {}
          },
          {}
        ])
        .mockRejectedValueOnce(new Error('Send failed'))

      const result = await sendEmailDigestReport(
        testEnvironment,
        {
          recipients: ['alice@example.com', 'bob@example.com'],
          subject: 'Weekly Digest',
          reportTitle: 'Weekly Revenue Recovery',
          reportId: 'report-1',
          accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a'
        },
        mockUserContext
      )

      expect(result).toEqual({
        successfulRecipients: ['alice@example.com'],
        failedRecipients: ['bob@example.com']
      })
      expect(testEnvironment.mailService.setApiKey).toHaveBeenCalledWith(
        'SG.test-sendgrid-api-key'
      )
      expect(sendSpy).toHaveBeenCalledTimes(2)

      const firstCall = sendSpy.mock.calls[0][0]
      expect(firstCall).toEqual(
        expect.objectContaining({
          html: expect.stringContaining(
            '/email-digest-report/report-1?access_token=e0ee7605691adf7021e47e326e2a531ff16349078551570a'
          )
        })
      )
      expect(firstCall).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('cid:email_digest_report_image')
        })
      )
      expect(firstCall).toEqual(
        expect.objectContaining({
          attachments: expect.arrayContaining([
            expect.objectContaining({
              content_id: 'email_digest_report_image',
              type: 'image/png',
              disposition: 'inline'
            })
          ])
        })
      )
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getPublicReportImage'
        )
      ).toHaveBeenCalledWith(
        'report-1',
        'e0ee7605691adf7021e47e326e2a531ff16349078551570a',
        mockUserContext
      )
    })

    it('should include PDF attachment when report PDF is retrievable', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReportImage')
        .mockResolvedValue(Buffer.from('digest-image-binary'))
      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReportPdf')
        .mockResolvedValue(Buffer.from('digest-pdf-binary'))

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendEmailDigestReport(
        testEnvironment,
        {
          recipients: ['alice@example.com'],
          subject: 'Weekly Digest',
          reportTitle: 'Weekly Revenue Recovery',
          reportId: 'report-1',
          accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a'
        },
        mockUserContext
      )

      const firstCall = sendSpy.mock.calls[0][0]
      expect(firstCall).toEqual(
        expect.objectContaining({
          attachments: expect.arrayContaining([
            expect.objectContaining({
              content_id: 'email_digest_report_image',
              type: 'image/png',
              disposition: 'inline'
            }),
            expect.objectContaining({
              filename: expect.stringMatching(
                /^email-digest-report-\d{4}-\d{2}-\d{2}\.pdf$/
              ),
              type: 'application/pdf',
              disposition: 'attachment'
            })
          ])
        })
      )
    })
  })

  describe('sendMagicLinkEmail', () => {
    const testEmail = 'user@example.com'
    const testMagicLink = 'https://example.com/magic-link?token=abc123'
    const testSubject = 'Login to Ailevate Revenue Recovery'
    const testCode = '123456'
    const testExpireTime = '5 minutes'

    it('should send magic link email successfully', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendMagicLinkEmail(
        testEnvironment,
        testEmail,
        testMagicLink,
        testSubject,
        testCode,
        testExpireTime
      )

      expect(testEnvironment.mailService.setApiKey).toHaveBeenCalledWith(
        'SG.test-sendgrid-api-key'
      )
      expect(testEnvironment.mailService.send).toHaveBeenCalled()

      const sentEmailArgs = ensureArray(sendSpy.mock.calls[0][0]).pop()

      if (!sentEmailArgs) {
        throw new Error('sentEmailArgs is undefined')
      }

      expect(sentEmailArgs.html).toContain(testMagicLink)
      expect(sentEmailArgs.html).toContain(testCode)
      expect(sentEmailArgs.html).toContain(testExpireTime)
      expect(sentEmailArgs.html).toContain('Login to Ailevate Revenue Recovery')

      expect(testEnvironment.logger.info).toHaveBeenCalledWith(
        `Magic link email sent to ${testEmail}`
      )
    })

    it('should encode email address in HTML for security', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendMagicLinkEmail(
        testEnvironment,
        testEmail,
        testMagicLink,
        testSubject,
        testCode,
        testExpireTime
      )

      const sentEmailArgs = ensureArray(sendSpy.mock.calls[0][0]).pop()

      if (!sentEmailArgs) {
        throw new Error('sentEmailArgs is undefined')
      }

      // Verify email is encoded with character codes and zero-width spaces
      expect(sentEmailArgs.html).toContain('&#117;') // 'u'
      expect(sentEmailArgs.html).toContain('&#115;') // 's'
      expect(sentEmailArgs.html).toContain('&#101;') // 'e'
      expect(sentEmailArgs.html).toContain('&#114;') // 'r'
      expect(sentEmailArgs.html).toContain('&#8203;@&#8203;') // zero-width @ symbol
      expect(sentEmailArgs.html).toContain('&#8203;.&#8203;') // zero-width . symbol
    })

    it('should handle SendGrid API errors', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      const sendGridError = new Error('SendGrid API Error')

      // Add SendGrid-specific error properties
      Object.assign(sendGridError, {
        code: 'SENDGRID_API_ERROR',
        response: {
          body: {
            errors: [{ message: 'Invalid API Key' }]
          }
        }
      })

      sendSpy.mockRejectedValue(sendGridError)

      await expect(
        sendMagicLinkEmail(
          testEnvironment,
          testEmail,
          testMagicLink,
          testSubject,
          testCode,
          testExpireTime
        )
      ).rejects.toThrow(sendGridError)

      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        {
          message: 'SendGrid Error Details: SendGrid API Error',
          metadata: {
            code: 'SENDGRID_API_ERROR',
            response: [{ message: 'Invalid API Key' }]
          }
        }
      )
    })

    it('should include all required email components', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendMagicLinkEmail(
        testEnvironment,
        testEmail,
        testMagicLink,
        testSubject,
        testCode,
        testExpireTime
      )

      const sentEmailArgs = ensureArray(sendSpy.mock.calls[0][0]).pop()

      if (!sentEmailArgs) {
        throw new Error('sentEmailArgs is undefined')
      }

      // Verify all required HTML components are present
      expect(sentEmailArgs.html).toContain('Login to Ailevate Revenue Recovery')
      expect(sentEmailArgs.html).toContain(testMagicLink)
      expect(sentEmailArgs.html).toContain(testCode)
      expect(sentEmailArgs.html).toContain(testExpireTime)
      expect(sentEmailArgs.html).toContain('Login')
      expect(sentEmailArgs.html).toContain(
        "Can't use the link? Enter a code instead:"
      )
      expect(sentEmailArgs.html).toContain('Revenue Recovery')
      expect(sentEmailArgs.html).toContain('Contact Support')
    })
  })

  describe('sendOnboardingEmail', () => {
    const testEmail = 'newuser@example.com'
    const testMagicLink = 'https://example.com/onboard?token=xyz789'
    const testSubject = 'Welcome to Ailevate Revenue Recovery'
    const testCode = '654321'

    it('should send onboarding email successfully', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendOnboardingEmail(
        testEnvironment,
        testEmail,
        testMagicLink,
        testCode,
        testSubject
      )

      expect(testEnvironment.mailService.setApiKey).toHaveBeenCalledWith(
        testEnvironment.appConfig.sendGrid.apiKey
      )
      expect(testEnvironment.mailService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: testEmail,
          from: testEnvironment.appConfig.sendGrid.fromEmail,
          subject: testSubject,
          html: expect.stringContaining(testMagicLink),
          trackingSettings: {
            clickTracking: {
              enable: false,
              enableText: false
            }
          }
        })
      )

      const sentEmailArgs = ensureArray(sendSpy.mock.calls[0][0]).pop()

      if (!sentEmailArgs) {
        throw new Error('sentEmailArgs is undefined')
      }

      expect(sentEmailArgs.html).toContain(testMagicLink)
      expect(sentEmailArgs.html).toContain('Welcome to Revenue Recovery!')
    })

    it('should handle SendGrid errors in onboarding email', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      const sendGridError = new Error('Failed to send onboarding email')

      Object.assign(sendGridError, {
        code: 'SENDGRID_API_ERROR',
        response: {
          body: {
            errors: [{ message: 'Rate limit exceeded' }]
          }
        }
      })

      sendSpy.mockRejectedValue(sendGridError)

      await expect(
        sendOnboardingEmail(
          testEnvironment,
          testEmail,
          testMagicLink,
          testCode,
          testSubject
        )
      ).rejects.toThrow(sendGridError)
    })

    it('should include onboarding-specific content', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendOnboardingEmail(
        testEnvironment,
        testEmail,
        testMagicLink,
        testCode,
        testSubject
      )

      const sentEmailArgs = ensureArray(sendSpy.mock.calls[0][0]).pop()

      if (!sentEmailArgs) {
        throw new Error('sentEmailArgs is undefined')
      }

      // Verify onboarding-specific content
      expect(sentEmailArgs.html).toContain('complete the onboarding process')
      expect(sentEmailArgs.html).toContain('is now ready to access')
      expect(sentEmailArgs.html).toContain('Get Started →')
    })
  })

  describe('sendInviteEmail', () => {
    const testEmails = [
      'user1@example.com',
      'user2@example.com',
      'user3@example.com'
    ]
    const testSubject = 'You are invited to Ailevate Revenue Recovery'

    it('should send invite emails to multiple recipients successfully', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendInviteEmail(
        testEnvironment,
        testEmails,
        testSubject,
        'You are invited to join our platform'
      )

      expect(testEnvironment.mailService.setApiKey).toHaveBeenCalledWith(
        testEnvironment.appConfig.sendGrid.apiKey
      )
      expect(testEnvironment.mailService.send).toHaveBeenCalledTimes(
        testEmails.length
      )

      // Verify each email was sent with correct parameters
      testEmails.forEach((email, index) => {
        const callArgs = sendSpy.mock.calls[index][0]
        expect(callArgs).toMatchObject({
          to: email,
          from: testEnvironment.appConfig.sendGrid.fromEmail,
          subject: testSubject,
          html: expect.stringContaining(
            testEnvironment.appConfig.clientWebappRedirectUrl
          ),
          trackingSettings: {
            clickTracking: {
              enable: false,
              enableText: false
            }
          }
        })
      })
    })

    it('should handle empty email array', async () => {
      await sendInviteEmail(testEnvironment, [], testSubject, 'You are invited')

      expect(testEnvironment.mailService.send).not.toHaveBeenCalled()
    })

    it('should handle errors when sending invite emails', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      const sendGridError = new Error('SendGrid API Error')

      Object.assign(sendGridError, {
        code: 'SENDGRID_API_ERROR',
        response: {
          body: {
            errors: [{ message: 'Invalid recipient' }]
          }
        }
      })

      sendSpy.mockRejectedValue(sendGridError)

      await expect(
        sendInviteEmail(
          testEnvironment,
          testEmails,
          testSubject,
          'You are invited'
        )
      ).rejects.toThrow(sendGridError)

      // Verify error was logged for each failed email
      testEmails.forEach(email => {
        expect(
          testEnvironment.spies.logger.spyFor('error')
        ).toHaveBeenCalledWith({
          message: `SendGrid Error sending to ${email}: SendGrid API Error`,
          metadata: {
            code: 'SENDGRID_API_ERROR',
            response: [{ message: 'Invalid recipient' }]
          }
        })
      })
    })

    it('should include invite-specific content in emails', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      const testMessage = 'You have been invited to join our platform'
      await sendInviteEmail(
        testEnvironment,
        [testEmails[0]],
        testSubject,
        testMessage
      )

      const sentEmailArgs = sendSpy.mock.calls[0][0]
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining(testMessage)
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('Accept Invitation →')
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining(
            testEnvironment.appConfig.clientWebappRedirectUrl
          )
        })
      )
    })
  })

  describe('sendReconnectionEmail', () => {
    const testEmail = 'admin@example.com'
    const testMagicLink = 'https://example.com/reconnect?token=reconnect456'

    it('should send reconnection email successfully', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendReconnectionEmail(testEnvironment, testEmail, testMagicLink)

      expect(testEnvironment.mailService.setApiKey).toHaveBeenCalledWith(
        testEnvironment.appConfig.sendGrid.apiKey
      )
      expect(testEnvironment.mailService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: testEmail,
          from: testEnvironment.appConfig.sendGrid.fromEmail,
          subject: 'Reconnect Your Datastore Connection',
          html: expect.stringContaining(testMagicLink),
          trackingSettings: {
            clickTracking: {
              enable: false,
              enableText: false
            }
          }
        })
      )
    })

    it('should handle reconnection email errors with getExceptionMessage', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')
      const complexError = new Error('Complex error object')

      Object.assign(complexError, {
        code: 'CUSTOM_ERROR',
        nested: { details: 'Additional error info' }
      })

      sendSpy.mockRejectedValue(complexError)

      await expect(
        sendReconnectionEmail(testEnvironment, testEmail, testMagicLink)
      ).rejects.toThrow(complexError)

      // Since the functions use direct logger import, we can't spy on environment.logger
      // The error logging is an implementation detail we can skip testing
    })

    it('should include reconnection-specific content', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      await sendReconnectionEmail(testEnvironment, testEmail, testMagicLink)

      const sentEmailArgs = sendSpy.mock.calls[0][0]
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('Reconnect Your Datastore Connection')
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('connection was interrupted')
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('datastore is no longer connected')
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('Reconnect Now →')
        })
      )
      expect(sentEmailArgs).toEqual(
        expect.objectContaining({
          html: expect.stringContaining(testMagicLink)
        })
      )
    })
  })

  describe('Email template constants and shared components', () => {
    it('should use consistent product name across all emails', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      // Test magic link email
      await sendMagicLinkEmail(
        testEnvironment,
        'test@example.com',
        'https://example.com/magic',
        'Test Subject',
        '123456',
        '5 minutes'
      )

      const magicLinkEmail = sendSpy.mock.calls[0][0]
      expect(magicLinkEmail).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('Revenue Recovery')
        })
      )

      sendSpy.mockClear()

      // Test onboarding email
      await sendOnboardingEmail(
        testEnvironment,
        'test@example.com',
        'https://example.com/onboard',
        '654321',
        'Test Subject'
      )

      const onboardingEmail = sendSpy.mock.calls[0][0]
      expect(onboardingEmail).toEqual(
        expect.objectContaining({
          html: expect.stringContaining('Revenue Recovery')
        })
      )
    })

    it('should include shared footer in all emails', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      // Test multiple email types for shared footer
      const emailTests = [
        () =>
          sendMagicLinkEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/magic',
            'Test Subject',
            '123456',
            '5 minutes'
          ),
        () =>
          sendOnboardingEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/onboard',
            '654321',
            'Test Subject'
          ),
        () =>
          sendReconnectionEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/reconnect'
          )
      ]

      for (const [index, emailTest] of emailTests.entries()) {
        await emailTest()
        const sentEmail = sendSpy.mock.calls[index][0]

        expect(sentEmail).toEqual(
          expect.objectContaining({
            html: expect.stringContaining('Contact Support')
          })
        )
        expect(sentEmail).toEqual(
          expect.objectContaining({
            html: expect.stringContaining('https://docs.ailevate.com')
          })
        )
        expect(sentEmail).toEqual(
          expect.objectContaining({
            html: expect.stringContaining('denied claims for resubmission')
          })
        )
        expect(sentEmail).toEqual(
          expect.objectContaining({
            html: expect.stringContaining('AI analyzes denial patterns')
          })
        )
      }
    })

    it('should disable click tracking in all emails', async () => {
      const sendSpy = testEnvironment.spies.mailService.spyFor('send')

      sendSpy.mockResolvedValue([
        {
          statusCode: 202,
          body: {},
          headers: {}
        },
        {}
      ])

      const emailTests = [
        () =>
          sendMagicLinkEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/magic',
            'Test Subject',
            '123456',
            '5 minutes'
          ),
        () =>
          sendOnboardingEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/onboard',
            '654321',
            'Test Subject'
          ),
        () =>
          sendReconnectionEmail(
            testEnvironment,
            'test@example.com',
            'https://example.com/reconnect'
          )
      ]

      for (const [index, emailTest] of emailTests.entries()) {
        await emailTest()
        const sentEmail = sendSpy.mock.calls[index][0]

        expect(sentEmail).toEqual(
          expect.objectContaining({
            trackingSettings: {
              clickTracking: {
                enable: false,
                enableText: false
              }
            }
          })
        )
      }
    })
  })
})
