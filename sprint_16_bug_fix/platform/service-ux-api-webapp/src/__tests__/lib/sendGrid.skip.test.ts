// // Define constants for testing
// const TEST_API_KEY = 'test_key'
// const TEST_FROM_EMAIL = 'test@example.com'
// const EMAIL_SUBJECT = 'Login to Ailevate Revenue Recovery'

// // Mock config for testing
// jest.mock('../../config', () => {
//   return {
//     appConfig: {
//       sendGrid: {
//         apiKey: TEST_API_KEY,
//         fromEmail: TEST_FROM_EMAIL
//       }
//     }
//   }
// })

// import { logger } from '../../lib/logger'
// // Importing the code under test
// import { sendMagicLinkEmail, sendOnboardingEmail } from '../../lib/sendGrid'

// // Mock @sendgrid/mail
// jest.mock('@sendgrid/mail', () => ({
//   setApiKey: jest.fn(),
//   send: jest.fn()
// }))

// jest.mock('../../lib/logger')

// describe('sendGrid', () => {
//   let sgMail: any

//   beforeEach(() => {
//     // Clear mocks between tests
//     jest.clearAllMocks()

//     // Get the mocked module
//     sgMail = require('@sendgrid/mail')
//   })

//   describe('sendMagicLinkEmail', () => {
//     it('sends an email with the correct parameters', async () => {
//       // Setup
//       const email = 'test@example.com'
//       const magicLink = 'https://example.com/magic-link-token'
//       const subject = 'Test Magic Link'
//       const code = '123456'
//       const expire_time = '5 minutes'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValueOnce({})

//       // Call the function
//       await sendMagicLinkEmail(email, magicLink, subject, code, expire_time)

//       // Verify API key was set
//       expect(sgMail.setApiKey).toHaveBeenCalledWith(TEST_API_KEY)

//       // Verify email was sent with correct basic parameters
//       expect(sgMail.send).toHaveBeenCalledWith(
//         expect.objectContaining({
//           to: email,
//           from: TEST_FROM_EMAIL,
//           subject,
//           trackingSettings: {
//             clickTracking: {
//               enable: false,
//               enableText: false
//             }
//           }
//         })
//       )

//       // Verify HTML content contains required elements
//       const sentEmail = sgMail.send.mock.calls[0][0]
//       // The email address in the HTML is encoded for security
//       const encodedEmail =
//         '&#116;&#101;&#115;&#116;&#8203;@&#8203;&#101;&#120;&#97;&#109;&#112;&#108;&#101;&#8203;.&#8203;&#99;&#111;&#109;'
//       expect(sentEmail.html).toContain(encodedEmail)
//       expect(sentEmail.html).toContain(magicLink)
//       expect(sentEmail.html).toContain(code)
//       expect(sentEmail.html).toContain(expire_time)
//       expect(sentEmail.html).toContain(EMAIL_SUBJECT)

//       // Verify logging
//       expect(logger.info).toHaveBeenCalledWith(
//         `Magic link email sent to ${email}`
//       )
//     })

//     it('handles sending errors appropriately', async () => {
//       // Setup
//       const email = 'test@example.com'
//       const magicLink = 'https://example.com/magic-link-token'
//       const subject = 'Test Magic Link'
//       const code = '123456'
//       const expire_time = '5 minutes'

//       // Create mock error with SendGrid structure
//       const mockError = new Error('Failed to send email')
//       ;(mockError as any).code = 'SENDGRID_API_ERROR'
//       ;(mockError as any).response = {
//         body: {
//           errors: [{ message: 'Invalid email', field: 'to', help: null }]
//         }
//       }

//       // Mock failed email sending
//       sgMail.send.mockRejectedValueOnce(mockError)

//       // Call the function and expect it to reject
//       await expect(
//         sendMagicLinkEmail(email, magicLink, subject, code, expire_time)
//       ).rejects.toEqual(mockError)

//       // Verify error logging

//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error Details: Failed to send email',
//         metadata: {
//           code: 'SENDGRID_API_ERROR',
//           response: [{ message: 'Invalid email', field: 'to', help: null }]
//         }
//       })
//     })

