import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { updateLastLogin } from '@/src/lib/routes-helper-functions'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireFeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import { requireNodeEnvs } from '@/src/middlewares/requireNodeEnvs'
import type { RequestWithAuth } from '@/src/types/auth'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

router.use(
  requireFeatureFlag('permanent-ux-ai-12497-enable-internal-endpoints')
)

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

    const authReq = req as RequestWithAuth
    const passportUser: Express.User = {
      email: existingUser.user.email
    }

    await new Promise<void>((resolve, reject) => {
      authReq.login(passportUser, err => {
        if (err) {
          reject(err)
          return
        }

        resolve()
      })
    })

    await updateLastLogin(locals.environment, existingUser.user.email, {
      requestId,
      authMethod: 'UNKNOWN'
    })

    send({ success: true })
  })
)

export { router as internalAuthRouter }
