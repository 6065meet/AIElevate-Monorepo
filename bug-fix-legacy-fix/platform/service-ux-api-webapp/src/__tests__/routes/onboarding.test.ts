import request from 'supertest'
import {
  InternalServerError,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('onboarding routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const REQUEST_ID = 'test-req-id'
  const USER_ID = 'test-user-id'

  const buildApp = () => TestUtils.createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('POST /onboarding/magic-link/grant-access', () => {
    const validBody = {
      email: 'test@example.com'
    } satisfies OnboardingDomain.MagicLinkRequest

    it('success: sends onboarding magic link', async () => {
      const response = createFixture(
        OnboardingDomain.validators.OnboardingMagicLinkResponseSchema
      )

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkGrantAccess')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/magic-link/grant-access')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.onboardingController.spyFor(
          'magicLinkGrantAccess'
        )
      ).toHaveBeenCalledWith(validBody, REQUEST_ID)
    })

    it('error: returns error status', async () => {
      const error = Object.assign(new Error('Email service failed'), {
        status: 500
      })

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkGrantAccess')
        .mockRejectedValue(error)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/magic-link/grant-access')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Email service failed')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /onboarding/magic-link/verify', () => {
    it('success: verifies token and redirects', async () => {
      const redirectUrl = 'https://client.app/dashboard'

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkVerify')
        .mockResolvedValue(redirectUrl)

      const app = buildApp()
      const res = await request(app)
        .get('/onboarding/magic-link/verify')
        .query({ token: 'valid-token' })
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)

      expect(res.status).toBe(302)
      expect(res.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.onboardingController.spyFor('magicLinkVerify')
      ).toHaveBeenCalledWith(expect.any(Object), 'valid-token', REQUEST_ID)
    })

    it('error: redirects to error page', async () => {
      const errorUrl = 'https://client.app/error'

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkVerify')
        .mockResolvedValue(errorUrl)

      const app = buildApp()
      const res = await request(app)
        .get('/onboarding/magic-link/verify')
        .query({ token: 'invalid-token' })
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)

      expect(res.status).toBe(302)
      expect(res.headers.location).toBe(errorUrl)
    })
  })

  describe('POST /onboarding/magic-link/revoke', () => {
    const validBody = {
      email: 'test@example.com'
    } satisfies OnboardingDomain.MagicLinkRequest

    it('success: revokes onboarding session', async () => {
      const response = createFixture(
        OnboardingDomain.validators.OnboardingMagicLinkResponseSchema
      )

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkRevoke')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/magic-link/revoke')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.onboardingController.spyFor('magicLinkRevoke')
      ).toHaveBeenCalledWith(expect.any(Object), validBody, REQUEST_ID)
    })

    it('error: returns 404 when session not found', async () => {
      const error = new NotFoundError('Session not found')

      testEnvironment.spies.onboardingController
        .spyFor('magicLinkRevoke')
        .mockRejectedValue(error)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/magic-link/revoke')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Session not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /onboarding/onboarding-steps', () => {
    it('success: returns onboarding steps', async () => {
      const response = createFixture(
        OnboardingDomain.validators.OnboardingWizardGetResponseSchema
      )

      testEnvironment.spies.onboardingController
        .spyFor('getOnboardingSteps')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/onboarding/onboarding-steps')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.onboardingController.spyFor('getOnboardingSteps')
      ).toHaveBeenCalledWith(USER_ID, REQUEST_ID)
    })

    it('error: returns 404 when no steps found', async () => {
      const error = new NotFoundError('No onboarding steps found')

      testEnvironment.spies.onboardingController
        .spyFor('getOnboardingSteps')
        .mockRejectedValue(error)

      const app = buildApp()
      const res = await request(app)
        .get('/onboarding/onboarding-steps')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('No onboarding steps found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('PUT /onboarding/onboarding-steps', () => {
    const validBody = {
      steps: [
        { step: 'magiclink', completed: true },
        { step: 'security_settings', completed: false }
      ],
      completed: false
    } satisfies OnboardingDomain.OnboardingWizardUpdateRequest

    it('success: saves onboarding steps', async () => {
      const response = createFixture(
        OnboardingDomain.validators.OnboardingWizardUpdateResponseSchema
      )

      testEnvironment.spies.onboardingController
        .spyFor('saveOnboardingSteps')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .put('/onboarding/onboarding-steps')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.onboardingController.spyFor('saveOnboardingSteps')
      ).toHaveBeenCalledWith(validBody, USER_ID, REQUEST_ID)
    })

    it('error: returns validation error', async () => {
      const error = new ValidationError('Invalid step configuration')

      testEnvironment.spies.onboardingController
        .spyFor('saveOnboardingSteps')
        .mockRejectedValue(error)

      const app = buildApp()
      const res = await request(app)
        .put('/onboarding/onboarding-steps')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(400)
      expect(res.body.error).toContain('Invalid step configuration')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /onboarding/invite-users', () => {
    const validBody = {
      emails: ['user1@example.com', 'user2@example.com'],
      subject: 'You are invited!',
      message: 'Welcome to our platform.'
    } satisfies OnboardingDomain.InviteUsersRequest

    it('success: sends invitation emails', async () => {
      const response = createFixture(
        OnboardingDomain.validators.InviteUsersResponseSchema
      )

      testEnvironment.spies.onboardingController
        .spyFor('inviteUsers')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/invite-users')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.onboardingController.spyFor('inviteUsers')
      ).toHaveBeenCalledWith(validBody, USER_ID, REQUEST_ID)
    })

    it('error: returns email service error', async () => {
      const error = new InternalServerError('Email service unavailable')

      testEnvironment.spies.onboardingController
        .spyFor('inviteUsers')
        .mockRejectedValue(error)

      const app = buildApp()
      const res = await request(app)
        .post('/onboarding/invite-users')
        .set('x-request-id', REQUEST_ID)
        .set('x-user-id', USER_ID)
        .send(validBody)

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Email service unavailable')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
