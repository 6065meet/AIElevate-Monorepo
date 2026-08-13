import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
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
 * /beta/claims/{id}/services:
 *   get:
 *     summary: Get services for a Claim Flow v2 claim
 *     description: Retrieve service rows for a specific claim using ListParams query parameters for filtering, sorting, and pagination.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Claim ID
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
 *         description: Successfully retrieved claim services
 */
router.get(
  '/:id/services',
  withValidators({
    method: 'get',
    path: '/beta/claims/:id/services',
    summary: 'Get services for a Claim Flow v2 claim',
    params: {
      schema: ClaimsV2Domain.validators.ClaimsV2GetRequestSchema
    },
    query: {
      schema: ServiceDomain.validators.ServiceGetListParamsSchema,
      description: 'ListParams for retrieving claim services list'
    },
    response: {
      description: 'Return claim services list',
      schema: ServiceDomain.validators.ServiceGetListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims v2 claim services',
      onError: 'Failed to retrieve claims v2 claim services'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results =
      await locals.environment.claimsV2Controller.getClaimServicesWithListParams(
        params.id,
        query,
        userContext,
        query.organizationIds
      )

    send(results)
  })
)

/**
 * @swagger
 * /beta/claims/{id}/files:
 *   get:
 *     summary: Get claim files for Claim Flow v2 claim details
 *     description: Retrieve claim file metadata for the claim-details Files tab.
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
 *         description: Successfully retrieved claim files
 */
router.get(
  '/:id/files',
  withValidators({
    method: 'get',
    path: '/beta/claims/:id/files',
    summary: 'Get claim files for Claim Flow v2 claim details',
    params: {
      schema: ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetRequestSchema
    },
    query: {
      schema: CommonDomain.validators.OrganizationScopeQuerySchema,
      description: 'Optional organization scope (global org picker selection)'
    },
    response: {
      description: 'Return claim files',
      schema: ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims v2 claim files',
      onError: 'Failed to retrieve claims v2 claim files'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results = await locals.environment.claimsV2Controller.getClaimFiles(
      params.id,
      userContext.requestId,
      userContext.userId,
      query.organizationIds
    )

    send(results)
  })
)

/**
 * @swagger
 * /beta/claims/{id}/files/{fileId}/download:
 *   get:
 *     summary: Download a claim file for Claim Flow v2 claim details
 *     description: Retrieve the binary payload for a claim-details Files tab row.
 *     tags:
 *       - Claims V2
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Claim ID
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *         description: Claim file ID
 *     responses:
 *       200:
 *         description: Successfully downloaded claim file
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 */
router.get(
  '/:id/files/:fileId/download',
  withValidators({
    method: 'get',
    path: '/beta/claims/:id/files/:fileId/download',
    summary: 'Download a claim file for Claim Flow v2 claim details',
    params: {
      schema: ClaimsV2Domain.validators.ClaimsV2ClaimFileDownloadRequestSchema
    },
    query: {
      schema: CommonDomain.validators.OrganizationScopeQuerySchema,
      description: 'Optional organization scope (global org picker selection)'
    },
    response: {
      description: 'Return claim file payload',
      schema: ClaimsV2Domain.validators.ClaimsV2ClaimFileDownloadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully downloaded claims v2 claim file',
      onError: 'Failed to download claims v2 claim file'
    }
  })(
    async ({
      params,
      query,
      locals,
      userContext,
      setResHeader,
      sendBinary
    }) => {
      const { filename, mimeType, content } =
        await locals.environment.claimsV2Controller.downloadClaimFile(
          params.id,
          params.fileId,
          userContext.requestId,
          userContext.userId,
          query.organizationIds
        )

      setResHeader('Content-Type', mimeType)
      setResHeader('Content-Disposition', `attachment; filename="${filename}"`)
      setResHeader('Content-Length', content.length)

      sendBinary(content)
    }
  )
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
    query: {
      schema: CommonDomain.validators.OrganizationScopeQuerySchema,
      description: 'Optional organization scope (global org picker selection)'
    },
    response: {
      description: 'Return claim details',
      schema: ClaimsV2Domain.validators.ClaimsV2GetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims v2 claim by ID',
      onError: 'Failed to retrieve claims v2 claim by ID'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const results = await locals.environment.claimsV2Controller.getClaim(
      params.id,
      userContext.requestId,
      userContext.userId,
      query.organizationIds
    )

    send(results)
  })
)

export { router as claimsV2Router }
