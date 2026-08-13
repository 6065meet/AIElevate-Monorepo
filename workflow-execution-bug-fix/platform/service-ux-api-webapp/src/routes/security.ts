import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /security/config:
 *   get:
 *     summary: Retrieve security configuration
 *     description: Returns the current domain and IP security settings.
 *     tags:
 *       - Security Configuration
 *     responses:
 *       200:
 *         description: Security settings retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 domainSettings:
 *                   type: object
 *                   properties:
 *                     active:
 *                       type: boolean
 *                     domains:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           domain:
 *                             type: string
 *                           description:
 *                             type: string
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                 ipSettings:
 *                   type: object
 *                   properties:
 *                     active:
 *                       type: boolean
 *                     ips:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           ip:
 *                             type: string
 *                           description:
 *                             type: string
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *       400:
 *         description: Failed to retrieve security settings
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/config',
  withValidators({
    method: 'get',
    path: '/security/config',
    summary: 'Get security settings configuration',
    response: {
      description: 'Domain and IP security settings',
      schema:
        SecuritySettingsDomain.validators.SecuritySettingsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained security settings',
      onError: 'Error getting security settings'
    }
  })(async ({ send, locals, userContext }) => {
    const result =
      await locals.environment.securityController.getSecurityConfig(
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * @swagger
 * /security/config:
 *   post:
 *     summary: Update security configuration
 *     description: Updates the security settings including domain and IP allowlist configurations.
 *     tags:
 *       - Security Configuration
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               config:
 *                 type: object
 *                 properties:
 *                   domainSettings:
 *                     type: object
 *                     properties:
 *                       active:
 *                         type: boolean
 *                       domains:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             domain:
 *                               type: string
 *                             description:
 *                               type: string
 *                             createdAt:
 *                               type: string
 *                               format: date-time
 *                   ipSettings:
 *                     type: object
 *                     properties:
 *                       active:
 *                         type: boolean
 *                       ips:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             ip:
 *                               type: string
 *                             description:
 *                               type: string
 *                             createdAt:
 *                               type: string
 *                               format: date-time
 *     responses:
 *       200:
 *         description: Security settings updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                   example: "Security settings updated successfully"
 *       400:
 *         description: Failed to update security settings
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/config',
  withValidators({
    method: 'post',
    path: '/security/config',
    summary: 'Update security settings configuration',
    body: {
      description: 'New security settings',
      schema:
        SecuritySettingsDomain.validators.SecuritySettingsCreateRequestSchema
    },
    response: {
      description: 'Updated security settings',
      schema:
        SecuritySettingsDomain.validators.SecuritySettingsCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully updated security settings',
      onError: 'Error updating security settings'
    }
  })(async ({ send, locals, body, userContext }) => {
    const result =
      await locals.environment.securityController.updateSecurityConfig(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

export { router as securityRouter }
