import { Readable } from 'node:stream'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import {
  type FetchClientResponse,
  isFetchClientError
} from '@/library-common-resources/http'
import type { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { extractAndValidateUrl } from '../lib/routes-helper-functions'
import type { PDFRequestBody } from '../types/pdf'

/**
 * Handles PDF request proxying and streaming behavior for report generation endpoints.
 */
export class PdfController extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Builds a placeholder organization registration PDF payload.
   */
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

  /**
   * Requests a single generated PDF from report-generator and returns binary content.
   */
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
        headers: this._getForwardHeaders(headers),
        responseType: 'arraybuffer'
      }
    )

    return {
      data: response.data,
      contentDisposition: response.headers['content-disposition']
    }
  }

  /**
   * Requests a bulk PDF archive as a stream and returns response stream metadata.
   */
  async handleBulkPDFStreamRequest(
    body: ReportDomain.PdfBulkDownloadRequest,
    headers: Record<string, any>,
    requestId?: string,
    userId?: string
  ): Promise<{
    content: Readable
    contentDisposition?: string
    contentType?: string
  }> {
    this.logger.info({
      message: 'Sending bulk PDF generation request',
      requestId,
      userId,
      metadata: {
        reportsRequested: body.urls.length,
        includeManifest: body.includeManifest,
        archiveName: body.archiveName
      }
    })

    const forwardedHeaders = this._getForwardHeaders(headers)
    forwardedHeaders['content-type'] = 'application/json'

    let response: FetchClientResponse<ReadableStream | null>
    try {
      response = await this.environment.fetchClient.post<ReadableStream | null>(
        `${this.appConfig.pdfGeneratorURL}/generate-pdf/bulk:download`,
        body,
        {
          headers: forwardedHeaders,
          responseType: 'stream'
        }
      )
    } catch (error) {
      if (isFetchClientError(error)) {
        const upstreamStatus = error.response?.status || error.status

        this.logger.error({
          message: 'Bulk PDF request to report-generator failed',
          requestId,
          userId,
          metadata: {
            upstreamUrl: `${this.appConfig.pdfGeneratorURL}/generate-pdf/bulk:download`,
            upstreamStatus,
            errorMessage: error.message
          }
        })

        throw new InternalServerError(
          error.message || 'Failed to request bulk PDF archive'
        )
      }

      throw error
    }

    if (!response.data) {
      throw new InternalServerError('Bulk PDF stream response body is empty')
    }

    return {
      content: Readable.fromWeb(response.data as any),
      contentDisposition: response.headers['content-disposition'],
      contentType: response.headers['content-type']
    }
  }

  /**
   * Private Implementation
   */

  /**
   * Filters and normalizes request headers before forwarding upstream.
   */
  private _getForwardHeaders(
    headers: Record<string, any>
  ): Record<string, string> {
    const blockedHeaders = new Set([
      'host',
      'connection',
      'content-length',
      'transfer-encoding',
      'accept-encoding'
    ])

    const forwardedHeaders: Record<string, string> = {}

    for (const [key, value] of Object.entries(headers)) {
      const normalizedKey = key.toLowerCase()

      if (blockedHeaders.has(normalizedKey)) {
        continue
      }

      if (typeof value === 'string') {
        forwardedHeaders[normalizedKey] = value
        continue
      }

      if (Array.isArray(value)) {
        forwardedHeaders[normalizedKey] = value.join(', ')
      }
    }

    return forwardedHeaders
  }
}
