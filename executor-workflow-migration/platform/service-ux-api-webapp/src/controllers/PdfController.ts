import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { extractAndValidateUrl } from '../lib/routes-helper-functions'
import type { PDFRequestBody } from '../types/pdf'

export class PdfController extends BaseEnvironment {
  async getOrgRegistrationPDF(
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<{ filename: string; content: Buffer; mimeType: string }> {
    try {
      const results = await this.environment.pdfManager.getOrgRegistrationPDF(
        orgId,
        requestId,
        userId
      )
      return results
    } catch (error) {
      this.logger.error({
        message: `Error retrieving PDF data for organization: ${orgId}`,
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async handlePDFRequest(
    body: PDFRequestBody,
    headers: Record<string, any>,
    requestId: string,
    userId: string | undefined
  ): Promise<{ data: Buffer; contentDisposition?: string }> {
    try {
      const url = extractAndValidateUrl(body)
      return await this.environment.pdfManager.generatePDFBuffer(
        url,
        headers,
        requestId,
        userId
      )
    } catch (error) {
      this.logger.error({
        message: 'Error validating params or generating PDF',
        requestId: requestId,
        userId: userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}
