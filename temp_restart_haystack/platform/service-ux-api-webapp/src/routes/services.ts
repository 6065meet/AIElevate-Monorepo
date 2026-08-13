import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { LimiterConfig } from '@/src/config'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const limiter = rateLimit({
  windowMs: LimiterConfig.windowMs,
  max: LimiterConfig.max
})

router.use(limiter)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /beta/services:
 *   get:
 *     summary: Get services list with ListParams
 *     description: Retrieve services list using ListParams query parameters for filtering, sorting, and pagination.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [offset]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *       - in: query
 *         name: filter[]
 *         schema:
 *           type: string
 *         description: ListParams filter expression(s)
 *       - in: query
 *         name: sort[]
 *         schema:
 *           type: string
 *         description: ListParams sort expression(s)
 *     responses:
 *       200:
 *         description: Successfully retrieved services list
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/beta/services',
    summary: 'Get services list with ListParams',
    query: {
      schema: ServiceDomain.validators.ServiceGetListParamsSchema,
      description: 'ListParams for retrieving services list'
    },
    response: {
      description: 'Return services list',
      schema: ServiceDomain.validators.ServiceGetListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved services list',
      onError: 'Failed to retrieve services list'
    }
  })(async ({ query, locals, userContext, send }) => {
    const results =
      await locals.environment.serviceController.getServicesWithListParams(
        query,
        userContext
      )

    send(results)
  })
)

/**
 * @swagger
 * /beta/services/{serviceId}:
 *   get:
 *     summary: Get service by service ID
 *     description: Retrieve a single service from the services list model.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: serviceId
 *         required: true
 *         schema:
 *           type: string
 *         description: Service ID
 *     responses:
 *       200:
 *         description: Successfully retrieved service details
 */
router.get(
  '/:serviceId',
  withValidators({
    method: 'get',
    path: '/beta/services/:serviceId',
    summary: 'Get service by service ID',
    params: {
      schema: ServiceDomain.validators.ServiceGetRequestSchema
    },
    response: {
      description: 'Return service details',
      schema: ServiceDomain.validators.ServiceGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved service by ID',
      onError: 'Failed to retrieve service by ID'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.serviceController.getService(
      params.serviceId,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

export { router as servicesRouter }
