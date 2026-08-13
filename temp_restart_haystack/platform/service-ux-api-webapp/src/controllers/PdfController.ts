import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { extractAndValidateUrl } from '../lib/routes-helper-functions'
import type { PDFRequestBody } from '../types/pdf'

export class PdfController extends BaseEnvironment {
  async getOrgRegistrationPDF(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Buffer; mimeType: string }> {
    // PDF generation logic here
    return {
      filename: `org-${orgId}.pdf`,
      content: Buffer.from('PDF content'),
      mimeType: 'application/pdf'
    }
  }

  async handlePDFRequest(
    body: PDFRequestBody,
    headers: Record<string, any>,
    requestId?: string,
    userId?: string
  ): Promise<{ data: Buffer; contentDisposition?: string }> {
    const url = extractAndValidateUrl(body)

    this.logger.info({
      message: 'Sending PDF generation request',
      requestId: requestId,
      userId: userId,
      metadata: {
        url
      }
    })

    const response = await this.environment.fetchClient.post(
      `${this.appConfig.pdfGeneratorURL}/generate-pdf`,
      { url },
      {
        headers,
        responseType: 'arraybuffer'
      }
    )

    return {
      data: response.data,
      contentDisposition: response.headers['content-disposition']
    }
  }
}
