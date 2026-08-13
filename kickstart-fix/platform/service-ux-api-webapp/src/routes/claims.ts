import { type Request, type Response, Router } from 'express'
import { commonMetrics } from '@/library-common-metrics/index'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { requireAuth } from '../middlewares/requireAuth'
import { validateBody } from '../middlewares/validate'
import { FeedbackRequestSchema } from '../schemas/claims'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

router.use(requireAuth)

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
 *                     enum: [id, encounterId, patientName, patientId, payer, potentialAmount, lastUpdated, claimStatus, allowedAmount, billedAmount, paidAmount, deniedAmount]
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
 *       400:
 *         description: Invalid request parameters or validation errors
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Invalid date range: start date must be before end date"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting all claims: Internal server error"
 */
router.post(
  '/',
  commonMetrics.trackApiParsePayloadSafe(
    ClaimDomain.validators.ClaimListRequestSchema,
    ClaimDomain.validators.ClaimListResponseSchema
  ),
  validateBody(ClaimDomain.validators.ClaimListRequestSchema),
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const result = await res.locals.environment.claimController.getClaims(
        req.body,
        requestId,
        userId
      )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'POST /claims completed',
        requestId,
        userId,
        metadata: {
          duration
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to get all claims',
        requestId,
        userId,
        metadata: {
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })

      res.status(500).json({
        error: `Error while getting all claims: ${errorMessage}`
      })
    }
  }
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
 *       500:
 *         description: Internal server error
 */
router.get(
  '/:id',
  commonMetrics.trackApiParsePayloadSafe(
    ClaimDomain.validators.ClaimGetRequestSchema,
    ClaimDomain.validators.ClaimGetResponseSchema
  ),
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const result = await res.locals.environment.claimController.getClaim(
        req.params.id,
        requestId,
        userId
      )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Claim retrieved successfully',
        requestId,
        userId,
        metadata: {
          duration
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      const statusCode = (error as any).statusCode || 500

      logger.error({
        message: 'Failed to get claim',
        requestId,
        userId,
        metadata: {
          duration,
          error: error instanceof Error ? error.message : String(error)
        }
      })

      res.status(statusCode).json({
        error: `Error while getting claim: ${errorMessage}`
      })
    }
  }
)

/**
 * @swagger
 * /claims/logs/{claimId}:
 *   get:
 *     summary: Get activity logs for a specific claim
 *     description: Retrieve all workflow activity logs associated with a specific claim ID. Returns detailed information about each step in the claim processing workflow including execution status, timing, and any errors.
 *     tags:
 *       - Claims
 *     parameters:
 *       - in: path
 *         name: claimId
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
 *       400:
 *         description: Invalid claimId parameter
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Invalid claimId: must be a non-empty string"
 *       404:
 *         description: No logs found for the specified claim ID
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "No activity logs found for claim ID: claim_123"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while getting claim logs: Internal server error"
 */
router.get('/logs/:claimId', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const { claimId } = req.params

    const result = await res.locals.environment.claimController.getClaimLogs(
      claimId,
      requestId,
      userId
    )

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'Claim logs retrieved successfully',
      requestId,
      userId,
      metadata: {
        claimId,
        logsCount: result.length,
        duration
      }
    })

    res.status(200).json(result)
  } catch (error) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    const errorMessage = error instanceof Error ? error.message : String(error)
    const statusCode = (error as any).statusCode || 500

    logger.error({
      message: 'Failed to get claim logs',
      requestId,
      userId,
      metadata: {
        claimId: req.params.claimId,
        duration,
        error: errorMessage
      }
    })

    res.status(statusCode).json({
      error: `Error while getting claim logs: ${errorMessage}`
    })
  }
})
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
 *       404:
 *         description: EDI content not found for this claim
 *       500:
 *         description: Internal server error
 */
router.get('/:id/edi/download', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const { filename, content, mimeType } =
      await res.locals.environment.claimController.getClaimEDIBuffer(
        req.params.id,
        requestId,
        userId
      )

    res.setHeader('Content-Type', mimeType)
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.setHeader('Content-Length', content.length)

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'EDI file successfully sent',
      requestId,
      userId,
      metadata: {
        duration
      }
    })

    res.send(content)
  } catch (error) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    const errorMessage = error instanceof Error ? error.message : String(error)
    const statusCode = (error as any).statusCode || 500

    logger.error({
      message: 'Failed to get EDI file for claim',
      requestId,
      userId,
      metadata: {
        duration,
        statusCode,
        error: errorMessage
      }
    })

    res.status(statusCode).json({
      error: `Error while getting EDI file for claim: ${errorMessage}`
    })
  }
})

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
 *       400:
 *         description: Invalid request data or missing required comment for negative feedback
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Comment is required when feedback type is \"down\""
 *       401:
 *         description: Unauthorized - authentication required
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Error while logging feedback: Internal server error"
 */
router.post(
  '/feedback',
  validateBody(FeedbackRequestSchema),
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const authReq = req as RequestWithAuth
    const userId = authReq.userId || ''

    try {
      await res.locals.environment.claimController.logFeedback(
        req.body,
        userId,
        requestId
      )

      const duration = `${(performance.now() - start).toFixed(2)}ms`

      res.status(200).json({
        message: 'Feedback logged successfully'
      })
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to log feedback',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(500).json({
        error: `Error while logging feedback: ${errorMessage}`
      })
    }
  }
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
 *       400:
 *         description: Invalid request parameters
 *       500:
 *         description: Internal server error
 */
router.post(
  '/filter-options',
  validateBody(ClaimDomain.validators.ClaimFilterOptionsRequestSchema),
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const { organizationIds, ...requestData } = req.body

      const result =
        await res.locals.environment.claimController.getFilterOptions(
          requestData,
          organizationIds,
          requestId,
          userId
        )

      const duration = `${(performance.now() - start).toFixed(2)}ms`
      logger.info({
        message: 'Claim filters retrieved successfully',
        requestId,
        userId,
        metadata: {
          duration
        }
      })

      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to get filter options',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(500).json({
        error: `Error while getting filter options: ${errorMessage}`
      })
    }
  }
)

export { router as claimsRouter }
