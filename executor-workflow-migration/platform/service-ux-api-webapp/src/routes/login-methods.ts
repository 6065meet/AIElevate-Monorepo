import { type NextFunction, type Request, type Response, Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'
import type { RequestWithAuth } from '../types/auth'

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
    send(result)
  })
)

/**
 * @swagger
 * /login_methods/status/{auth_method_id}:
 *   get:
 *     tags:
 *       - Login Methods
 *     summary: Get login method status
 *     description: Retrieves the active status of a specific login method
 *     parameters:
 *       - in: path
 *         name: auth_method_id
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the authentication method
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
 *         description: Successfully retrieved authentication method status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 active:
 *                   type: boolean
 *                   description: Whether the authentication method is active
 *       401:
 *         description: Unauthorized - authentication required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Unauthorized"
 *       404:
 *         description: Authentication method not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Failed to get active status: Request failed with status code 404"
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
  '/status/:auth_method_id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const { logger, appConfig } = res.locals.environment
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    const { auth_method_id } = req.params

    try {
      const result = await res.locals.environment.dataService.getDocument(
        `${appConfig.indices.authentication}`,
        auth_method_id
      )
      const status = Boolean(result.properties.active)

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: `Obtained status of ${result.properties.active} for ${result.properties.name}`,
        requestId,
        userId,
        metadata: {
          duration
        }
      })
      res.status(200).json({ active: status })
    } catch (error: any) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      const statusCode = (error as any)?.status || 500
      logger.error({
        message: 'Failed to get active status',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(statusCode).json({
        error: `Failed to get active status: ${errorMessage}`
      })
    }
  }
)

/**
 * @swagger
 * /login_methods/status/{auth_method_id}/{new_status}:
 *   put:
 *     tags:
 *       - Login Methods
 *     summary: Update Login method status
 *     description: Updates the active status of a specific login method
 *     parameters:
 *       - in: path
 *         name: auth_method_id
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the authentication method
 *       - in: path
 *         name: new_status
 *         required: true
 *         schema:
 *           type: string
 *           enum: ['true', 'false', '1', '0']
 *         description: The new status for the authentication method (true/false/1/0)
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
 *       204:
 *         description: Successfully updated authentication method status (no content)
 *       304:
 *         description: Status unchanged - requested status was already active
 *       401:
 *         description: Unauthorized - authentication required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Unauthorized"
 *       404:
 *         description: Authentication method not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Authentication method not found"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Failed to update active status"
 */
router.put(
  '/status/:auth_method_id/:new_status',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const { logger, appConfig } = res.locals.environment
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    const { auth_method_id, new_status } = req.params

    function parseBoolean(value: string): boolean {
      const lowerValue = value.toLowerCase()
      return lowerValue === 'true' || lowerValue === '1'
    }

    try {
      const active = parseBoolean(new_status)
      const requestBody = { active }
      const currentDoc = await res.locals.environment.dataService.getDocument(
        `${appConfig.indices.authentication}`,
        auth_method_id
      )

      if (currentDoc.properties.active === active) {
        const duration = `${(performance.now() - start).toFixed(2)}ms`
        logger.info({
          message: 'Status unchanged.',
          requestId,
          userId,
          metadata: {
            duration
          }
        })
        res.status(304).end()
        return
      }

      await res.locals.environment.dataService.create_update_Document(
        `${appConfig.indices.authentication}`,
        auth_method_id,
        requestBody
      )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: `Changed status for ${currentDoc.properties.name} to ${new_status}`,
        requestId,
        userId,
        metadata: {
          duration
        }
      })
      res.status(204).end()
    } catch (error: any) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      logger.error({
        message: 'Failed to change active status',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(500).json({ error: 'Failed to change active status' })
    }
  }
)

export { router as loginMethodsRouter }
