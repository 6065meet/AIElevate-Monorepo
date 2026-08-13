import { Router } from 'express'
import { AuthenticationError } from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /generate-pdf:
 *   post:
 *     summary: Generate a PDF from a URL
 *     description: Takes a URL and returns a generated PDF document. The URL domain must be in the allowed domains list.
 *     tags:
 *       - PDF Generation
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/GeneratePdfRequest'
 *     responses:
 *       200:
 *         description: PDF generated successfully
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Bad request - URL is required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: 'URL is required'
 *       401:
 *         description: Unauthorized - Must be authenticated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: 'Must be authenticated'
 *       403:
 *         description: Forbidden - Domain not allowed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: 'Domain not allowed'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: 'Failed to generate PDF'
 */
router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/generate-pdf',
    summary: 'Generate a PDF from a URL',
    body: {
      schema: ReportDomain.validators.GeneratePdfRequestSchema
    },
    response: {
      schema: ReportDomain.validators.GeneratePdfResponseSchema,
      description: 'PDF generated successfully'
    },
    loggerMessages: {
      onSuccess: 'PDF generated successfully',
      onError: 'Failed to generate PDF'
    }
  })(async ({ body, req, locals, userContext, setResHeader, sendBinary }) => {
    const environment = locals.environment

    environment.logger.info({
      message: 'PDF generation request received',
      requestId: userContext.requestId,
      metadata: { url: body.url, hasCookie: !!req.headers.cookie }
    })

    const { url } = body

    if (!req.headers.cookie) {
      environment.logger.error({
        message: 'HTTP 401 Must be authenticated',
        requestId: userContext.requestId,
        metadata: { url, headers: req.headers }
      })
      throw new AuthenticationError('Must be authenticated')
    }

    const cookie: Record<string, string> = { cookie: req.headers.cookie }

    environment.logger.info({
      message: 'Starting PDF generation',
      requestId: userContext.requestId,
      metadata: { url }
    })

    const pdfBuffer = await environment.pdfGeneratorService.generatePDF(
      cookie,
      url
    )

    environment.logger.info({
      message: 'PDF generated successfully',
      requestId: userContext.requestId,
      metadata: { bufferSize: pdfBuffer.length }
    })

    // Set explicit Content-Type for PDF
    setResHeader('Content-Type', 'application/pdf')
    setResHeader('Content-Disposition', 'attachment; filename=generated.pdf')
    setResHeader('Content-Transfer-Encoding', 'binary')

    sendBinary(pdfBuffer)
  })
)

export { router as pdfGeneratorRouter }
