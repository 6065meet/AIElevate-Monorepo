import { type NextFunction, type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { CustomError } from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { updateLastLogin } from '@/src/lib/routes-helper-functions'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import type { RequestWithAuth } from '@/src/types/auth'
import { validateEmail } from '../lib/emailValidation'
import { requireAuth } from '../middlewares/requireAuth'
import { MagicLinkRequestSchema } from '../schemas/auth'

// Custom validation middleware that dynamically selects schema based on route parameter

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
  (req: Request, res: Response, next: NextFunction) => {
    const { appConfig } = res.locals.environment

    if (req.isAuthenticated()) {
      return res.redirect(appConfig.clientWebappRedirectUrl)
    }

    next()
  },
  (req: Request, res: Response, next: NextFunction) => {
    const { appConfig } = res.locals.environment

    res.locals.environment.passport.authenticate('entra', {
      failureRedirect: appConfig.clientWebappRedirectUrl,
      failureMessage: true,
      prompt: 'select_account'
    })(req, res, next)
  }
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
router.get('/openid/return', (req, res, next) => {
  const { appConfig } = res.locals.environment

  try {
    res.locals.environment.passport.authenticate(
      'entra',
      (err: any, user: Express.User | false | null, info: any) => {
        if (err) {
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=${err.message}`
          )
        }

        if (!user) {
          return res.redirect(appConfig.clientWebappRedirectUrl)
        }

        req.logIn(user, loginErr => {
          if (loginErr) return next(loginErr)
          return res.redirect(appConfig.clientWebappRedirectUrl)
        })
      }
    )(req, res, next)
  } catch (error) {
    res.locals.environment.logger.error({
      message: 'Unhandled error in Entra login route:',
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    return res.redirect(
      `${appConfig.clientWebappRedirectUrl}?error=microsoft_generic_error`
    )
  }
})

/**
 * @swagger
 * /auth/logout:
 *   get:
 *     summary: Logs the user out
 *     tags: [Auth]
 *     responses:
 *       302:
 *         description: Redirects to home after logout.
 */
router.get('/logout', (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as RequestWithAuth
  authReq.logout(err => {
    if (err) {
      console.error('Local logout error:', err)
    }
  })
  res.sendStatus(204)
})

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
 *       500:
 *         description: Server error
 */
router.post(
  '/request-magic-link',
  async (req: Request, res: Response): Promise<void> => {
    const { logger, appConfig } = res.locals.environment

    try {
      // Validate request body using Zod schema
      const validationResult = MagicLinkRequestSchema.safeParse(req.body)

      if (!validationResult.success) {
        res.status(400).json({
          error:
            validationResult.error.issues[0]?.message || 'Invalid request body',
          success: false
        })
        return
      }

      const { email } = validationResult.data

      // Additional email validation using custom validator
      try {
        if (!validateEmail(email)) {
          res.status(400).json({
            error: 'Invalid email format',
            success: false
          })
          return
        }
      } catch (validationError) {
        res.status(400).json({
          error:
            validationError instanceof Error
              ? validationError.message
              : 'Email validation failed',
          success: false
        })
        return
      }

      const requestId = (req.headers['x-request-id'] as string) || 'unknown'

      // Check if user is in onboarding flow
      const isInOnboarding =
        await res.locals.environment.productSetupService.isInOnboardingFlow(
          requestId
        )

      if (isInOnboarding) {
        // Use onboarding magic link flow to send onboarding email
        try {
          await res.locals.environment.onboardingManager.magicLinkGrantAccess(
            { email },
            requestId
          )

          logger.info({
            message: `Onboarding magic link sent to ${email}`,
            requestId
          })

          res.status(200).json({
            success: true,
            message: 'Onboarding Email Sent!'
          })
          return
        } catch (error) {
          if (error instanceof CustomError) {
            const errorResponse = error.getRouteError()

            logger.error({
              message: `Failed to send onboarding magic link to ${email}`,
              requestId,
              metadata: {
                error: error instanceof Error ? error.message : String(error)
              }
            })

            res.status(error.status).json({
              success: false,
              ...errorResponse
            })
            return
          }
          res.status(500).json({
            success: false,
            error: 'Failed to send onboarding email'
          })
          return
        }
      }

      // Regular magic link flow
      let clientIp = req.ip || ''

      if (appConfig.nodeEnv === 'local' && clientIp === '::1') {
        clientIp = '127.0.0.1'
      }

      // Send magic link email
      const result =
        await res.locals.environment.magicLinkService.sendMagicLink(
          email,
          requestId,
          clientIp
        )

      if (result.success) {
        logger.info({
          message: `Magic link requested for ${email}`,
          requestId
        })

        res.status(200).json({
          success: true,
          message: 'Magic link sent! Please check your email.'
        })
      } else {
        logger.error({
          message: `Failed to send magic link to ${email}`,
          requestId,
          metadata: {
            error: result.message
          }
        })

        if (result.message.includes('Forbidden')) {
          res.status(403).json({
            success: false,
            error: result.message
          })
          return
        }

        res.status(500).json({
          success: false,
          error: 'Failed to send magic link'
        })
      }
    } catch (error) {
      logger.error({
        message: 'Error in magic link request',
        metadata: {
          error: error instanceof Error ? error.message : String(error)
        }
      })

      res.status(500).json({
        success: false,
        error: 'An unexpected error occurred'
      })
    }
  }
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
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       302:
 *         description: Redirects to protected page on success or error page on failure
 */
router.get(
  '/verify-magic-link',
  async (req: Request, res: Response): Promise<void> => {
    const { logger, appConfig } = res.locals.environment
    let email: string

    try {
      const { token, code } = req.query as {
        token?: string
        code?: string
      }
      const requestId =
        (req.headers['x-request-id'] as string) || 'magic-link-verify'

      if (code) {
        const result = res.locals.environment.magicLinkService.verifyCode(code)

        if (!result) {
          logger.error({
            message: 'Invalid code',
            requestId,
            metadata: { code }
          })
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=email_invalid_code`
          )
        }

        if (result.expired) {
          logger.error({
            message: 'Expired code',
            requestId,
            metadata: { code }
          })
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=email_expired_code`
          )
        }

        email = result.email
      } else {
        // 2) Fallback to token-based flow
        if (!token) {
          logger.error({
            message: 'No token or code provided',
            requestId
          })
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=email_missing_token_code`
          )
        }

        const userInfo =
          res.locals.environment.magicLinkService.verifyToken(token)
        if (!userInfo) {
          logger.error({
            message: 'Invalid or expired magic link token',
            requestId
          })
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=email_invalid_token`
          )
        }

        email = userInfo.email
      }

      // Create or get user from email
      try {
        // Check if user is in onboarding flow to allow handling of the code
        // This is added so the user can use the code when setting up the product
        const isOnboardingCompleted =
          await res.locals.environment.onboardingManager.isOnboardingCompleted()

        if (!isOnboardingCompleted) {
          // Log in the user with onboarding session flag
          const authReq = req as RequestWithAuth

          // Create user object that matches what passport serializeUser expects (user.email)
          const passportUser = {
            email: email
          }
          // Promise required since we are returning redirect URL
          let redirectUrl: string = `${appConfig.clientWebappRedirectUrl}`

          await new Promise<void>((resolve, reject) => {
            authReq.login(passportUser, err => {
              if (err) return reject(err)

              if (!authReq.session) {
                logger.error({
                  message:
                    'Session missing after passport login during onboarding',
                  metadata: { email: passportUser.email, requestId }
                })
                // Set redirect url to session unavailable error and resolve promise
                redirectUrl = `${appConfig.clientWebappRedirectUrl}?error=session_unavailable`
                return resolve()
              }

              // Mark onboarding
              authReq.session.isOnboardingSession = true
              // 30 days
              authReq.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000

              authReq.session.save(saveErr => {
                if (saveErr) return reject(saveErr)
                resolve()
              })
            })
          })

          logger.info({
            message:
              'User successfully authenticated via onboarding magic link',
            metadata: { email, requestId }
          })

          // Update lastSignIn during onboarding
          try {
            await updateLastLogin(res.locals.environment, email, {
              requestId,
              authMethod: 'MAGICLINK'
            })
          } catch (error) {
            logger.warn({
              message: 'Failed to update lastSignIn during onboarding',
              error: error,
              metadata: { email, requestId }
            })
          }

          return res.redirect(redirectUrl)
        }

        const result =
          await res.locals.environment.magicLinkService.createUserFromEmail(
            email,
            requestId
          )

        if (result.status === 'failure') {
          logger.warn({
            message: result.error,
            requestId,
            metadata: {
              email: email
            }
          })
          return res.redirect(
            `${appConfig.clientWebappRedirectUrl}?error=${result.error}`
          )
        }

        const user: Express.User = {
          email: result.email
        }

        // Use passport's login function to establish the session
        req.login(user, err => {
          if (err) {
            logger.error({
              message: 'Failed to login user with magic link',
              requestId,
              metadata: {
                error: err.message
              }
            })
            return res.redirect(
              `${appConfig.clientWebappRedirectUrl}?error=email_generic_error`
            )
          }

          logger.info({
            message: 'Magic link authentication successful',
            requestId,
            metadata: {
              email: email
            }
          })

          return res.redirect(appConfig.clientWebappRedirectUrl)
        })
      } catch (error) {
        logger.error({
          message: 'Error creating/getting user during magic link verification',
          requestId,
          metadata: {
            email: email,
            error: error instanceof Error ? error.message : String(error)
          }
        })
        return res.redirect(
          `${appConfig.clientWebappRedirectUrl}?error=email_user_db_error`
        )
      }
    } catch (error) {
      logger.error({
        message: 'Error verifying magic link',
        metadata: {
          error: error instanceof Error ? error.message : String(error)
        }
      })
      return res.redirect(
        `${appConfig.clientWebappRedirectUrl}?error=email_generic_error`
      )
    }
  }
)
/**
 * @swagger
 * /auth/{type}:
 *   get:
 *     summary: Get configuration based on type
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
 *         description: Configuration type to retrieve (microsoft for Entra ID config, email for Magic Link config)
 *     responses:
 *       200:
 *         description: Configuration details based on given type
 *         content:
 *           application/json:
 *             schema:
 *               type: object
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
    const type = params.type

    const response = await locals.environment.authHelperService.getConfig(
      type,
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
 *     summary: Update configuration based on given type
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
  })(async ({ req, body, send, locals, userContext }) => {
    const result = await locals.environment.authHelperService.updateConfig(
      req.params.type,
      body,
      userContext.requestId,
      userContext.userId
    )

    send(result)
  })
)

export { router as authRouter }
