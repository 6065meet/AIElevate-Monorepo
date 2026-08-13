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

/**
 * @swagger
 * /export/pdf:bulkDownload:
 *   post:
 *     summary: Generate PDFs for multiple URLs and download as zip
 *     description: Generates multiple PDF reports and returns a zip archive.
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
 *               - urls
 *             properties:
 *               urls:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uri
 *                 uniqueItems: true
 *                 minItems: 1
 *                 maxItems: 10
 *                 description: URLs must be unique.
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
 *         description: Zip archive generated successfully
 *         content:
 *           application/zip:
 *             schema:
 *               type: string
 *               format: binary
 */
router.post(
  '/pdf\\:bulkDownload',
  withValidators({
    method: 'post',
    path: '/export/pdf:bulkDownload',
    summary: 'Generate PDFs for multiple URLs and download as zip',
    body: {
      schema: ReportDomain.validators.PdfBulkDownloadRequestSchema
    },
    response: {
      description: 'Return zip archive containing generated PDF reports',
      schema: ReportDomain.validators.PdfBulkDownloadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully generated bulk PDF archive',
      onError: 'Failed to generate bulk PDF archive'
    }
  })(async ({ body, locals, userContext, req, setResHeader, callHandler }) => {
    const { content, contentDisposition, contentType } =
      await locals.environment.pdfController.handleBulkPDFStreamRequest(
        body,
        req.headers as Record<string, any>,
        userContext.requestId,
        userContext.userId
      )

    setResHeader('Content-Type', contentType || 'application/zip')
    setResHeader(
      'Content-Disposition',
      contentDisposition || 'attachment; filename=reports.zip'
    )
    setResHeader('Content-Transfer-Encoding', 'binary')

    await new Promise<void>((resolve, reject) => {
      let isDone = false
      let streamResponse: {
        off: (event: string, listener: () => void) => void
        writableEnded: boolean
      } | null = null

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
  })
)

export { router as pdfRouter }
