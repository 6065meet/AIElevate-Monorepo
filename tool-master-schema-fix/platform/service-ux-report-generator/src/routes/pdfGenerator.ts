import { Router } from 'express'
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
    const pdfBuffer = await locals.environment.pdfController.generatePDF({
      url: body.url,
      cookieHeader: req.headers.cookie,
      requestId: userContext.requestId
    })

    // Set explicit Content-Type for PDF
    setResHeader('Content-Type', 'application/pdf')
    setResHeader('Content-Disposition', 'attachment; filename=generated.pdf')
    setResHeader('Content-Transfer-Encoding', 'binary')

    sendBinary(pdfBuffer)
  })
)

/**
 * @swagger
 * /generate-pdf/bulk:download:
 *   post:
 *     summary: Generate PDFs for multiple URLs and download as zip
 *     description: Generates multiple PDFs and returns them as a zip archive with an optional manifest.
 *     tags:
 *       - PDF Generation
 *     security:
 *       - cookieAuth: []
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
  '/bulk\\:download',
  withValidators({
    method: 'post',
    path: '/generate-pdf/bulk:download',
    summary: 'Generate PDFs for multiple URLs and download as zip',
    body: {
      schema: ReportDomain.validators.PdfBulkDownloadRequestSchema
    },
    response: {
      schema: ReportDomain.validators.PdfBulkDownloadResponseSchema,
      description: 'Return streamed zip archive containing generated PDFs'
    },
    loggerMessages: {
      onSuccess: 'Bulk PDF archive generated successfully',
      onError: 'Failed to generate bulk PDF archive'
    }
  })(async ({ body, req, locals, userContext, setResHeader, callHandler }) => {
    const archive =
      await locals.environment.pdfController.generateBulkPDFArchive(
        body,
        req.headers.cookie,
        userContext.requestId,
        userContext.userId
      )

    setResHeader('Content-Type', archive.mimeType)
    setResHeader(
      'Content-Disposition',
      `attachment; filename="${archive.filename}"`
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
          archive.content.destroy()
          reject(new Error('Client disconnected before response completed'))
          return
        }

        resolve()
      }

      const cleanup = () => {
        archive.content.off('error', onStreamError)
        if (streamResponse) {
          streamResponse.off('finish', onResFinish)
          streamResponse.off('close', onResClose)
        }
      }

      archive.content.on('error', onStreamError)

      callHandler((_, res) => {
        streamResponse = res
        res.status(200)
        res.once('finish', onResFinish)
        res.once('close', onResClose)
        archive.content.pipe(res)
      })
    })
  })
)

export { router as pdfGeneratorRouter }