//     it('handles non-Error objects in error handling', async () => {
//       // Setup
//       const email = 'test@example.com'
//       const magicLink = 'https://example.com/magic-link-token'
//       const subject = 'Test Magic Link'
//       const code = '123456'
//       const expire_time = '5 minutes'

//       // Create mock non-Error object
//       const mockError = 'String error message'

//       // Mock failed email sending with non-Error
//       sgMail.send.mockRejectedValueOnce(mockError)

//       // Call the function and expect it to reject
//       await expect(
//         sendMagicLinkEmail(email, magicLink, subject, code, expire_time)
//       ).rejects.toEqual(mockError)

//       // Verify error logging handles non-Error objects
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error Details: String error message',
//         metadata: {
//           code: undefined,
//           response: undefined
//         }
//       })
//     })

//     it('uses the SEND_GRID_FROM value when available', async () => {
//       // Setup
//       const email = 'test@example.com'
//       const magicLink = 'https://example.com/magic-link-token'
//       const subject = 'Test Magic Link'
//       const code = '123456'
//       const expire_time = '5 minutes'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValueOnce({})

//       // Call the function
//       await sendMagicLinkEmail(email, magicLink, subject, code, expire_time)

//       // Verify email content has correct from value
//       expect(sgMail.send).toHaveBeenCalledWith(
//         expect.objectContaining({
//           from: TEST_FROM_EMAIL
//         })
//       )
//     })
//   })

//   describe('sendOnboardingEmail', () => {
//     it('sends an onboarding email with the correct parameters', async () => {
//       // Setup
//       const email = 'newuser@example.com'
//       const magicLink = 'https://example.com/onboarding-token'
//       const subject = 'Setup Revenue Recovery'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValueOnce({})

//       // Call the function
//       await sendOnboardingEmail(email, magicLink, subject)

//       // Verify API key was set
//       expect(sgMail.setApiKey).toHaveBeenCalledWith(TEST_API_KEY)

//       // Verify email was sent with correct basic parameters
//       expect(sgMail.send).toHaveBeenCalledWith(
//         expect.objectContaining({
//           to: email,
//           from: TEST_FROM_EMAIL,
//           subject,
//           trackingSettings: {
//             clickTracking: {
//               enable: false,
//               enableText: false
//             }
//           }
//         })
//       )

//       // Verify HTML content contains required elements
//       const sentEmail = sgMail.send.mock.calls[0][0]
//       expect(sentEmail.html).toContain(magicLink)
//       expect(sentEmail.html).toContain(
//         "You've been invited to Revenue Recovery"
//       )
//       expect(sentEmail.html).toContain(
//         'Click on the button below to get started.'
//       )
//       expect(sentEmail.html).toContain(
//         'uses AI to identify and prepare your denied claims for resubmission'
//       )

//       // Verify logging
//       expect(logger.info).toHaveBeenCalledWith(
//         `Magic link email sent to ${email}`
//       )
//     })

//     it('handles sending errors appropriately for onboarding emails', async () => {
//       // Setup
//       const email = 'newuser@example.com'
//       const magicLink = 'https://example.com/onboarding-token'
//       const subject = 'Setup Revenue Recovery'

//       // Create mock error with SendGrid structure
//       const mockError = new Error('Failed to send onboarding email')
//       ;(mockError as any).code = 'SENDGRID_API_ERROR'
//       ;(mockError as any).response = {
//         body: {
//           errors: [{ message: 'Invalid email', field: 'to', help: null }]
//         }
//       }

//       // Mock failed email sending
//       sgMail.send.mockRejectedValueOnce(mockError)

//       // Call the function and expect it to reject
//       await expect(
//         sendOnboardingEmail(email, magicLink, subject)
//       ).rejects.toEqual(mockError)

//       // Verify error logging
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error Details: Failed to send onboarding email',
//         metadata: {
//           code: 'SENDGRID_API_ERROR',
//           response: [{ message: 'Invalid email', field: 'to', help: null }]
//         }
//       })
//     })

