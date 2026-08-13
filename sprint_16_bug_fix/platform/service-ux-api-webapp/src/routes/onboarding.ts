import { Router } from 'express'
import z from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { logger } from '../lib/logger'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

// Note: requireAuth is selectively applied to specific routes below

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /onboarding/magic-link/grant-access:
 *   post:
 *     summary: Grant onboarding access via magic link
 *     description: Create a persistent onboarding magic link and send it via email to the user
 *     tags:
 *       - Onboarding
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email address to send the onboarding magic link to
 *     responses:
 *       200:
 *         description: Onboarding magic link sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Onboarding magic link sent successfully"
 *       400:
 *         description: Invalid email format or validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/magic-link/grant-access',
  withValidators({
    method: 'post',
    path: '/onboarding/magic-link/grant-access',
    summary: 'Grant onboarding access via magic link',
    body: {
      description: 'Request body to send onboarding magic link',
      schema: OnboardingDomain.validators.MagicLinkRequestSchema
    },
    response: {
      description: 'Response schema for onboarding magic link grant access',
      schema: OnboardingDomain.validators.OnboardingMagicLinkResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully sent onboarding magic link',
      onError: 'Error sending onboarding magic link'
    }
  })(async ({ body, send, locals, userContext }) => {
    const result =
      await locals.environment.onboardingController.magicLinkGrantAccess(
        body,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /onboarding/magic-link/verify:
 *   get:
 *     summary: Verify onboarding magic link token
 *     description: Verify onboarding magic link token and establish persistent session
 *     tags:
 *       - Onboarding
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Magic link token to verify
 *     responses:
 *       302:
 *         description: Redirects to client application on success or error page on failure
 */
router.get(
  '/magic-link/verify',
  withValidators({
    method: 'get',
    path: '/onboarding/magic-link/verify',
    summary: 'Verify onboarding magic link',
    query: {
      description: 'Token required for onboarding magic link verification',
      schema: OnboardingDomain.validators.MagicLinkQuerySchema
    },
    response: {
      description: 'Redirects user to client application',
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully sent onboarding magic link',
      onError: 'Error sending onboarding magic link'
    }
  })(async ({ req, query, redirect, locals, userContext }) => {
    const result =
      await locals.environment.onboardingController.magicLinkVerify(
        req,
        query.token,
        userContext.requestId
      )

    redirect(result)
  })
)

/**
 * @swagger
 * /onboarding/magic-link/revoke:
 *   post:
 *     summary: Revoke onboarding session
 *     description: Revoke/invalidate the onboarding session for the specified user
 *     tags:
 *       - Onboarding
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email address of the user to revoke onboarding access for
 *     responses:
 *       200:
 *         description: Onboarding session revoked successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Onboarding session revoked successfully"
 *       400:
 *         description: Invalid email format or validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       404:
 *         description: Session not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/magic-link/revoke',
  withValidators({
    method: 'post',
    path: '/onboarding/magic-link/revoke',
    summary: 'Revoke onboarding session',
    body: {
      description: 'Request body to send onboarding magic link',
      schema: OnboardingDomain.validators.MagicLinkRequestSchema
    },
    response: {
      description: 'Response schema for onboarding magic link revoke',
      schema: OnboardingDomain.validators.OnboardingMagicLinkResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully revoked onboarding session',
      onError: 'Error revoking onboarding session'
    }
  })(async ({ req, body, send, locals, userContext }) => {
    const result =
      await locals.environment.onboardingController.magicLinkRevoke(
        req,
        body,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /onboarding/onboarding-steps:
 *   get:
 *     summary: Get onboarding steps for the current user
 *     description: Retrieve the current onboarding wizard state including completion status and individual step progress
 *     tags:
 *       - Onboarding
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Onboarding wizard state retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 completed:
 *                   type: boolean
 *                   description: Whether the entire onboarding process is completed
 *                   example: false
 *                 steps:
 *                   type: array
 *                   description: Array of individual onboarding steps with their completion status
 *                   items:
 *                     type: object
 *                     properties:
 *                       step:
 *                         type: string
 *                         enum: ['magiclink', 'security_settings', 'create_organization', 'invite_users']
 *                         description: The onboarding step identifier
 *                         example: 'magiclink'
 *                       completed:
 *                         type: boolean
 *                         description: Whether this specific step is completed
 *                         example: true
 *                     required:
 *                       - step
 *                       - completed
 *                   minItems: 1
 *               required:
 *                 - completed
 *                 - steps
 *               example:
 *                 completed: false
 *                 steps:
 *                   - step: 'magiclink'
 *                     completed: true
 *                   - step: 'security_settings'
 *                     completed: true
 *                   - step: 'create_organization'
 *                     completed: false
 *                   - step: 'invite_users'
 *                     completed: false
 *       401:
 *         description: User not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Authentication required'
 *       404:
 *         description: Onboarding steps not found for user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Onboarding steps document not found'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Internal server error'
 */
router.get(
  '/onboarding-steps',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/onboarding/onboarding-steps',
    summary: 'Get onboarding steps for the current user',
    response: {
      schema: OnboardingDomain.validators.OnboardingWizardGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved onboarding steps',
      onError: 'Error retrieving onboarding steps'
    }
  })(async ({ send, locals, userContext }) => {
    const result =
      await locals.environment.onboardingController.getOnboardingSteps(
        userContext.userId,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /onboarding/onboarding-steps:
 *   put:
 *     summary: Update onboarding steps for the current user
 *     description: Update the onboarding wizard state by saving progress for individual steps and overall completion status
 *     tags:
 *       - Onboarding
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       description: Onboarding wizard state with completion status and step progress
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               completed:
 *                 type: boolean
 *                 description: Whether the entire onboarding process is completed
 *                 example: false
 *               steps:
 *                 type: array
 *                 description: Array of onboarding steps with their completion status
 *                 items:
 *                   type: object
 *                   properties:
 *                     step:
 *                       type: string
 *                       enum: ['magiclink', 'security_settings', 'create_organization', 'invite_users']
 *                       description: The onboarding step identifier
 *                       example: 'magiclink'
 *                     completed:
 *                       type: boolean
 *                       description: Whether this specific step is completed
 *                       example: true
 *                   required:
 *                     - step
 *                     - completed
 *                 minItems: 1
 *             required:
 *               - completed
 *               - steps
 *             example:
 *               completed: false
 *               steps:
 *                 - step: 'magiclink'
 *                   completed: true
 *                 - step: 'security_settings'
 *                   completed: true
 *                 - step: 'create_organization'
 *                   completed: false
 *                 - step: 'invite_users'
 *                   completed: false
 *     responses:
 *       200:
 *         description: Onboarding steps updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 completed:
 *                   type: boolean
 *                   description: Whether the entire onboarding process is completed
 *                   example: false
 *                 steps:
 *                   type: array
 *                   description: Array of onboarding steps with their updated completion status
 *                   items:
 *                     type: object
 *                     properties:
 *                       step:
 *                         type: string
 *                         enum: ['magiclink', 'security_settings', 'create_organization', 'invite_users']
 *                         description: The onboarding step identifier
 *                         example: 'security_settings'
 *                       completed:
 *                         type: boolean
 *                         description: Whether this specific step is completed
 *                         example: true
 *                     required:
 *                       - step
 *                       - completed
 *                   minItems: 1
 *               required:
 *                 - completed
 *                 - steps
 *               example:
 *                 completed: false
 *                 steps:
 *                   - step: 'magiclink'
 *                     completed: true
 *                   - step: 'security_settings'
 *                     completed: true
 *                   - step: 'create_organization'
 *                     completed: true
 *                   - step: 'invite_users'
 *                     completed: false
 *       400:
 *         description: Validation error - invalid request body format or missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Validation failed: steps is required'
 *       401:
 *         description: User not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Authentication required'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: 'Failed to save onboarding steps'
 */
router.put(
  '/onboarding-steps',
  requireAuth,
  withValidators({
    method: 'put',
    path: '/onboarding/onboarding-steps',
    summary: 'Save onboarding steps for the current user',
    body: {
      schema: OnboardingDomain.validators.OnboardingWizardUpdateRequestSchema
    },
    response: {
      schema: OnboardingDomain.validators.OnboardingWizardUpdateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully saved onboarding steps',
      onError: 'Error saving onboarding steps'
    }
  })(async ({ body, send, locals, userContext }) => {
    const result =
      await locals.environment.onboardingController.saveOnboardingSteps(
        body,
        userContext.userId,
        userContext.requestId
      )

    logger.info({
      message: 'Status of onboarding steps saved',
      metadata: {
        requestId: userContext.requestId,
        userId: userContext.userId,
        completed: result.completed,
        stepsState: result
      }
    })

    send(result)
  })
)

/**
 * @swagger
 * /onboarding/invite-users:
 *   post:
 *     summary: Send invite emails to users
 *     description: Send invitation emails to a list of users with custom subject and message
 *     tags:
 *       - Onboarding
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               emails:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *                 description: List of email addresses to send invitations to
 *                 minItems: 1
 *               subject:
 *                 type: string
 *                 description: Email subject line
 *                 minLength: 1
 *               message:
 *                 type: string
 *                 description: Email message content
 *                 minLength: 1
 *             required:
 *               - emails
 *               - subject
 *               - message
 *     responses:
 *       201:
 *         description: Invitations sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       400:
 *         description: Validation error
 *       500:
 *         description: Internal server error
 */
router.post(
  '/invite-users',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/onboarding/invite-users',
    summary: 'Send invite emails to users',
    body: {
      schema: OnboardingDomain.validators.InviteUsersRequestSchema
    },
    response: {
      schema: OnboardingDomain.validators.InviteUsersResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Invite emails operation completed',
      onError: 'Error sending invite emails'
    }
  })(async ({ body, send, locals, userContext }) => {
    const result = await locals.environment.onboardingController.inviteUsers(
      body,
      userContext.userId,
      userContext.requestId
    )

    logger.info({
      message: 'Successfully sent invite emails',
      metadata: {
        requestId: userContext.requestId,
        userId: userContext.userId,
        emailCount: body.emails.length,
        emails: body.emails,
        subject: body.subject
      }
    })

    send(result)
  })
)

export { router as onboardingRouter }
