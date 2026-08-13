import { type NextFunction, type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import type { RequestWithAuth } from '@/src/types/auth'
import { requireAuth } from '../middlewares/requireAuth'

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

export const router = Router()

router.use((req: Request, res: Response, next: NextFunction) => {
  const authReq = req as RequestWithAuth

  res.locals.environment.logger.info({
    message: `Auth request: [${new Date().toISOString()}] ${req.method} ${req.path}`,
    metadata: {
      isAuthenticated: authReq.isAuthenticated(),
      user: authReq.user?.user?.name,
      query: req.query
    }
  })

  next()
})

/**
 * @swagger
 * /auth/openid:
 *   get:
 *     summary: Initiate Microsoft OAuth login
 *     tags: [Auth]
 *     responses:
 *       302:
 *         description: Redirects to Microsoft login page.
 */
router.get(
  '/openid',
  withValidators({
    method: 'get',
    path: '/auth/openid',
    summary: 'Initiate Microsoft OAuth login',
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully started OpenID flow',
      onError: 'Error starting OpenID flow'
    }
  })(async ({ req, next, locals, redirect }) => {
    const isEntraTest = req.query.entraTest === 'true'

    // Skip auth check for test flow — the admin's session would short-circuit
    if (!isEntraTest) {
      const authenticatedRedirectUrl =
        locals.environment.authController.getOpenIdRedirectIfAuthenticated(req)

      if (authenticatedRedirectUrl) {
        redirect(authenticatedRedirectUrl)
        return
      }
    }

    const redirectUrl = isEntraTest
      ? await locals.environment.authEntraConfigurationController.startEntraTestAuth(
          req,
          next
        )
      : await locals.environment.authController.startOpenIdAuthentication(
          req,
          next
        )

    if (redirectUrl) {
      redirect(redirectUrl)
    }
  })
)

/**
 * @swagger
 * /auth/openid/return:
 *   get:
 *     summary: OAuth callback endpoint
 *     tags: [Auth]
 *     responses:
 *       302:
 *         description: Redirects to protected page on success or home on failure.
 */
router.get(
  '/openid/return',
  withValidators({
    method: 'get',
    path: '/auth/openid/return',
    summary: 'OAuth callback endpoint',
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully handled OpenID callback',
      onError: 'Error handling OpenID callback'
    }
  })(async ({ req, next, locals, redirect }) => {
    const isTestFlow = req.session.entraTestResult?.status === 'pending'

    const redirectUrl = isTestFlow
      ? await locals.environment.authEntraConfigurationController.handleEntraTestAuthReturn(
          req,
          next
        )
      : await locals.environment.authController.handleOpenIdReturn(req, next)

    redirect(redirectUrl)
  })
)

/**
 * @swagger
 * /auth/logout:
 *   get:
 *     summary: Logs the user out
 *     tags: [Auth]
 *     responses:
 *       204:
 *         description: Logout completed successfully.
 */
router.get(
  '/logout',
  withValidators({
    method: 'get',
    path: '/auth/logout',
    summary: 'Logs the user out',
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully logged out user',
      onError: 'Error logging out user'
    }
  })(async ({ req, sendStatus, locals }) => {
    await locals.environment.authController.logout(req as RequestWithAuth)

    sendStatus(204)
  })
)

/**
 * @swagger
 * /auth/request-magic-link:
 *   post:
 *     summary: Request a magic link login
 *     tags: [Auth]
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
 *     responses:
 *       200:
 *         description: Magic link sent successfully
 *       400:
 *         description: Invalid email format
 *       403:
 *         description: Access forbidden by policy
 *       500:
 *         description: Server error
 */
router.post(
  '/request-magic-link',
  withValidators({
    method: 'post',
    path: '/auth/request-magic-link',
    summary: 'Request a magic link login',
    body: {
      schema: LoginDomain.validators.MagicLinkEmailCreateRequestSchema
    },
    response: {
      schema: LoginDomain.validators.MagicLinkEmailCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully handled magic link request',
      onError: 'Error handling magic link request'
    }
  })(async ({ req, body, locals, userContext, send }) => {
    const requestId = userContext.requestId || 'unknown'

    const result = await locals.environment.authController.requestMagicLink(
      req,
      body,
      requestId
    )

    send(result)
  })
)

/**
 * @swagger
 * /auth/verify-magic-link:
 *   get:
 *     summary: Verify magic link token
 *     tags: [Auth]
 *     parameters:
 *       - in: query
 *         name: token
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: code
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       302:
 *         description: Redirects to protected page on success or error page on failure.
 */
router.get(
  '/verify-magic-link',
  withValidators({
    method: 'get',
    path: '/auth/verify-magic-link',
    summary: 'Verify magic link token',
    query: {
      schema: LoginDomain.validators.MagicLinkEmailVerifyQuerySchema
    },
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully verified magic link',
      onError: 'Error verifying magic link'
    }
  })(async ({ req, query, locals, userContext, redirect }) => {
    const requestId = userContext.requestId || 'magic-link-verify'

    const redirectUrl = await locals.environment.authController.verifyMagicLink(
      req,
      query,
      requestId
    )

    redirect(redirectUrl)
  })
)