//     it('handles non-Error objects in onboarding email error handling', async () => {
//       // Setup
//       const email = 'newuser@example.com'
//       const magicLink = 'https://example.com/onboarding-token'
//       const subject = 'Setup Revenue Recovery'

//       // Create mock non-Error object
//       const mockError = { status: 400, message: 'Bad Request' }

//       // Mock failed email sending with non-Error
//       sgMail.send.mockRejectedValueOnce(mockError)

//       // Call the function and expect it to reject
//       await expect(
//         sendOnboardingEmail(email, magicLink, subject)
//       ).rejects.toEqual(mockError)

//       // Verify error logging handles non-Error objects
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error Details: [object Object]',
//         metadata: {
//           code: undefined,
//           response: undefined
//         }
//       })
//     })

//     it('contains proper onboarding-specific content', async () => {
//       // Setup
//       const email = 'setup@example.com'
//       const magicLink = 'https://example.com/setup-link'
//       const subject = 'Welcome to Revenue Recovery Setup'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValueOnce({})

//       // Call the function
//       await sendOnboardingEmail(email, magicLink, subject)

//       // Get the HTML content
//       const sentEmail = sgMail.send.mock.calls[0][0]

//       // Verify onboarding-specific content
//       expect(sentEmail.html).toContain(
//         "You've been invited to Revenue Recovery"
//       )
//       expect(sentEmail.html).toContain(
//         'Click on the button below to get started.'
//       )
//       expect(sentEmail.html).toContain(
//         'uses AI to identify and prepare your denied claims for resubmission'
//       )
//       expect(sentEmail.html).toContain('Accept Invitation →')

//       // Verify common elements are still present
//       expect(sentEmail.html).toContain('Need Help?')
//       expect(sentEmail.html).toContain('Contact Support')
//       expect(sentEmail.html).toContain('https://docs.ailevate.com')
//     })
//   })

//   describe('sendInviteEmail', () => {
//     // Import the function after mocks are setup
//     let sendInviteEmail: typeof import('../../lib/sendGrid').sendInviteEmail

//     beforeEach(async () => {
//       // Dynamically import after mocks
//       const module = await import('../../lib/sendGrid')
//       sendInviteEmail = module.sendInviteEmail
//     })

//     it('should send invite emails to multiple recipients successfully', async () => {
//       // Setup
//       const emails = [
//         'user1@example.com',
//         'user2@example.com',
//         'user3@example.com'
//       ]
//       const subject = 'You are invited to join our platform'
//       const message =
//         'Welcome to our team!\n\nPlease join us by clicking the link below.'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValue({})

//       // Call the function
//       await sendInviteEmail(emails, subject, message)

//       // Verify API key was set
//       expect(sgMail.setApiKey).toHaveBeenCalledWith(TEST_API_KEY)

//       // Verify email was sent to each recipient
//       expect(sgMail.send).toHaveBeenCalledTimes(3)

//       // Check each email call
//       emails.forEach((email, index) => {
//         expect(sgMail.send).toHaveBeenNthCalledWith(
//           index + 1,
//           expect.objectContaining({
//             to: email,
//             from: TEST_FROM_EMAIL,
//             subject: subject,
//             html: expect.stringContaining(subject),
//             trackingSettings: {
//               clickTracking: {
//                 enable: false,
//                 enableText: false
//               }
//             }
//           })
//         )
//       })

//       // Verify HTML content contains message with line breaks converted
//       const htmlContent = (sgMail.send as jest.Mock).mock.calls[0][0].html
//       expect(htmlContent).toContain(
//         'Welcome to our team!<br><br>Please join us by clicking the link below.'
//       )
//     })

//     it('should handle single email recipient', async () => {
//       // Setup
//       const emails = ['single@example.com']
//       const subject = 'Single invite'
//       const message = 'You are invited!'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValue({})

//       // Call the function
//       await sendInviteEmail(emails, subject, message)

//       // Verify single email sent
//       expect(sgMail.send).toHaveBeenCalledTimes(1)
//       expect(sgMail.send).toHaveBeenCalledWith(
//         expect.objectContaining({
//           to: 'single@example.com',
//           subject: 'Single invite'
//         })
//       )
//     })

