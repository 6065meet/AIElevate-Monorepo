import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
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
 * /beta/encounters:
 *   get:
 *     summary: Get encounters list with ListParams
 *     description: Retrieve encounters list using ListParams query parameters for filtering, sorting, and pagination.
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
 *         description: Successfully retrieved encounters list
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/beta/encounters',
    summary: 'Get encounters list with ListParams',
    query: {
      schema: EncounterDomain.validators.EncounterGetListParamsSchema,
      description: 'ListParams for retrieving encounters list'
    },
    response: {
      description: 'Return encounters list',
      schema: EncounterDomain.validators.EncounterGetListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved encounters list',
      onError: 'Failed to retrieve encounters list'
    }
  })(async ({ query, locals, userContext, send }) => {
    const results =
      await locals.environment.encounterController.getEncountersWithListParams(
        query,
        userContext
      )

    send(results)
  })
)

/**
 * @swagger
 * /beta/encounters/{encounterId}:
 *   get:
 *     summary: Get encounter by encounter ID
 *     description: Retrieve a single encounter from the encounters list model.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: encounterId
 *         required: true
 *         schema:
 *           type: string
 *         description: Encounter ID
 *     responses:
 *       200:
 *         description: Successfully retrieved encounter details
 */
router.get(
  '/:encounterId',
  withValidators({
    method: 'get',
    path: '/beta/encounters/:encounterId',
    summary: 'Get encounter by encounter ID',
    params: {
      schema: EncounterDomain.validators.EncounterGetRequestSchema
    },
    response: {
      description: 'Return encounter details',
      schema: EncounterDomain.validators.EncounterGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved encounter by ID',
      onError: 'Failed to retrieve encounter by ID'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.encounterController.getEncounter(
      params.encounterId,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

export { router as encountersRouter }
