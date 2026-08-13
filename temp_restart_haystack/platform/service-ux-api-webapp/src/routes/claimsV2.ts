import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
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
 * /beta/claims:
 *   get:
 *     summary: Get claims v2 list with ListParams
 *     description: Retrieve claims list using ListParams query parameters for filtering, sorting, and pagination.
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
 *         description: Successfully retrieved claims v2 list
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/beta/claims',
    summary: 'Get claims v2 list with ListParams',
    query: {
      schema: ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema,
      description: 'ListParams for retrieving claims v2 list'
    },
    response: {
      description: 'Return claims v2 list',
      schema: ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims v2 list',
      onError: 'Failed to retrieve claims v2 list'
    }
  })(async ({ query, locals, userContext, send }) => {
    const results =
      await locals.environment.claimsV2Controller.getClaimsWithListParams(
        query,
        userContext
      )

    send(results)
  })
)

/**
 * @swagger
 * /beta/claims/{id}:
 *   get:
 *     summary: Get claims v2 claim by ID
 *     description: Retrieve a single claim using the current claim detail schema.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Claim ID
 *     responses:
 *       200:
 *         description: Successfully retrieved claim details
 */
router.get(
  '/:id',
  withValidators({
    method: 'get',
    path: '/beta/claims/:id',
    summary: 'Get claims v2 claim by ID',
    params: {
      schema: ClaimsV2Domain.validators.ClaimsV2GetRequestSchema
    },
    response: {
      description: 'Return claim details',
      schema: ClaimsV2Domain.validators.ClaimsV2GetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims v2 claim by ID',
      onError: 'Failed to retrieve claims v2 claim by ID'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.claimsV2Controller.getClaim(
      params.id,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

export { router as claimsV2Router }
