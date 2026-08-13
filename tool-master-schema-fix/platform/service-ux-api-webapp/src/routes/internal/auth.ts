import { Router } from 'express'
import { ensureArray } from '@/library-common-resources/utils/guards'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'
import { updateLastLogin } from '@/src/lib/routes-helper-functions'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireInternalEndpointsFeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import { requireNodeEnvs } from '@/src/middlewares/requireNodeEnvs'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

router.use(requireInternalEndpointsFeatureFlag())

router.use(requireNodeEnvs(['local', 'dev', 'test']))

/**
 * @swagger
 * /internal/auth/login:
 *   post:
 *     summary: Authenticate internal user by email
 *     tags:
 *       - Internal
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
 *     responses:
 *       200:
 *         description: Internal user authenticated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *               properties:
 *                 success:
 *                   type: boolean
 */
router.post(
  '/login',
  withValidators({
    method: 'post',
    path: '/internal/auth/login',
    summary: 'Authenticate internal user by email',
    body: {
      schema: UserDomain.validators.InternalUserLoginRequestSchema
    },
    response: {
      description: 'Internal login result',
      schema: CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully authenticated internal user',
      onError: 'Failed to authenticate internal user'
    }
  })(async ({ body, locals, userContext, req, send, sendForbiddenError }) => {
    const { email } = body
    const requestId = userContext.requestId || 'internal-login'

    const existingUser =
      await locals.environment.internalUserController.getInternalUserForAuthentication(
        email,
        requestId,
        email
      )

    if (!existingUser?.user) {
      return sendForbiddenError({ error: 'access_denied' })
    }

    const userRoles = ensureArray(existingUser.user.roles)
    const userEmail = existingUser.user.email

    const clientIp = normalizeClientIp(req.ip)

    if (
      !locals.environment.accessControlService.isEmailDomainAllowed(
        userRoles,
        userEmail
      )
    ) {
      return sendForbiddenError({ error: 'Forbidden (email domain)' })
    }

    if (
      !locals.environment.accessControlService.isIpAllowed(userRoles, clientIp)
    ) {
      return sendForbiddenError({ error: 'Forbidden (IP Address)' })
    }

    const passportUser: Express.User = {
      email: userEmail
    }

    await new Promise<void>((resolve, reject) => {
      req.login(passportUser, err => {
        if (err) {
          reject(err)
          return
        }

        if (!req.session) {
          reject(new Error('Session unavailable after internal login'))
          return
        }

        req.session.save(saveErr => {
          if (saveErr) {
            reject(saveErr)
            return
          }

          resolve()
        })
      })
    })

    await updateLastLogin(locals.environment, userEmail, {
      requestId,
      authMethod: 'UNKNOWN'
    })

    send({ success: true })
  })
)

export { router as internalAuthRouter }
