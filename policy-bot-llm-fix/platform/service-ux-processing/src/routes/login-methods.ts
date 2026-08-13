import { Router } from 'express'
import z from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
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
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/login_methods',
    summary: 'Get available login methods',
    response: {
      description: 'retrieve login methods',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Obtained login methods list',
      onError: 'Failed to retrieve login methods'
    }
  })(async ({ send, locals }) => {
    const result = await locals.environment.dataService.getDocuments(
      `${locals.environment.appConfig.indices.authentication}`
    )
    send(result)
  })
)

export { router as loginMethodsRouter }