//     it('should handle sendgrid error gracefully', async () => {
//       // Setup
//       const emails = ['error@example.com']
//       const subject = 'Test invite'
//       const message = 'Test message'
//       const sendGridError = new Error('SendGrid API Error')

//       // Mock SendGrid error
//       sgMail.send.mockRejectedValue(sendGridError)

//       // Call the function and expect it to throw
//       await expect(sendInviteEmail(emails, subject, message)).rejects.toThrow(
//         'SendGrid API Error'
//       )

//       // Verify error logging
//       expect(logger.error).toHaveBeenCalledWith({
//         message:
//           'SendGrid Error sending to error@example.com: SendGrid API Error',
//         metadata: {
//           code: undefined,
//           response: undefined
//         }
//       })
//     })

//     it('handles non-Error objects in invite email error handling', async () => {
//       // Setup
//       const emails = ['error@example.com']
//       const subject = 'Test invite'
//       const message = 'Test message'
//       const nonErrorObject = {
//         code: 'NETWORK_ERROR',
//         details: 'Connection failed'
//       }

//       // Mock SendGrid non-Error object
//       sgMail.send.mockRejectedValue(nonErrorObject)

//       // Call the function and expect it to throw
//       await expect(sendInviteEmail(emails, subject, message)).rejects.toEqual(
//         nonErrorObject
//       )

//       // Verify error logging handles non-Error objects
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error sending to error@example.com: [object Object]',
//         metadata: {
//           code: 'NETWORK_ERROR',
//           response: undefined
//         }
//       })
//     })

//     it('should continue sending to other recipients if one fails', async () => {
//       // Setup
//       const emails = [
//         'success@example.com',
//         'fail@example.com',
//         'success2@example.com'
//       ]
//       const subject = 'Test invite'
//       const message = 'Test message'

//       // Mock mixed success/failure
//       sgMail.send
//         .mockResolvedValueOnce({}) // First email succeeds
//         .mockRejectedValueOnce(new Error('SendGrid Error')) // Second email fails
//         .mockResolvedValueOnce({}) // Third email succeeds

//       // Call the function and expect it to throw due to failure
//       await expect(sendInviteEmail(emails, subject, message)).rejects.toThrow(
//         'SendGrid Error'
//       )

//       // Verify all emails were attempted
//       expect(sgMail.send).toHaveBeenCalledTimes(3)

//       // Verify success logging for successful emails
//       expect(logger.info).toHaveBeenCalledWith(
//         'Invite email sent to success@example.com'
//       )
//       expect(logger.info).toHaveBeenCalledWith(
//         'Invite email sent to success2@example.com'
//       )

//       // Verify error logging for failed email
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'SendGrid Error sending to fail@example.com: SendGrid Error',
//         metadata: {
//           code: undefined,
//           response: undefined
//         }
//       })
//     })

//     it('should format HTML correctly with table-based styling', async () => {
//       // Setup
//       const emails = ['test@example.com']
//       const subject = 'HTML Test'
//       const message = 'Line 1\nLine 2\n\nLine 4'

//       // Mock successful email sending
//       sgMail.send.mockResolvedValue({})

//       // Call the function
//       await sendInviteEmail(emails, subject, message)

//       // Get the HTML content
//       const htmlContent = (sgMail.send as jest.Mock).mock.calls[0][0].html

//       // Verify HTML structure uses table-based layout
//       expect(htmlContent).toContain(
//         '<table role="presentation" border="0" cellpadding="0" cellspacing="0"'
//       )
//       expect(htmlContent).toContain('font-family: Arial, sans-serif')
//       expect(htmlContent).toContain('HTML Test')
//       expect(htmlContent).toContain('Line 1<br>Line 2<br><br>Line 4')
//       expect(htmlContent).toContain('Contact Support')
//       expect(htmlContent).toContain('docs.ailevate.com')
//       expect(htmlContent).toContain('Start Configuration Setup →')
//     })
//   })
// })
