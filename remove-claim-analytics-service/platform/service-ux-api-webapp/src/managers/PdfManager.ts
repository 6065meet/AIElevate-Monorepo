import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class PdfManager extends BaseEnvironment {
  async getOrgRegistrationPDF(
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<{ filename: string; content: Buffer; mimeType: string }> {
    try {
      // PDF generation logic here
      return {
        filename: `org-${orgId}.pdf`,
        content: Buffer.from('PDF content'),
        mimeType: 'application/pdf'
      }
    } catch (error) {
      this.logger.error({
        message: 'Error generating PDF',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async generatePDFBuffer(
    url: string,
    headers: Record<string, any>,
    requestId: string,
    userId: string | undefined
  ): Promise<{ data: Buffer; contentDisposition?: string }> {
    try {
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
    } catch (error) {
      this.logger.error({
        message: 'Error with PDF generation service',
        requestId: requestId,
        userId: userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }
}
