import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireApiWebappKey, requireAuth } from '@/src/middlewares/requireAuth'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /email-digest/email-reports/{reportId}/details:
 *   get:
 *     summary: Get public report details by access token
 *     description: Retrieve metadata for a generated email digest report using a one-time access token.
 *     tags:
 *       - Email Digest - Reports
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the report
 *       - in: query
 *         name: access_token
 *         required: true
 *         schema:
 *           type: string
 *         description: Access token for the report
 *     responses:
 *       200:
 *         description: Successfully retrieved public report details
 *       400:
 *         description: Invalid token format or validation error
 *       404:
 *         description: Report not found
 */
router.get(
  '/email-reports/:reportId/details',
  withValidators({
    method: 'get',
    path: '/email-digest/email-reports/:reportId/details',
    summary: 'Get public report details by access token',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicParamsSchema,
      description: 'Path parameters'
    },
    query: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicQuerySchema
    },
    response: {
      description: 'Public report details',
      schema:
        EmailDigestDomain.validators.EmailDigestReportsPublicReportDetailsSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved public report details',
      onError: 'Failed to get public report details'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    const report =
      await locals.environment.emailDigestController.getPublicReport(
        params.reportId,
        query.access_token,
        userContext
      )

    send(report)
  })
)

/**
 * @swagger
 * /email-digest/email-reports/{reportId}/validate:
 *   get:
 *     summary: Validate a public report access token
 *     description: Validates reportId/access_token for public email digest report links without returning image content.
 *     tags:
 *       - Email Digest - Reports
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the report
 *       - in: query
 *         name: access_token
 *         required: true
 *         schema:
 *           type: string
 *         description: Access token for the report
 *     responses:
 *       200:
 *         description: Token is valid for the requested report
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid:
 *                   type: boolean
 *                   enum: [true]
 *       400:
 *         description: Invalid token format or validation error
 *       404:
 *         description: Report not found
 */
router.get(
  '/email-reports/:reportId/validate',
  withValidators({
    method: 'get',
    path: '/email-digest/email-reports/:reportId/validate',
    summary: 'Validate a public report access token',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicParamsSchema,
      description: 'Path parameters'
    },
    query: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicQuerySchema
    },
    response: {
      description: 'Public report token validation result',
      schema:
        EmailDigestDomain.validators
          .EmailDigestReportsPublicValidateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully validated public report token',
      onError: 'Failed to validate public report token'
    }
  })(async ({ params, query, locals, userContext, send }) => {
    await locals.environment.emailDigestController.validatePublicReportAccessToken(
      params.reportId,
      query.access_token,
      userContext
    )

    send({ valid: true })
  })
)

/**
 * @swagger
 * /email-digest/email-reports/send:
 *   post:
 *     summary: Send public report emails
 *     description: Sends email digest report links to recipients. This endpoint requires the internal API webapp key.
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Reports
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - recipients
 *               - subject
 *               - reportTitle
 *               - reportId
 *               - accessToken
 *             properties:
 *               recipients:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: string
 *                   format: email
 *                 description: List of recipient email addresses
 *               subject:
 *                 type: string
 *                 minLength: 1
 *                 description: Email subject line
 *               reportTitle:
 *                 type: string
 *                 minLength: 1
 *                 description: Title of the report shown in the email body
 *               reportId:
 *                 type: string
 *                 pattern: '^[a-zA-Z0-9_-]+$'
 *                 description: ID of the generated report
 *               accessToken:
 *                 type: string
 *                 pattern: '^[a-f0-9]{48}$'
 *                 description: 48-character hex access token for the report
 *     responses:
 *       200:
 *         description: Per-recipient send results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 successfulRecipients:
 *                   type: array
 *                   items:
 *                     type: string
 *                     format: email
 *                   description: Recipients that successfully received the report email
 *                 failedRecipients:
 *                   type: array
 *                   items:
 *                     type: string
 *                     format: email
 *                   description: Recipients that failed to receive the report email
 *       400:
 *         description: Invalid request body or missing required fields
 *       401:
 *         description: Missing or invalid API webapp key
 */
