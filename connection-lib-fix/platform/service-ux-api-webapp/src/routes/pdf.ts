import { type Request, type Response, Router } from 'express'
import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { ensureBuffer } from '@/library-common-resources/utils/guards/ensureBuffer'
import { requireAuth } from '../middlewares/requireAuth'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

router.use(requireAuth)

// TODO: will remove this endpoint when FE confirms the one below works

// router.post('/pdf', async (req: Request, res: Response): Promise<void> => {
//   try {
//     const data = { url: req.body?.url }
//     const headers = req.headers

//     if (!data?.url) {
//       res.status(400).json({ error: 'URL is required' })
//       return
//     }

//     // Forward the request to the PDF generator service
//     const response = await axios.post(
//       `${appConfig.pdfGeneratorURL}/generate-pdf`,
//       data,
//       {
//         headers,
//         responseType: 'arraybuffer' // Important for handling PDF binary data
//       }
//     )

//     // Set explicit Content-Type for PDF
//     res.setHeader('Content-Type', 'application/pdf')
//     res.setHeader(
//       'Content-Disposition',
//       response.headers['content-disposition'] ||
//         'attachment; filename=document.pdf'
//     )

//     // Make sure the data isn't processed as JSON
//     res.setHeader('Content-Transfer-Encoding', 'binary')

//     // Send the PDF data as raw binary without any transformation
//     res.end(response.data)
//   } catch (error: unknown) {
//     console.error('Error proxying PDF generation:', error)

//     // Provide more informative error message when possible
//     const errorMessage =
//       axios.isAxiosError(error) && error.response
//         ? `Failed to generate PDF: ${error.response.status} ${error.response.statusText}`
//         : 'Failed to generate PDF'

//     res.status(500).json({
//       success: false,
//       error: errorMessage
//     })
//   }
// })

/**
 * @swagger
 * /export/pdf:
 *   post:
 *     summary: Generate a PDF document
 *     description: |
 *       Accepts request body and headers to generate a customized PDF file.
 *       The PDF is returned as a binary stream with appropriate headers set.
 *     tags:
 *       - PDF
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *                 description: URL of the page to render as PDF
 *               options:
 *                 type: object
 *                 description: Optional PDF generation options
 *                 additionalProperties: true
 *     responses:
 *       '200':
 *         description: PDF generated successfully
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       '400':
 *         description: Invalid input (e.g. missing required fields)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       '500':
 *         description: Internal server error while generating the PDF
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 */
router.post('/pdf', async (req: Request, res: Response): Promise<void> => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId
  try {
    const { data, contentDisposition } =
      await res.locals.environment.pdfController.handlePDFRequest(
        req.body,
        req.headers,
        requestId,
        userId
      )

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      contentDisposition || 'attachment; filename=document.pdf'
    )
    res.setHeader('Content-Transfer-Encoding', 'binary')

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'created PDF report',
      requestId,
      userId,
      metadata: {
        duration
      }
    })

    res.end(ensureBuffer(data))
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to generate PDF'

    logger.error({
      message: 'Failed to generate PDF',
      requestId,
      userId,
      error: message
    })

    if (error instanceof ValidationError) {
      res.status(400).json({ error: message })
    } else {
      res.status(500).json({
        success: false,
        error: message
      })
    }
  }
})

export { router as pdfRouter }