/**
 * @swagger
 * /auth/{type}:
 *   get:
 *     summary: Get authentication configuration by type
 *     security:
 *       - bearerAuth: []
 *     tags: [Auth]
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema:
 *           type: string
 *           enum: [microsoft, email]
 *     responses:
 *       200:
 *         description: Configuration details for the given type
 *       500:
 *         description: Server error
 */
router.get(
  '/:type',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/auth/:type',
    summary: 'Retrieve authentication configuration',
    params: {
      schema: LoginDomain.validators.AuthenticationTypeParamsSchema
    },
    response: {
      // FIXME
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Auth Config retrieved successfully',
      onError: 'Error retrieving auth config'
    }
  })(async ({ params, send, locals, userContext }) => {
    const response = await locals.environment.authHelperService.getConfig(
      params.type,
      userContext.requestId,
      userContext.userId
    )

    send(response)
  })
)

/**
 * @swagger
 * /auth/{type}:
 *   put:
 *     summary: Update authentication configuration by type
 *     security:
 *       - bearerAuth: []
 *     tags: [Auth]
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema:
 *           type: string
 *           enum: [microsoft, email]
 *         description: Configuration type to update (microsoft for Entra ID config, email for Magic Link config)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Configuration details to update based on type
 *             properties:
 *               active:
 *                 type: boolean
 *                 description: Whether this authentication method is active
 *               properties:
 *                 type: object
 *                 description: Configuration properties specific to the authentication type
 *             example:
 *               active: true
 *     responses:
 *       200:
 *         description: Update success message
 *       400:
 *         description: Empty or invalid request body
 *       500:
 *         description: Server error
 */
router.put(
  '/:type',
  requireAuth,
  withValidators({
    method: 'put',
    path: '/auth/:type',
    summary: 'Update authentication configuration',
    params: {
      schema: LoginDomain.validators.AuthenticationTypeParamsSchema
    },
    body: {
      schema: LoginDomain.validators.AuthenticationConfigSchema
    },
    response: {
      schema: CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Auth Config updated successfully',
      onError: 'Error updating auth config'
    }
  })(async ({ params, body, send, locals, userContext }) => {
    const result = await locals.environment.authHelperService.updateConfig(
      params.type,
      body,
      userContext.requestId,
      userContext.userId
    )

    send(result)
  })
)

/**
 * @swagger
 * /auth/entraid:
 *   post:
 *     summary: Store Microsoft Entra ID credentials in AKV
 *     security:
 *       - bearerAuth: []
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Entra credentials saved successfully
 */
router.post(
  '/entraid',
  requireAuth,
  // RBAC not implemented yet at the product level, keeping this commented for now
  // requireRole('role_admin', 'role_internal'),
  withValidators({
    method: 'post',
    path: '/auth/entraid',
    summary: 'Store Microsoft Entra ID credentials in AKV',
    body: {
      schema: LoginDomain.validators.EntraIdConfigUpsertRequestSchema
    },
    response: {
      schema: LoginDomain.validators.EntraIdConfigUpsertResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Entra credentials saved successfully',
      onError: 'Error saving Entra credentials'
    }
  })(async ({ body, locals, send, userContext }) => {
    const result = await locals.environment.authController.storeEntraIdConfig(
      body,
      userContext.requestId,
      userContext.userId
    )

    send(result)
  })
)

/**
 * @swagger
 * /auth/entra-test/status:
 *   get:
 *     summary: Poll the status of an Entra connection test
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Current test status
 */
router.get(
  '/entra-test/status',
  withValidators({
    method: 'get',
    path: '/auth/entra-test/status',
    summary: 'Poll the status of an Entra connection test',
    response: {
      schema: LoginDomain.validators.EntraIdTestStatusResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Entra test status retrieved',
      onError: 'Error retrieving Entra test status'
    }
  })(async ({ req, send }) => {
    const result = req.session.entraTestResult ?? { status: 'pending' as const }

    send(result)
  })
)

/**
 * Clears the Entra test result from the session after the poller has consumed it.
 */
router.post(
  '/entra-test/clear',
  withValidators({
    method: 'post',
    path: '/auth/entra-test/clear',
    summary: 'Clear the Entra test result from session',
    response: {
      schema: z.object({ success: z.literal(true) })
    },
    loggerMessages: {
      onSuccess: 'Entra test result cleared from session',
      onError: 'Error clearing Entra test result'
    }
  })(async ({ req, send }) => {
    delete req.session.entraTestResult

    await new Promise<void>((resolve, reject) => {
      req.session.save(err => {
        if (err) reject(err)
        else resolve()
      })
    })

    send({ success: true as const })
  })
)

export { router as authRouter }
