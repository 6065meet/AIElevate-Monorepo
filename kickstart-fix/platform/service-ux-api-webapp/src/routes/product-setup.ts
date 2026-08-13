import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { limiterConfig } from '../config'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

const limiter = rateLimit({
  windowMs: limiterConfig.windowMs,
  max: limiterConfig.max
})

router.use(limiter)
router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /product-setup/config:
 *   get:
 *     summary: Get product setup configuration
 *     description: Returns the configuration of the product setup service.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Returns the configuration of the product setup service
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 source:
 *                   type: string
 *                 secret_version:
 *                   type: string
 *                 admin_email:
 *                   type: string
 *                 config:
 *                   type: object
 *                   properties:
 *                     hosts:
 *                       type: array
 *                       items:
 *                         type: string
 *                     basic_user:
 *                       type: string
 *                     ca_certs:
 *                       type: string
 *                     verify_certs:
 *                       type: boolean
 *                     request_timeout:
 *                       type: integer
 */
router.get(
  '/config',
  withValidators({
    method: 'get',
    path: '/product-setup/config',
    summary: 'Get Product Setup configuration',
    response: {
      description: 'Returns the product setup configuration',
      schema: ProductSetupDomain.validators.ProductSetupConfigResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved product setup configuration',
      onError: 'Error retrieving product setup configuration'
    }
  })(async ({ userContext, send, locals }) => {
    const results = await locals.environment.productSetupController.config(
      userContext.requestId
    )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/config/apply:
 *   post:
 *     summary: Apply product setup configuration
 *     description: Applies the provided configuration to the product setup service.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               host:
 *                 type: string
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               certificate:
 *                 type: string
 *                 example: "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
 *     responses:
 *       200:
 *         description: Returns the result of the configuration application
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/config/apply',
  withValidators({
    method: 'post',
    path: '/product-setup/config/apply',
    summary: 'Apply product setup configuration',
    body: {
      description:
        'Request payload for applying the product setup configuration',
      schema: ProductSetupDomain.validators.ProductSetupRequestSchema
    },
    response: {
      description: 'Returns the result of the configuration application',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully applied product setup configuration',
      onError: 'Error applying product setup configuration'
    }
  })(async ({ userContext, body, send, locals }) => {
    const results =
      await locals.environment.productSetupController.applyConfiguration(
        body,
        userContext.requestId
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/config/test:
 *   post:
 *     summary: Test product setup connection
 *     description: Tests the connection to the product setup service using the provided configuration.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               host:
 *                 type: string
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               certificate:
 *                 type: string
 *                 example: "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
 *     responses:
 *       200:
 *         description: Returns the result of the connection test
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/config/test',
  withValidators({
    method: 'post',
    path: '/product-setup/config/test',
    summary: 'Test product setup connection',
    body: {
      description: 'Request payload for testing the product setup connection',
      schema: ProductSetupDomain.validators.ProductSetupRequestSchema
    },
    response: {
      description: 'Returns the result of the connection test',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully tested product setup connection',
      onError: 'Error testing product setup connection'
    }
  })(async ({ userContext, body, send, locals }) => {
    const results =
      await locals.environment.productSetupController.testElasticSearchConnection(
        body,
        userContext.requestId
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/status:
 *   get:
 *     summary: Get product setup status
 *     description: Returns the status of the product setup service.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Returns the status of the product setup service.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 elastic_connected:
 *                   type: boolean
 *                 on_prem:
 *                   type: boolean
 *                 has_config:
 *                   type: boolean
 *                 hosts:
 *                   type: array
 *                   items:
 *                     type: string
 *                 bootstrap_complete:
 *                   type: boolean
 */
router.get(
  '/status',
  withValidators({
    method: 'get',
    path: '/product-setup/status',
    summary: 'Get product setup status',
    response: {
      description: 'Returns the status of the product setup service',
      schema: ProductSetupDomain.validators.ProductSetupStatusResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved product setup status',
      onError: 'Error retrieving product setup status'
    }
  })(async ({ userContext, send, locals }) => {
    const results = await locals.environment.productSetupController.status(
      userContext.requestId
    )
    send(results)
  })
)

export { router as productSetupRouter }
