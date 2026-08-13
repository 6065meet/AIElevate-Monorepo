import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { LimiterConfig } from '@/src/config'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireClaimFlowv2FeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

const limiter = rateLimit({
  windowMs: LimiterConfig.windowMs,
  max: LimiterConfig.max
})

router.use(requireAuth)
router.use(limiter)
// Apply claim flow v2 feature flag middleware to all routes in this router
router.use(requireClaimFlowv2FeatureFlag())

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
 * /beta/encounters/{encounterId}/claims:
 *   get:
 *     summary: Get claims v2 list for an encounter with ListParams
 *     description: Retrieve claims associated with a specific encounter using ListParams query parameters for filtering, sorting, and pagination.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: encounterId
 *         required: true
 *         schema:
 *           type: string
 *         description: Encounter ID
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
 *         description: Successfully retrieved encounter claims list
 */
router.get(
  '/:encounterId/claims',
  withValidators({
    method: 'get',
    path: '/beta/encounters/:encounterId/claims',
    summary: 'Get claims v2 list for an encounter with ListParams',
    params: {
      schema: EncounterDomain.validators.EncounterGetRequestSchema
    },
    query: {
      schema: ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema,
      description: 'ListParams for retrieving encounter claims list'
    },
    response: {
      description: 'Return encounter claims list',
      schema: ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved encounter claims list',
      onError: 'Failed to retrieve encounter claims list'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results =
      await locals.environment.claimsV2Controller.getClaimsForEncounterWithListParams(
        params.encounterId,
        query,
        userContext
      )

    send(results)
  })
)

/**
 * @swagger
 * /beta/encounters/{encounterId}/timeline:
 *   get:
 *     summary: Get recovery timeline for an encounter
 *     description: Retrieve the recovery timeline data for a specific encounter.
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
 *         description: Successfully retrieved recovery timeline
 */
router.get(
  '/:encounterId/timeline',
  withValidators({
    method: 'get',
    path: '/beta/encounters/:encounterId/timeline',
    summary: 'Get recovery timeline for an encounter',
    params: {
      schema: EncounterDomain.validators.EncounterGetRequestSchema
    },
    query: {
      schema: CommonDomain.validators.OrganizationScopedByIdQuerySchema,
      description:
        'Optional organization scope (global org picker) and optional orgId to narrow an encounter business id that spans organizations'
    },
    response: {
      description: 'Return recovery timeline',
      schema: RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved recovery timeline for encounter',
      onError: 'Failed to retrieve recovery timeline for encounter'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results =
      await locals.environment.encounterController.getRecoveryTimelineByEncounter(
        params.encounterId,
        userContext,
        query.organizationIds,
        query.orgId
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
    query: {
      schema: CommonDomain.validators.OrganizationScopedByIdQuerySchema,
      description:
        'Optional organization scope (global org picker) and optional orgId to disambiguate a business id that spans organizations'
    },
    response: {
      description: 'Return encounter details',
      schema: EncounterDomain.validators.EncounterGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved encounter by ID',
      onError: 'Failed to retrieve encounter by ID'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results = await locals.environment.encounterController.getEncounter(
      params.encounterId,
      userContext.requestId,
      userContext.userId,
      query.organizationIds,
      query.orgId
    )

    send(results)
  })
)

export { router as encountersRouter }
