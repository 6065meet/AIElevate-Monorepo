import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { buildEmailDigestReportUrl } from '@/src/lib/helpers/buildEmailDigestReportUrl'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /email-digest-reports/execute/{schedulerId}:
 *   post:
 *     summary: Execute report generation by scheduler id (internal)
 *     description: Internal endpoint used by api-webapp to execute report generation for scheduler flows and preview flows.
 *     tags:
 *       - Email Digest - Reports (Internal)
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the scheduler
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               previewReport:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Report execution completed
 */
router.post(
  '/execute/:schedulerId',
  withValidators({
    method: 'post',
    path: '/email-digest-reports/execute/:schedulerId',
    summary: 'Execute report generation by scheduler id',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestExecuteBySchedulerRequestSchema,
      description: 'Execution options'
    },
    response: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestExecuteBySchedulerResponseSchema,
      description: 'Execution result'
    },
    loggerMessages: {
      onSuccess: 'Successfully executed scheduler report',
      onError: 'Failed to execute scheduler report'
    }
  })(async ({ params, body, locals, send }) => {
    const result =
      await locals.environment.emailDigestExecutionService.executeBySchedulerId(
        params.schedulerId,
        { previewReport: body.previewReport ?? false }
      )

    send(result)
  })
)

/**
 * @swagger
 * /email-digest-reports/{reportId}/image:
 *   get:
 *     summary: Get report image buffer by reportId (internal)
 *     description: >
 *       Internal endpoint that returns the PNG image buffer stored on disk for
 *       the given reportId. Used exclusively by api-webapp to proxy public
 *       email digest report image requests. No auth is required because this
 *       endpoint is only reachable inside the cluster.
 *     tags:
 *       - Email Digest - Reports (Internal)
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the report
 *     responses:
 *       200:
 *         description: PNG image buffer
 *         content:
 *           image/png:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Report image file not found on disk
 *       500:
 *         description: Internal server error
 */
router.get(
  '/:reportId/image',
  withValidators({
    method: 'get',
    path: '/email-digest-reports/:reportId/image',
    summary: 'Get report image buffer by reportId',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicParamsSchema,
      description: 'Path parameters'
    },
    response: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestReportsPublicImageResponseSchema,
      description: 'Binary PNG image buffer'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved report image',
      onError: 'Failed to retrieve report image'
    }
  })(async ({ params, locals, userContext, setResHeader, sendBinary }) => {
    const imageBuffer =
      await locals.environment.emailDigestImageService.readReportImage(
        params.reportId
      )

    locals.environment.logger.info({
      message: 'Report image retrieved',
      requestId: userContext.requestId,
      metadata: { reportId: params.reportId, bufferSize: imageBuffer.length }
    })

    setResHeader('Content-Type', 'image/png')
    sendBinary(imageBuffer)
  })
)

/**
 * @swagger
 * /email-digest-reports/{reportId}/pdf:
 *   get:
 *     summary: Get report PDF buffer by reportId (internal)
 *     description: >
 *       Internal endpoint that generates and returns a PDF buffer for the
 *       given reportId. Used by api-webapp to attach PDFs to digest emails.
 *     tags:
 *       - Email Digest - Reports (Internal)
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the report
 *     responses:
 *       200:
 *         description: PDF buffer
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 */
router.get(
  '/:reportId/pdf',
  withValidators({
    method: 'get',
    path: '/email-digest-reports/:reportId/pdf',
    summary: 'Get report PDF buffer by reportId',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestReportsPublicParamsSchema,
      description: 'Path parameters'
    },
    response: {
      schema:
        EmailDigestDomain.validators
          .EmailDigestReportsPublicImageResponseSchema,
      description: 'Binary buffer'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved report PDF',
      onError: 'Failed to retrieve report PDF'
    }
  })(async ({ params, locals, userContext, setResHeader, sendBinary }) => {
    const reportDoc = await locals.environment.dataService.getDocument(
      locals.environment.appConfigEntity.getEsIndex('email_digest_reports'),
      params.reportId
    )

    const tokenRecord =
      EmailDigestDomain.validators.EmailDigestReportsSchema.pick({
        access_token: true
      }).parse(reportDoc.properties)

    const reportUrl = buildEmailDigestReportUrl(
      locals.environment.appConfig.clientWebappBaseUrl,
      params.reportId,
      tokenRecord.access_token
    )
    const pdfBuffer = await locals.environment.pdfGeneratorService.generatePDF(
      {},
      reportUrl
    )

    locals.environment.logger.info({
      message: 'Report PDF generated',
      requestId: userContext.requestId,
      metadata: { reportId: params.reportId, bufferSize: pdfBuffer.length }
    })

    setResHeader('Content-Type', 'application/pdf')
    sendBinary(Buffer.from(pdfBuffer))
  })
)

export { router as emailDigestReportsRouter }
