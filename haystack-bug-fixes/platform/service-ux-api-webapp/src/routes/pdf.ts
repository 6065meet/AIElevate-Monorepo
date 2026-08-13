import { Router } from 'express'
import { ensureBuffer } from '@/library-common-resources/utils/guards/ensureBuffer'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /export/pdf:
 *   post:
 *     summary: Generate a PDF document
 *     description: Generates a PDF document from a provided URL by proxying the request to the PDF generator service
 *     tags:
 *       - PDF
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *                 description: The URL of the page to convert to PDF
 *                 example: https://example.com/report
 *               options:
 *                 type: object
 *                 additionalProperties: true
 *                 description: Optional configuration for PDF generation
 *     responses:
 *       200:
 *         description: PDF document generated successfully
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *         headers:
 *           Content-Disposition:
 *             schema:
 *               type: string
 *             description: Attachment filename for the PDF
 *             example: attachment; filename=document.pdf
 *           Content-Transfer-Encoding:
 *             schema:
 *               type: string
 *             description: Binary transfer encoding
 *             example: binary
 *       400:
 *         description: Bad request - Invalid URL or request parameters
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
 *                   example: Invalid URL format
 *       401:
 *         description: Unauthorized - Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Authentication required
 *       500:
 *         description: Internal server error - PDF generation failed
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
 *                   example: Failed to generate PDF
 */
router.post(
  '/pdf',
  withValidators({
    method: 'post',
    path: '/export/pdf',
    summary: 'Generate a PDF document',
    body: {
      schema: ReportDomain.validators.PdfRequestSchema
    },
    response: {
      description: 'Return PDF binary data',
      schema: ReportDomain.validators.PdfResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully generated PDF',
      onError: 'Failed to generate PDF'
    }
  })(async ({ body, locals, userContext, req, setResHeader, sendBinary }) => {
    const { data, contentDisposition } =
      await locals.environment.pdfController.handlePDFRequest(
        body,
        req.headers as Record<string, any>,
        userContext.requestId,
        userContext.userId
      )

    setResHeader('Content-Type', 'application/pdf')
    setResHeader(
      'Content-Disposition',
      contentDisposition || 'attachment; filename=document.pdf'
    )
    setResHeader('Content-Transfer-Encoding', 'binary')

    sendBinary(ensureBuffer(data))
  })
)

export { router as pdfRouter }
