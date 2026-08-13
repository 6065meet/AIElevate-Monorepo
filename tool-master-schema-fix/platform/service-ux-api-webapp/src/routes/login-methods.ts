import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /login_methods:
 *   get:
 *     tags:
 *       - Login Methods
 *     summary: Get available login methods
 *     description: Retrieves a list of all available login methods for the application
 *     parameters:
 *       - in: header
 *         name: x-request-id
 *         schema:
 *           type: string
 *         description: Optional request tracing ID
 *       - in: header
 *         name: x-user-id
 *         schema:
 *           type: string
 *         description: Optional user ID for logging
 *     responses:
 *       200:
 *         description: Successfully retrieved login methods
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: Authentication method ID
 *                   name:
 *                     type: string
 *                     description: Display name of the authentication method
 *                   type:
 *                     type: string
 *                     description: Type of authentication (e.g., 'microsoft', 'email')
 *                   active:
 *                     type: boolean
 *                     description: Whether this authentication method is currently active
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Internal server error"
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/login_methods',
    summary: 'Get available login methods',
    params: {
      description: 'Path parameters',
      schema: LoginDomain.validators.LoginMethodsGetRequestSchema
    },
    response: {
      description: 'Successful response',
      schema: LoginDomain.validators.LoginMethodsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Obtained login methods list',
      onError: 'Failed to retrieve login methods'
    }
  })(async ({ params, send, locals }) => {
    const result = await locals.environment.restService.getLoginMethods(params)

    // Filter out SAML if the feature flag is disabled
    const samlEnabled =
      locals.environment.launchDarklyClient.getFeatureFlagsCache(
        'release-ux-ai-10827-show-saml-authentication',
        false
      )

    if (!samlEnabled && result.login_methods) {
      result.login_methods = result.login_methods.filter(
        (m: { id: string }) => m.id !== 'saml'
      )
    }

    send(result)
  })
)

export { router as loginMethodsRouter }