router.post(
  '/email-reports/send',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/email-reports/send',
    summary: 'Send public report emails',
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestReportsSendEmailRequestSchema,
      description:
        'Recipients and report token details for digest email sending'
    },
    response: {
      description: 'Per-recipient email send result',
      schema:
        EmailDigestDomain.validators.EmailDigestReportsSendEmailResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully sent public report emails',
      onError: 'Failed to send public report emails'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.sendPublicReportEmails(
        body,
        userContext
      )

    send(result)
  })
)

/**
 * @swagger
 * /email-digest/email-reports/report-data:
 *   post:
 *     summary: Get full email digest report data
 *     description: Returns report_data for testing widgets using a custom dateRange, comparisonDateRange, and optional organizationIds.
 *     security:
 *       - sessionAuth: []
 *     tags:
 *       - Email Digest - Reports
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *               - comparisonDateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               comparisonDateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-25'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-31'
 *                 description: Comparison period used to compute trend values.
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Full report_data object for the requested window
 */
router.post(
  '/email-reports/report-data',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/email-digest/email-reports/report-data',
    summary: 'Get full email digest report data',
    body: {
      schema: EmailDigestDomain.validators.EmailDigestReportDataRequestSchema,
      description: 'Date range filters used to compute all digest widgets'
    },
    response: {
      description: 'Email digest report_data payload',
      schema: EmailDigestDomain.validators.EmailDigestReportDataResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved email digest report data',
      onError: 'Failed to get email digest report data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getReportData(body)
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/user-activity:
 *   post:
 *     summary: Get user activity widget data
 *     description: Returns aggregated user activity metrics for the email digest widget, including claim submission and approval counts with week-over-week trends
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *               - comparisonDateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               comparisonDateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-25'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-31'
 *                 description: Comparison period used to compute trend values.
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: User activity widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     user_login:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         count:
 *                           type: number
 *                         trends:
 *                           type: object
 *                           properties:
 *                             value:
 *                               type: number
 *                             percent:
 *                               type: number
 *                     claims_viewed:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         count:
 *                           type: number
 *                         trends:
 *                           type: object
 *                           properties:
 *                             value:
 *                               type: number
 *                             percent:
 *                               type: number
 *                     file_837_downloaded:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         count:
 *                           type: number
 *                         trends:
 *                           type: object
 *                           properties:
 *                             value:
 *                               type: number
 *                             percent:
 *                               type: number
 *       400:
 *         description: Invalid request body or date range
 */
router.post(
  '/widgets/user-activity',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/user-activity',
    summary: 'Get user activity widget data',
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestWidgetUserActivityRequestSchema,
      description: 'Date range for the user activity widget'
    },
    response: {
      description: 'User activity widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetUserActivityResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved user activity widget data',
      onError: 'Failed to get user activity widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetUserActivity(body)
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/top-new-denial-claims:
 *   post:
 *     summary: Get top new denial claims widget data
 *     description: Returns the top denied claims for the provided date range and organization scope
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Top new denial claims widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       potential_revenue:
 *                         type: number
 *                       claim_id:
 *                         type: number
 *                         description: The claim ID displayed to the user
 *                       internal_claim_id:
 *                         type: number
 *                         description: The claim ID used for filtering on the view link
 *                       denial_codes:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             code:
 *                               type: string
 *       400:
 *         description: Invalid request body or date range
 */
router.post(
  '/widgets/top-new-denial-claims',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/top-new-denial-claims',
    summary: 'Get top new denial claims widget data',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetTopNewDenialClaimsRequestSchema,
      description: 'Date range for the top new denial claims widget'
    },
    response: {
      description: 'Top new denial claims widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetTopNewDenialClaimsResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved top new denial claims widget data',
      onError: 'Failed to get top new denial claims widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetTopNewDenialClaims(
        body
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/last-period-at-a-glance:
 *   post:
 *     summary: Get last period at a glance widget data
 *     description: Returns period summary metrics and trend comparison between the requested dateRange and comparisonDateRange
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *               - comparisonDateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               comparisonDateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-25'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2025-12-31'
 *                 description: Comparison period used to compute trend values for claims_resolved and average_denials_per_day
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Last period at a glance widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     points:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           date:
 *                             type: string
 *                             format: date-time
 *                           value:
 *                             type: number
 *                     claims_resolved:
 *                       type: object
 *                       properties:
 *                         value:
 *                           type: number
 *                         trend:
 *                           type: object
 *                           properties:
 *                             value:
 *                               type: number
 *                             percent:
 *                               type: number
 *                     average_denials_per_day:
 *                       type: object
 *                       properties:
 *                         value:
 *                           type: number
 *                         trend:
 *                           type: object
 *                           properties:
 *                             value:
 *                               type: number
 *                             percent:
 *                               type: number
 *       400:
 *         description: Invalid request body, date range, or missing comparisonDateRange
 */
router.post(
  '/widgets/last-period-at-a-glance',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/last-period-at-a-glance',
    summary: 'Get last period at a glance widget data',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetLastPeriodAtAGlanceRequestSchema,
      description: 'Date range for the last period at a glance widget'
    },
    response: {
      description: 'Last period at a glance widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetLastPeriodAtAGlanceResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved last period at a glance widget data',
      onError: 'Failed to get last period at a glance widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetLastPeriodAtAGlance(
        body
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/key-updates-top-claims-resolved:
 *   post:
 *     summary: Get key updates top claims resolved widget data
 *     description: Returns total recovered amount and the top 3 high-value denied claims recovered for the requested date range
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Key updates top claims resolved widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_recovered_amount:
 *                       type: number
 *                     top_claims_resolved:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           claim_id:
 *                             type: number
 *                           denial_codes:
 *                             type: array
 *                             items:
 *                               type: string
 *                           revenue:
 *                             type: number
 *       400:
 *         description: Invalid request body or date range
 */
router.post(
  '/widgets/key-updates-top-claims-resolved',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/key-updates-top-claims-resolved',
    summary: 'Get key updates top claims resolved widget data',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema,
      description: 'Date range for the key updates top claims resolved widget'
    },
    response: {
      description: 'Key updates top claims resolved widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved key updates top claims resolved widget data',
      onError: 'Failed to get key updates top claims resolved widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetKeyUpdatesTopClaimsResolved(
        body
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/key-updates-top-denial-insights:
 *   post:
 *     summary: Get key updates top denial insights widget data
 *     description: Returns total denial count and the top payer and denial code with the most denied claims for the email digest widget
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Key updates top denial insights widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_denials:
 *                       type: number
 *                     payer_with_most_denied_claims:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         payer_id:
 *                           type: number
 *                         payer_name:
 *                           type: string
 *                         payer_logo:
 *                           type: string
 *                     code_with_most_denied_claims:
 *                       type: object
 *                       properties:
 *                         code:
 *                           type: string
 *       400:
 *         description: Invalid request body or date range
 */
router.post(
  '/widgets/key-updates-top-denial-insights',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/key-updates-top-denial-insights',
    summary: 'Get key updates top denial insights widget data',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema,
      description: 'Date range for the key updates top denial insights widget'
    },
    response: {
      description: 'Key updates top denial insights widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved key updates top denial insights widget data',
      onError: 'Failed to get key updates top denial insights widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetKeyUpdatesTopDenialInsights(
        body
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/widgets/key-updates-policies-changes:
 *   post:
 *     summary: Get key updates policies changes widget data
 *     description: Returns a summary of new and updated payer policies for the email digest widget
 *     security:
 *       - apiWebappKey: []
 *     tags:
 *       - Email Digest - Widgets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dateRange
 *             properties:
 *               dateRange:
 *                 type: object
 *                 required:
 *                   - start
 *                   - end
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-01'
 *                   end:
 *                     type: string
 *                     format: date
 *                     example: '2026-01-07'
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Optional list of organization IDs to filter by
 *     responses:
 *       200:
 *         description: Key updates policies changes widget data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_new_changes:
 *                       type: number
 *                     new_policies_count:
 *                       type: number
 *                     policies_updated_count:
 *                       type: number
 *                     policies:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           type:
 *                             type: string
 *                             enum: [new, update]
 *                           name:
 *                             type: string
 *                           description:
 *                             type: string
 *                           policy_id:
 *                             type: number
 *                           payer_name:
 *                             type: string
 *                             nullable: true
 *                             description: Parent payer or health plan company name
 *                           plan_name:
 *                             type: string
 *                             nullable: true
 *                           date_effective:
 *                             type: string
 *                             format: date
 *                             nullable: true
 *                             description: Policy effective date (YYYY-MM-DD)
 *                           updated_at:
 *                             type: string
 *                             format: date
 *                             nullable: true
 *                             description: Policy last updated date (YYYY-MM-DD)
 *                           file_url:
 *                             type: string
 *                             format: uri
 *                             nullable: true
 *                             description: URL to the policy document
 *       400:
 *         description: Invalid request body or date range
 */
router.post(
  '/widgets/key-updates-policies-changes',
  requireApiWebappKey,
  withValidators({
    method: 'post',
    path: '/email-digest/widgets/key-updates-policies-changes',
    summary: 'Get key updates policies changes widget data',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema,
      description: 'Date range for the key updates policies changes widget'
    },
    response: {
      description: 'Key updates policies changes widget data',
      schema:
        EmailDigestDomain.validators
          .EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Retrieved key updates policies changes widget data',
      onError: 'Failed to get key updates policies changes widget data'
    }
  })(async ({ body, locals, send }) => {
    const result =
      await locals.environment.emailDigestController.getWidgetKeyUpdatesPoliciesChanges(
        body
      )
    send(result)
  })
)

router.use(requireAuth)
/**
 * @swagger
 * /email-digest/schedulers:
 *   get:
 *     summary: Get email digest schedulers
 *     description: |
 *       Retrieve a list of email digest schedulers using offset pagination.
 *
 *       **Sort fields:** `id`, `description`, `email_title`, `start_on`, `frequency`, `status`,
 *       `recipients_count`, `timezone`, `next_send_date`,
 *       `last_report_results.status`, `last_report_results.date_sent`
 *
 *       **Filter fields:** `id`, `description`, `email_title`, `recipients`, `start_on`,
 *       `frequency`, `status`, `recipients_count`, `timezone`,
 *       `next_send_date`, `last_report_results.status`
 *
 *       **Filter operators:** `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `includes`, `exists`, `notExists`
 *
 *       **Example URL:**
 *       `/email-digest/schedulers?type=offset&page=1&size=50&sort[0]=next_send_date:asc`
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [offset]
 *           default: offset
 *         description: Pagination type — must be "offset"
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           example: 'next_send_date:asc'
 *         description: |
 *           Enter only the expression value in this field.
 *           Sort expression in `field:direction` format (e.g. `next_send_date:asc`).
 *           Bracket notation is supported in URL keys (`sort[0]=next_send_date:asc&sort[1]=description:asc`).
 *           In Swagger input, keep value-only format (for example `next_send_date:asc`).
 *       - in: query
 *         name: filter
 *         schema:
 *           type: string
 *           example: 'status:eq:active'
 *         description: |
 *           Enter only the expression value in this field.
 *           AND-filter expression in `field:operator:value` format (e.g. `status:eq:active`).
 *           Bracket notation is supported in URL keys (`filter[0]=...&filter[1]=...`).
 *           In Swagger input, keep value-only format (for example `status:eq:active`).
 *       - in: query
 *         name: filterOr
 *         schema:
 *           type: string
 *           example: 'frequency:eq:weekly'
 *         description: |
 *           Enter only the expression value in this field.
 *           OR-filter expression in `field:operator:value` format.
 *           Bracket notation is supported in URL keys (`filterOr[0]=...&filterOr[1]=...`).
 *           In Swagger input, keep value-only format.
 *       - in: query
 *         name: debug
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include the raw Elasticsearch query in the response metadata
 *     responses:
 *       200:
 *         description: Successfully retrieved email digest schedulers
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestSchedulers'
 *                 metadata:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         type:
 *                           type: string
 *                           enum: [offset]
 *                         page:
 *                           type: integer
 *                         size:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                         hasMore:
 *                           type: boolean
 *                         filtering:
 *                           type: object
 *                           description: Present when response parsing strategy filters invalid items
 *                           properties:
 *                             totalItemsOnPage:
 *                               type: integer
 *                             validItems:
 *                               type: integer
 *                             filteredOut:
 *                               type: integer
 *                     sort:
 *                       type: array
 *                       items:
 *                         type: array
 *                         items:
 *                           type: string
 *                     filter:
 *                       type: array
 *                       items:
 *                         type: object
 *                     filterOr:
 *                       type: array
 *                       items:
 *                         type: object
 *                     debug:
 *                       type: object
 *                       description: Present when `debug=true`
 *                       properties:
 *                         filteredOut:
 *                           type: object
 *                           properties:
 *                             count:
 *                               type: integer
 *                             items:
 *                               type: array
 *                               items:
 *                                 type: object
 *                         esQuery:
 *                           type: object
 *       400:
 *         description: Invalid query parameters or sort/filter field not allowed
 */
router.get(
  '/schedulers',
  withValidators({
    method: 'get',
    path: '/email-digest/schedulers',
    summary: 'Get email digest schedulers',
    query: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetListParamsSchema,
      description: 'Query parameters for retrieving schedulers list'
    },
    response: {
      description: 'Return email digest schedulers list',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Retrieved email digest schedulers',
      onError: 'Failed to get email digest schedulers'
    }
  })(async ({ query, locals, send, userContext }) => {
    const result = await locals.environment.emailDigestController.getSchedulers(
      query,
      userContext
    )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers:
 *   post:
 *     summary: Create a new scheduler
 *     description: Create a new email digest scheduler with automatic next send date calculation
 *     tags:
 *       - Email Digest - Schedulers
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - description
 *               - email_title
 *               - recipients
 *               - start_on
 *               - frequency
 *               - status
 *             properties:
 *               description:
 *                 type: string
 *               email_title:
 *                 type: string
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               start_on:
 *                 type: string
 *                 format: date-time
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Scheduler created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 */
router.post(
  '/schedulers',
  withValidators({
    method: 'post',
    path: '/email-digest/schedulers',
    summary: 'Create a new scheduler',
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema,
      description: 'Scheduler data to create'
    },
    response: {
      description: 'Created scheduler',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created scheduler',
      onError: 'Failed to create scheduler'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.createScheduler(
        body,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/email-reports/preview:
 *   post:
 *     summary: Create preview scheduler and generate preview report
 *     description: Creates an inactive preview scheduler and executes preview report generation without sending emails.
 *     tags:
 *       - Email Digest - Reports
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - description
 *               - email_title
 *               - recipients
 *               - start_on
 *               - frequency
 *               - status
 *             properties:
 *               description:
 *                 type: string
 *               email_title:
 *                 type: string
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               start_on:
 *                 type: string
 *                 format: date-time
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *     responses:
 *       200:
 *         description: Preview report metadata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reportId:
 *                   type: string
 *                 accessToken:
 *                   type: string
 */
router.post(
  '/email-reports/preview',
  withValidators({
    method: 'post',
    path: '/email-digest/email-reports/preview',
    summary: 'Create scheduler preview report',
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema,
      description: 'Scheduler data to create preview'
    },
    response: {
      description: 'Created preview report metadata',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulerPreviewResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created scheduler preview report',
      onError: 'Failed to create scheduler preview report'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.createSchedulerPreview(
        body,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   get:
 *     summary: Get a single scheduler
 *     description: Retrieve detailed information for a specific scheduler by ID
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     responses:
 *       200:
 *         description: Scheduler retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 *       404:
 *         description: Scheduler not found
 */
router.get(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'get',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Get a single scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Scheduler details',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved scheduler',
      onError: 'Failed to get scheduler'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result = await locals.environment.emailDigestController.getScheduler(
      params.schedulerId,
      userContext
    )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   put:
 *     summary: Update a scheduler
 *     description: Update an existing email digest scheduler (partial update supported)
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               description:
 *                 type: string
 *               email_title:
 *                 type: string
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               start_on:
 *                 type: string
 *                 format: date-time
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Scheduler updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 *       404:
 *         description: Scheduler not found
 */
router.put(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'put',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Update a scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersUpdateRequestSchema,
      description: 'Scheduler fields to update'
    },
    response: {
      description: 'Updated scheduler',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated scheduler',
      onError: 'Failed to update scheduler'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.updateScheduler(
        params.schedulerId,
        body,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   delete:
 *     summary: Delete a scheduler
 *     description: Delete an email digest scheduler
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     responses:
 *       200:
 *         description: Scheduler deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       404:
 *         description: Scheduler not found
 */
router.delete(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'delete',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Delete a scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Delete confirmation',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted scheduler',
      onError: 'Failed to delete scheduler'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.deleteScheduler(
        params.schedulerId,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/audit-report-date-params:
 *   post:
 *     summary: Audit report_date_params calculation
 *     description: |
 *       Simulates N sequential send cycles for a scheduler config without persisting anything.
 *       Each cycle advances the cron iterator from the previous send date and carries its
 *       `report_date_params` forward as `previousReportDateParams` on the next cycle.
 *       Defaults to 1 cycle; max 50.
 *     tags:
 *       - Email Digest - Schedulers
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - frequency
 *               - start_on
 *             properties:
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly, yearly]
 *                 description: Scheduler frequency
 *               start_on:
 *                 type: string
 *                 format: date-time
 *                 description: Scheduler start date (ISO 8601 UTC)
 *               permutations:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 50
 *                 default: 1
 *                 description: Number of consecutive send cycles to simulate
 *     responses:
 *       200:
 *         description: Per-cycle audit results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 results:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       cycle:
 *                         type: integer
 *                         description: 1-based cycle index
 *                       next_send_date:
 *                         type: string
 *                         format: date-time
 *                         description: Computed send date for this cycle
 *                       report_date_params:
 *                         type: object
 *                         properties:
 *                           report_start_date:
 *                             type: string
 *                           report_end_date:
 *                             type: string
 *                           comparison_start_date:
 *                             type: string
 *                           comparison_end_date:
 *                             type: string
 *       400:
 *         description: Invalid request body
 */
router.post(
  '/schedulers/audit-report-date-params',
  withValidators({
    method: 'post',
    path: '/email-digest/schedulers/audit-report-date-params',
    summary: 'Audit report_date_params calculation',
    body: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestReportDateParamsAuditRequestSchema,
      description:
        'Scheduler frequency, start date, timezone, and number of cycles to simulate'
    },
    response: {
      description: 'Per-cycle audit results',
      schema:
        EmailDigestDomain.validators
          .EmailDigestReportDateParamsAuditResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Completed report_date_params audit',
      onError: 'Failed to audit report_date_params'
    }
  })(async ({ body, locals, send }) => {
    const result =
      locals.environment.emailDigestController.auditReportDateParams(body)
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/reports:
 *   get:
 *     summary: Get email digest reports
 *     description: |
 *       Retrieve a list of generated email digest reports using offset pagination.
 *
 *       **Sort fields:** `id`, `scheduler_id`, `description`, `access_token`, `generated_at`,
 *       `image_size`, `image_width`, `image_height`, `report_results.status`, `report_results.date_sent`
 *
 *       **Filter fields:** `id`, `scheduler_id`, `description`, `access_token`, `generated_at`,
 *       `image_size`, `image_width`, `image_height`, `recipients_sent_to`, `report_results.status`
 *
 *       **Filter operators:** `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `includes`, `exists`, `notExists`
 *
 *       **Example URL:**
 *       `/email-digest/reports?type=offset&page=1&size=20&sort[0]=generated_at:desc&filter[0]=scheduler_id:eq:abc-123`
 *     tags:
 *       - Email Digest - Reports
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [offset]
 *           default: offset
 *         description: Pagination type — must be "offset"
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           example: 'generated_at:desc'
 *         description: |
 *           Enter only the expression value in this field.
 *           Sort expression in `field:direction` format (e.g. `generated_at:desc`).
 *           Bracket notation is supported in URL keys (`sort[0]=generated_at:desc&sort[1]=description:asc`).
 *           In Swagger input, keep value-only format (for example `generated_at:desc`).
 *       - in: query
 *         name: filter
 *         schema:
 *           type: string
 *           example: 'scheduler_id:eq:abc-123'
 *         description: |
 *           Enter only the expression value in this field.
 *           AND-filter expression in `field:operator:value` format (e.g. `scheduler_id:eq:abc-123`).
 *           Bracket notation is supported in URL keys (`filter[0]=...&filter[1]=...`).
 *           In Swagger input, keep value-only format (for example `scheduler_id:eq:abc-123`).
 *       - in: query
 *         name: filterOr
 *         schema:
 *           type: string
 *           example: 'report_results.status:eq:success'
 *         description: |
 *           Enter only the expression value in this field.
 *           OR-filter expression in `field:operator:value` format.
 *           Bracket notation is supported in URL keys (`filterOr[0]=...&filterOr[1]=...`).
 *           In Swagger input, keep value-only format.
 *       - in: query
 *         name: debug
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include the raw Elasticsearch query in the response metadata
 *     responses:
 *       200:
 *         description: Successfully retrieved email digest reports
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestReports'
 *                 metadata:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         type:
 *                           type: string
 *                           enum: [offset]
 *                         page:
 *                           type: integer
 *                         size:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                         hasMore:
 *                           type: boolean
 *                         filtering:
 *                           type: object
 *                           description: Present when response parsing strategy filters invalid items
 *                           properties:
 *                             totalItemsOnPage:
 *                               type: integer
 *                             validItems:
 *                               type: integer
 *                             filteredOut:
 *                               type: integer
 *                     sort:
 *                       type: array
 *                       items:
 *                         type: array
 *                         items:
 *                           type: string
 *                     filter:
 *                       type: array
 *                       items:
 *                         type: object
 *                     filterOr:
 *                       type: array
 *                       items:
 *                         type: object
 *                     debug:
 *                       type: object
 *                       description: Present when `debug=true`
 *                       properties:
 *                         filteredOut:
 *                           type: object
 *                           properties:
 *                             count:
 *                               type: integer
 *                             items:
 *                               type: array
 *                               items:
 *                                 type: object
 *                         esQuery:
 *                           type: object
 *       400:
 *         description: Invalid query parameters or sort/filter field not allowed
 */
router.get(
  '/reports',
  withValidators({
    method: 'get',
    path: '/email-digest/reports',
    summary: 'Get email digest reports',
    query: {
      schema: EmailDigestDomain.validators.EmailDigestReportsGetListParamsSchema
    },
    response: {
      description: 'Return email digest reports list',
      schema: EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Retrieved email digest reports',
      onError: 'Failed to get email digest reports'
    }
  })(async ({ query, locals, send, userContext }) => {
    const result = await locals.environment.emailDigestController.getReports(
      query,
      userContext
    )
    send(result)
  })
)

export { router as emailDigestRouter }
