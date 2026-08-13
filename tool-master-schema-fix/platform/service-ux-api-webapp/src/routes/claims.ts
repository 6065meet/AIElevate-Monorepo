import type { Readable } from 'node:stream'
import { type NextFunction, type Request, type Response, Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  NOT_FOUND_REASON,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { LimiterConfig } from '@/src/config'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'
import {
  FeedbackRequestSchema,
  FeedbackResponseSchema
} from '../schemas/claims'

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

async function streamZipArchiveResponse(params: {
  filename: string
  mimeType: string
  content: Readable
  setResHeader: (key: string, value: number | string | string[]) => void
  callHandler: (
    middleware: (req: Request, res: Response, next: NextFunction) => void
  ) => void
}): Promise<void> {
  const { filename, mimeType, content, setResHeader, callHandler } = params

  setResHeader('Content-Type', mimeType)
  setResHeader('Content-Disposition', `attachment; filename="${filename}"`)
  setResHeader('Content-Transfer-Encoding', 'binary')

  await new Promise<void>((resolve, reject) => {
    let isDone = false
    let streamResponse: Response | null = null

    const onStreamError = (error: unknown) => {
      if (isDone) {
        return
      }

      isDone = true
      cleanup()
      reject(error)
    }

    const onResFinish = () => {
      if (isDone) {
        return
      }

      isDone = true
      cleanup()
      resolve()
    }

    const onResClose = () => {
      if (isDone) {
        return
      }

      isDone = true
      cleanup()

      if (streamResponse && !streamResponse.writableEnded) {
        content.destroy()
        reject(new Error('Client disconnected before response completed'))
        return
      }

      resolve()
    }

    const cleanup = () => {
      content.off('error', onStreamError)
      if (streamResponse) {
        streamResponse.off('finish', onResFinish)
        streamResponse.off('close', onResClose)
      }
    }

    content.on('error', onStreamError)

    callHandler((_, res) => {
      streamResponse = res
      res.status(200)
      res.once('finish', onResFinish)
      res.once('close', onResClose)
      content.pipe(res)
    })
  })
}

/**
 * EDI download endpoints raise a `NotFoundError` tagged `no_edi_content` when the
 * request is valid but there is nothing to download (a claim with no rendered
 * 837, or an encounter with no claims). That is a 204 No Content for a download,
 * not a 404 — so the routes detect it here and respond 204 instead of letting it
 * propagate to the error handler (which would log it and answer 404).
 */
function isNoEdiContentError(error: unknown): boolean {
  return (
    error instanceof NotFoundError &&
    error.reason === NOT_FOUND_REASON.noEdiContent
  )
}

/**
 * @swagger
 * /claims:
 *   post:
 *     summary: Get claims with advanced filtering and pagination
 *     description: Retrieve claims with support for pagination using searchAfter, text search, sorting, date range filtering, advanced claim filters, and organization filtering. Uses performance-optimized searchAfter pagination for large datasets.
 *     tags:
 *       - Claims
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 1000
 *                 default: 50
 *                 description: Number of results to return per page
 *                 example: 50
 *               search:
 *                 type: string
 *                 description: Search term to filter claims across multiple fields (patient name, payer, etc.)
 *                 example: "medicare"
 *               sort:
 *                 type: object
 *                 properties:
 *                   field:
 *                     type: string
 *                     enum: [id, encounterId, patientName, patientId, payer, potentialAmount, lastUpdated, claimStatus]
 *                     description: Field to sort by
 *                     example: "potentialAmount"
 *                   order:
 *                     type: string
 *                     enum: [asc, desc]
 *                     default: asc
 *                     description: Sort order
 *                     example: "desc"
 *                 required:
 *                   - field
 *               searchAfter:
 *                 type: array
 *                 items:
 *                   oneOf:
 *                     - type: string
 *                     - type: number
 *                 description: Values from the sort fields of the last document in the previous page (for pagination)
 *                 example: [1500.00]
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Array of organization IDs to filter claims. If empty or not provided, all organizations accessible to the user will be included.
 *                 example: ["org_123", "org_456"]
 *               dateRange:
 *                 type: object
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     pattern: '^\\d{4}-\\d{2}-\\d{2}$'
 *                     description: Start date for filtering claims (YYYY-MM-DD format)
 *                     example: "2024-01-01"
 *                   end:
 *                     type: string
 *                     format: date
 *                     pattern: '^\\d{4}-\\d{2}-\\d{2}$'
 *                     description: End date for filtering claims (YYYY-MM-DD format)
 *                     example: "2024-12-31"
 *                 required:
 *                   - start
 *                   - end
 *                 description: Optional date range filter for claims
 *               claimFilters:
 *                 type: array
 *                 description: Advanced filters for specific claim fields
 *                 items:
 *                   oneOf:
 *                     - type: object
 *                       title: Terms Filter
 *                       properties:
 *                         type:
 *                           type: string
 *                           enum: [TERMS]
 *                           description: Filter type for exact match values
 *                         field:
 *                           type: string
 *                           enum: [patientName, payer, claimStatus, patientId, id, encounterId, denialCodes]
 *                           description: Field to filter on
 *                         values:
 *                           type: array
 *                           items:
 *                             type: string
 *                           description: Array of values to match
 *                           example: ["4721392", "4297392"]
 *                       required:
 *                         - type
 *                         - field
 *                         - values
 *                       example:
 *                         type: "TERMS"
 *                         field: "encounterId"
 *                         values: ["4721392"]
 *                     - type: object
 *                       title: Range Filter
 *                       properties:
 *                         type:
 *                           type: string
 *                           enum: [RANGE]
 *                           description: Filter type for numeric range values
 *                         field:
 *                           type: string
 *                           enum: [potentialAmount]
 *                           description: Field to filter on (numeric fields only)
 *                         gte_value:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                           description: Greater than or equal to value
 *                           example: 100
 *                         lte_value:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                           description: Less than or equal to value
 *                           example: 1000
 *                       required:
 *                         - type
 *                         - field
 *                       example:
 *                         type: "RANGE"
 *                         field: "potentialAmount"
 *                         gte_value: 100
 *                         lte_value: 1000
 *     responses:
 *       200:
 *         description: Successfully retrieved claims with pagination metadata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of claims matching the filters
 *                       example: 150
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of claim summary objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique claim identifier
 *                         example: "claim_789"
 *                       encounter:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             description: Encounter identifier
 *                             example: "4721392"
 *                       organization_id:
 *                         type: string
 *                         description: Organization identifier
 *                         example: "krh75ZgBfcs7EKh5Bnhv"
 *                       patient:
 *                         type: object
 *                         properties:
 *                           firstname:
 *                             type: string
 *                             example: "John"
 *                           lastname:
 *                             type: string
 *                             example: "Doe"
 *                           id:
 *                             type: string
 *                             example: "patient_123"
 *                       payer:
 *                         type: object
 *                         properties:
 *                           name:
 *                             type: string
 *                             example: "Medicare Part B"
 *                           id:
 *                             type: string
 *                             example: "payer_456"
 *                       service_totals:
 *                         type: object
 *                         properties:
 *                           billed_amount:
 *                             type: number
 *                             example: 1250.75
 *                           allowed_amount:
 *                             type: number
 *                             example: 1000.00
 *                           paid_amount:
 *                             type: number
 *                             example: 800.00
 *                           denied_amount:
 *                             type: number
 *                             example: 200.00
 *                           potential_amount:
 *                             type: number
 *                             example: 200.00
 *                       status:
 *                         type: string
 *                         enum: [not_started, in_progress, complete, unsolvable]
 *                         example: "complete"
 *                       updated_at:
 *                         type: string
 *                         format: date-time
 *                         example: "2024-01-15T10:30:00Z"
 *                       denialCodes:
 *                         type: array
 *                         items:
 *                           type: string
 *                         description: Array of unique CARC codes from service adjustments
 *                         example: ["1", "45", "97"]
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Values to use for next page pagination (if more results exist)
 *                   example: [1500.00, "_score"]
 *               required:
 *                 - totals
 *                 - docs
 */
router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/claims',
    summary: 'Get claims with advanced filtering and pagination',
    body: {
      schema: ClaimDomain.validators.ClaimListRequestSchema
    },
    response: {
      description: 'Return claims',
      schema: ClaimDomain.validators.ClaimListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims',
      onError: 'Failed to retrieve claims'
    }
  })(async ({ body, locals, userContext, send }) => {
    const results = await locals.environment.claimController.getClaims(
      body,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * Retrieve claims using ListParams. Used for debug only for now. Will be certainly used for Claims v2.
 * Not documented in swagger as it's not used by frontend for now.
 */
router.get(
  '/list',
  withValidators({
    method: 'get',
    path: '/claims/list',
    summary: 'Get claims with advanced filtering and pagination',
    query: {
      schema: ClaimDomain.validators.ClaimGetListParamsSchema,
      description:
        'ListParams for retrieving claims, used for debug only for now'
    },
    response: {
      schema: ClaimDomain.validators.ClaimGetListResponseSchema,
      description: 'Return claims'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claims',
      onError: 'Failed to retrieve claims'
    }
  })(async ({ query, locals, userContext, send }) => {
    const results =
      await locals.environment.claimController.getClaimsWithListParams(
        query,
        userContext
      )

    send(results)
  })
)

/**
 * @swagger
 * /claims/top:
 *   post:
 *     summary: Get top N claims matching specific payer and procedure criteria
 *     description: |
 *       Retrieve the top N claims filtered by organization, payer, and service procedure code.
 *
 *       **Matching Strategy:**
 *       Claims are matched based on:
 *       - **Organization**: Must belong to one of the specified organizations
 *       - **Payer**: Must match either the payer ID (exact) OR payer name (wildcard)
 *       - **Service Procedure**: At least one service must match the specified code type and code value
 *
 *       Results are sorted by potential amount (descending) to show the highest-value claims first.
 *     tags:
 *       - Claims
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - organizationIds
 *               - payerId
 *               - payerName
 *               - codeType
 *               - code
 *             properties:
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 minItems: 1
 *                 description: Array of organization IDs to filter claims
 *                 example: ["0sUS75oB6XYa5AUzaUjB"]
 *               topN:
 *                 type: integer
 *                 minimum: 1
 *                 default: 10
 *                 description: Maximum number of claims to return (top N by potential amount)
 *                 example: 10
 *               payerId:
 *                 type: string
 *                 description: Payer identifier for exact matching
 *                 example: "WELM2"
 *               payerName:
 *                 type: string
 *                 description: Payer name for wildcard matching
 *                 example: "UHC"
 *               codeType:
 *                 type: string
 *                 description: Procedure code type (e.g., CPT, HCPCS)
 *                 example: "CPT"
 *               code:
 *                 type: string
 *                 description: Procedure code value
 *                 example: "93306"
 *     responses:
 *       200:
 *         description: Successfully retrieved top claims
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of claims matching the criteria
 *                       example: 25
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of claim summaries sorted by potential amount descending
 *                   items:
 *                     $ref: '#/components/schemas/ClaimSummary'
 *               required:
 *                 - totals
 *                 - docs
 */
router.post(
  '/top',
  withValidators({
    method: 'post',
    path: '/claims/top',
    summary: 'Get top N claims matching payer and procedure',
    body: {
      schema: ClaimDomain.validators.ClaimTopNRequestSchema
    },
    response: {
      description: 'Return top claims sorted by potential amount',
      schema: ClaimDomain.validators.ClaimListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved top claims',
      onError: 'Failed to retrieve top claims'
    }
  })(async ({ body, locals, userContext, send }) => {
    const results =
      await locals.environment.claimController.getTopClaimsByContract(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /claims/{id}:
 *   get:
 *     summary: Get a specific claim by ID
 *     description: Retrieve a claim by its ID.
 *     tags:
 *       - Claims
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the claim to retrieve
 *     responses:
 *       200:
 *         description: Successfully retrieved claim
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 was_denied:
 *                   type: boolean
 *                 claim_submitted_amount:
 *                   type: number
 *                 denied_code_carc:
 *                   type: string
 *                 denied_code_rarc:
 *                   type: string
 *                 created_at:
 *                   type: string
 *                 resolved_837:
 *                   type: string
 *                 record_id:
 *                   type: string
 *                 resolution_type:
 *                   type: string
 *                 org_id:
 *                   type: string
 *                 837_analysis:
 *                   type: string
 *                 confidence_score:
 *                   type: number
 *                 denial_type:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 revenue_recollection_rate:
 *                   type: number
 *                 claim_adjustment_amount:
 *                   type: number
 *                 claim_payment_amount:
 *                   type: number
 *                 revenue_recovered:
 *                   type: number
 *                 id:
 *                   type: string
 */
router.get(
  '/:id',
  withValidators({
    method: 'get',
    path: '/claims/:id',
    summary: 'Get claim by ID',
    params: {
      schema: ClaimDomain.validators.ClaimGetRequestSchema
    },
    response: {
      description: 'Return claim details',
      schema: ClaimDomain.validators.ClaimGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claim by ID',
      onError: 'Failed to retrieve claim by ID'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.claimController.getClaim(
      params.id,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * @swagger
 * /claims/logs/{id}:
 *   get:
 *     summary: Get activity logs for a specific claim
 *     description: Retrieve all workflow activity logs associated with a specific claim ID. Returns detailed information about each step in the claim processing workflow including execution status, timing, and any errors.
 *     tags:
 *       - Claims
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the claim to retrieve logs for
 *         example: "claim_1234"
 *     responses:
 *       200:
 *         description: Successfully retrieved claim activity logs
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     description: Unique identifier for the activity log entry
 *                     example: "trace-001"
 *                   workflow_id:
 *                     type: string
 *                     description: Identifier of the workflow that executed this activity
 *                     example: "wf1"
 *                   claim_id:
 *                     type: string
 *                     description: The claim ID this activity is associated with
 *                     example: "345"
 *                   title:
 *                     type: string
 *                     description: Human-readable title describing the activity
 *                     example: "Insurance Verification"
 *                   status:
 *                     type: string
 *                     enum: [success, failed, pending, running]
 *                     description: Current status of the activity
 *                     example: "success"
 *                   started_at:
 *                     type: string
 *                     format: date-time
 *                     description: ISO timestamp when the activity started
 *                     example: "2025-07-01T12:00:00"
 *                   ended_at:
 *                     type: string
 *                     format: date-time
 *                     description: ISO timestamp when the activity completed
 *                     example: "2025-07-01T12:00:05"
 *                   inputs:
 *                     type: string
 *                     description: JSON string containing input parameters for the activity
 *                     example: "{\"patient_id\": \"12345\"}"
 *                   outputs:
 *                     type: string
 *                     description: JSON string containing output results from the activity
 *                     example: "{\"verified\": true}"
 *                   process_data:
 *                     type: string
 *                     description: JSON string containing additional process information
 *                     example: "{\"step\": \"verification\"}"
 *                   error:
 *                     type: string
 *                     description: Error message if the activity failed, empty string if successful
 *                     example: ""
 *                   elapsed_time:
 *                     type: integer
 *                     minimum: 0
 *                     description: Duration of the activity execution in seconds
 *                     example: 5
 */
router.get(
  '/logs/:id',
  withValidators({
    method: 'get',
    path: '/claims/logs/:id',
    summary: 'Get activity logs for a specific claim',
    params: {
      schema: ClaimDomain.validators.ClaimGetRequestSchema
    },
    response: {
      description: 'Return logs for the claim',
      schema: ClaimDomain.validators.ClaimExecutionsSteps.array(),
      // remove invalid logs to avoid breaking the whole list
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved logs for claim',
      onError: 'Failed to retrieve logs for claim'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results =
      await locals.environment.claimController.getClaimExecutionSteps(
        params.id,
        userContext.requestId,
        userContext.userId
      )

    send(results)
  })
)

/**
 * @swagger
 * /claims/{id}/edi/download:
 *   get:
 *     summary: Download EDI file for a claim
 *     description: Retrieve the EDI file associated with a specific claim by ID.
 *     tags:
 *       - Claims
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the claim for which to download the EDI file
 *     responses:
 *       200:
 *         description: Successfully retrieved EDI file
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 *             example: |
 *               Claim_abc123.edi
 */
router.get(
  '/:id/edi/download',
  withValidators({
    method: 'get',
    path: '/claims/:id/edi/download',
    summary: 'Download EDI file for a specific claim',
    params: {
      schema: ClaimDomain.validators.ClaimGetRequestSchema
    },
    response: {
      description: 'Return EDI file for the claim',
      schema: ClaimDomain.validators.ClaimEdiFileGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully downloaded EDI file for claim',
      onError: 'Failed to retrieve EDI file for claim'
    }
  })(
    async ({ params, locals, userContext, setResHeader, send, sendStatus }) => {
      let ediFile: { filename: string; content: string; mimeType: string }

      try {
        ediFile = await locals.environment.claimController.getClaimEDIBuffer(
          params.id,
          userContext.requestId,
          userContext.userId
        )
      } catch (error) {
        // Claim has no EDI to download -> 204 No Content (not 404).
        if (isNoEdiContentError(error)) {
          sendStatus(204)
          return
        }

        throw error
      }

      const { filename, content, mimeType } = ediFile

      setResHeader('Content-Type', mimeType)
      setResHeader('Content-Disposition', `attachment; filename="${filename}"`)
      setResHeader('Content-Length', content.length)

      send(content)
    }
  )
)

/**
 * @swagger
 * /claims/encounters/{encounterId}/edi:bulkDownload:
 *   post:
 *     summary: Download EDI files for all claims in an encounter
 *     description: Resolve claim IDs for the encounter and return all available EDI files as a zip archive.
 *     tags:
 *       - Claims
 *     parameters:
 *       - in: path
 *         name: encounterId
 *         required: true
 *         schema:
 *           type: string
 *         description: Encounter ID used to resolve claim IDs for download
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               archiveName:
 *                 type: string
 *                 description: Optional archive name without extension (max 120 characters).
 *               includeManifest:
 *                 type: boolean
 *                 default: true
 *                 description: Include a manifest.json file with success/failure details.
 *               reason:
 *                 type: string
 *                 description: Optional audit reason for the bulk download (max 500 characters).
 *     responses:
 *       200:
 *         description: Successfully created encounter EDI archive
 *         content:
 *           application/zip:
 *             schema:
 *               type: string
 *               format: binary
 */
router.post(
  '/encounters/:encounterId/edi\\:bulkDownload',
  withValidators({
    method: 'post',
    path: '/claims/encounters/:encounterId/edi:bulkDownload',
    summary: 'Download EDI files for all claims in an encounter',
    params: {
      schema: ClaimDomain.validators.ClaimEdiBulkDownloadByEncounterParamsSchema
    },
    body: {
      schema:
        ClaimDomain.validators.ClaimEdiBulkDownloadByEncounterRequestSchema
    },
    response: {
      description: 'Return streamed zip archive containing encounter EDI files',
      schema: ClaimDomain.validators.ClaimEdiBulkDownloadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully generated encounter bulk EDI archive',
      onError: 'Failed to generate encounter bulk EDI archive'
    }
  })(
    async ({
      params,
      body,
      locals,
      userContext,
      setResHeader,
      callHandler,
      sendStatus
    }) => {
      let archive: { filename: string; content: Readable; mimeType: string }

      try {
        archive =
          await locals.environment.claimController.getBulkClaimEdiArchiveByEncounter(
            params.encounterId,
            body,
            userContext.requestId,
            userContext.userId
          )
      } catch (error) {
        // Encounter has no claims (orphan, or an org the user can't see) ->
        // 204 No Content (not 404); there is simply nothing to archive.
        if (isNoEdiContentError(error)) {
          sendStatus(204)
          return
        }

        throw error
      }

      await streamZipArchiveResponse({
        filename: archive.filename,
        mimeType: archive.mimeType,
        content: archive.content,
        setResHeader,
        callHandler
      })
    }
  )
)

/**
 * @swagger
 * /claims/edi:bulkDownload:
 *   post:
 *     summary: Download EDI files for multiple claims
 *     description: Retrieve multiple claim EDI files and return them as a zip archive.
 *     tags:
 *       - Claims
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - claimIds
 *             properties:
 *               claimIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 minItems: 1
 *                 maxItems: 10
 *               archiveName:
 *                 type: string
 *                 description: Optional archive name without extension (max 120 characters).
 *               includeManifest:
 *                 type: boolean
 *                 default: true
 *                 description: Include a manifest.json file with success/failure details.
 *               reason:
 *                 type: string
 *                 description: Optional audit reason for the bulk download (max 500 characters).
 *     responses:
 *       200:
 *         description: Successfully created EDI archive
 *         content:
 *           application/zip:
 *             schema:
 *               type: string
 *               format: binary
 */
router.post(
  '/edi\\:bulkDownload',
  withValidators({
    method: 'post',
    path: '/claims/edi:bulkDownload',
    summary: 'Download EDI files for multiple claims',
    body: {
      schema: ClaimDomain.validators.ClaimEdiBulkDownloadRequestSchema
    },
    response: {
      description: 'Return streamed zip archive containing EDI files',
      schema: ClaimDomain.validators.ClaimEdiBulkDownloadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully generated bulk EDI archive',
      onError: 'Failed to generate bulk EDI archive'
    }
  })(async ({ body, locals, userContext, setResHeader, callHandler }) => {
    const { filename, content, mimeType } =
      await locals.environment.claimController.getBulkClaimEdiArchive(
        body,
        userContext.requestId,
        userContext.userId
      )

    await streamZipArchiveResponse({
      filename,
      mimeType,
      content,
      setResHeader,
      callHandler
    })
  })
)

/**
 * @swagger
 * /claims/feedback:
 *   post:
 *     summary: Submit customer feedback for claims
 *     description: Log customer feedback regarding claims processing, recommendations, or overall experience. Comments are required when feedback type is negative.
 *     tags:
 *       - Claims
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - orgID
 *               - claimId
 *               - feedbackType
 *             properties:
 *               orgID:
 *                 type: string
 *                 description: Organization identifier
 *                 example: "1234"
 *               claimId:
 *                 type: string
 *                 description: Claim identifier the feedback relates to
 *                 example: "1234"
 *               feedbackType:
 *                 type: string
 *                 enum: [up, down]
 *                 description: Type of feedback - positive (up) or negative (down)
 *                 example: "down"
 *               comment:
 *                 type: string
 *                 description: Optional comment, required when feedbackType is "down"
 *                 example: "The recommendation missed important context"
 *     responses:
 *       200:
 *         description: Feedback successfully logged
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Feedback logged successfully"
 */
router.post(
  '/feedback',
  withValidators({
    method: 'post',
    path: '/claims/feedback',
    summary: 'Submit customer feedback for claims',
    body: {
      schema: FeedbackRequestSchema
    },
    response: {
      description: 'Feedback logged successfully',
      schema: FeedbackResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully logged customer feedback',
      onError: 'Failed to log customer feedback'
    }
  })(async ({ body, locals, userContext, send }) => {
    const results = await locals.environment.claimController.logFeedback(
      body,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * @swagger
 * /claims/filter-options:
 *   post:
 *     summary: Get filter options for claims fields
 *     description: Get autocomplete options for specific claim fields based on a search prefix. Returns matching values for fields like patient name, payer, claim status, etc.
 *     tags:
 *       - Claims
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - field
 *               - search
 *             properties:
 *               field:
 *                 type: string
 *                 enum: [patientName, payer, claimStatus, patientId, id, encounterId, denialCodes]
 *                 description: The field to get filter options for
 *                 example: "patientName"
 *               search:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *                 description: The search term to filter options (prefix search)
 *                 example: "john"
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional organization IDs to filter results
 *                 example: ["org1", "org2"]
 *     responses:
 *       200:
 *         description: Filter options retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 field:
 *                   type: string
 *                   description: The field that was searched
 *                   example: "patientName"
 *                 options:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Array of matching options for the field
 *                   example: ["John Doe", "John Smith", "Johnny Wilson"]
 */
router.post(
  '/filter-options',
  withValidators({
    method: 'post',
    path: '/claims/filter-options',
    summary: 'Get filter options for claims fields',
    body: {
      schema: ClaimDomain.validators.ClaimFilterOptionsRequestSchema
    },
    response: {
      description: 'Return list of filter options',
      schema: ClaimDomain.validators.ClaimFilterOptionsResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved claim filter options',
      onError: 'Failed to retrieve claim filter options'
    }
  })(async ({ body, locals, userContext, send }) => {
    const { organizationIds, ...requestData } = body
    const results = await locals.environment.claimController.getFilterOptions(
      requestData,
      organizationIds,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

export { router as claimsRouter }
