import type { Readable } from 'node:stream'
import type { Browser } from 'puppeteer'
import {
  AuthenticationError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import {
  createZipArchiveStream,
  type ZipArchiveEntry
} from '@/library-common-resources/utils/archives'
import type { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

const BULK_PDF_MAX_CONCURRENCY = 5

type BulkPdfStats = {
  reportsRequested: number
  reportsProcessed: number
  reportsSucceeded: number
  reportsFailed: number
}

type BulkPdfUrlValidationResult = { ok: true } | { ok: false; message: string }
type BulkPdfUrlValidationError = { url: string; message: string }

/*
 * Coordinates single and bulk PDF generation workflows for report requests.
 */
export class PdfController extends BaseEnvironment {
  /*
   * Public API Methods
   */

  /*
   * Generates a single PDF from a validated report URL.
   */
  async generatePDF(params: {
    url: string
    cookieHeader?: string
    requestId?: string
  }): Promise<Uint8Array> {
    this.logger.info({
      message: 'PDF generation request received',
      requestId: params.requestId,
      metadata: { url: params.url, hasCookie: !!params.cookieHeader }
    })

    if (!params.cookieHeader) {
      this.logger.error({
        message: 'HTTP 401 Must be authenticated',
        requestId: params.requestId,
        metadata: { url: params.url }
      })
      throw new AuthenticationError('Must be authenticated')
    }

    const cookie: Record<string, string> = { cookie: params.cookieHeader }

    this.logger.info({
      message: 'Starting PDF generation',
      requestId: params.requestId,
      metadata: { url: params.url }
    })

    const pdfBuffer = await this.environment.pdfGeneratorService.generatePDF(
      cookie,
      params.url
    )

    this.logger.info({
      message: 'PDF generated successfully',
      requestId: params.requestId,
      metadata: { bufferSize: pdfBuffer.length }
    })

    return pdfBuffer
  }

  /*
   * Generates a streamed ZIP archive for multiple report URLs.
   */
  async generateBulkPDFArchive(
    body: ReportDomain.PdfBulkDownloadRequest,
    cookieHeader?: string,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    if (!cookieHeader) {
      this.logger.error({
        message: 'HTTP 401 Must be authenticated',
        requestId,
        metadata: {}
      })
      throw new AuthenticationError('Must be authenticated')
    }

    const cookie: Record<string, string> = { cookie: cookieHeader }
    const urls = body.urls

    const stats: BulkPdfStats = {
      reportsRequested: urls.length,
      reportsProcessed: 0,
      reportsSucceeded: 0,
      reportsFailed: 0
    }

    const errors: Array<{ url: string; message: string }> = []
    const urlValidationErrors = this._getBulkPdfUrlValidationErrors(urls)

    if (urlValidationErrors.length === urls.length) {
      throw new ValidationError(
        this._buildAllInvalidBulkPdfUrlsErrorMessage(urlValidationErrors)
      )
    }

    // Launch before creating the stream so infrastructure failures are returned
    // through the HTTP error path instead of as a manifest-only archive.
    const browser = await this.environment.pdfGeneratorService.launchBrowser()

    const streamEntries = this._createBulkPdfZipEntries({
      urls,
      includeManifest: body.includeManifest,
      reason: body.reason,
      errors,
      stats,
      cookie,
      browser
    })

    const archiveBaseName = this._buildArchiveBaseName(body.archiveName)
    const archiveContent = createZipArchiveStream(streamEntries)

    archiveContent.once('end', () => {
      this.logger.info({
        message: 'Generated bulk PDF archive',
        requestId,
        userId,
        metadata: {
          reportsRequested: stats.reportsRequested,
          reportsProcessed: stats.reportsProcessed,
          reportsArchived: stats.reportsSucceeded,
          concurrency: Math.min(BULK_PDF_MAX_CONCURRENCY, urls.length),
          failedCount: stats.reportsFailed,
          includeManifest: body.includeManifest || stats.reportsSucceeded === 0,
          reason: body.reason
        }
      })
    })

    archiveContent.once('error', error => {
      this.logger.error({
        message: 'Failed while streaming bulk PDF archive',
        requestId,
        userId,
        metadata: {
          reportsRequested: stats.reportsRequested,
          reportsProcessed: stats.reportsProcessed,
          reportsArchived: stats.reportsSucceeded,
          concurrency: Math.min(BULK_PDF_MAX_CONCURRENCY, urls.length),
          failedCount: stats.reportsFailed,
          includeManifest: body.includeManifest || stats.reportsSucceeded === 0,
          reason: body.reason,
          error: error instanceof Error ? error.message : 'Unknown stream error'
        }
      })
    })

    return {
      filename: `${archiveBaseName}.zip`,
      content: archiveContent,
      mimeType: 'application/zip'
    }
  }

  /*
   * Protected Utility Methods
   */

  /*
   * Private Implementation
   */

  /*
   * Builds a safe archive base name from input or timestamp fallback.
   */
  private _buildArchiveBaseName(input?: string): string {
    const fallback = `reports-pdf-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`

    if (!input) {
      return fallback
    }

    const sanitized = input.trim().replace(/[^A-Za-z0-9._-]/g, '_')
    return sanitized.length > 0 ? sanitized : fallback
  }

  /*
   * Produces deterministic PDF entry file names for ZIP output.
   */
  private _buildPdfEntryFilename(index: number): string {
    return `report-${String(index + 1).padStart(3, '0')}.pdf`
  }

  /*
   * Public email digest report URLs need both identifiers before rendering.
   */
  private _validateBulkPdfUrl(url: string): BulkPdfUrlValidationResult {
    let parsedUrl: URL

    try {
      parsedUrl = new URL(url)
    } catch {
      return { ok: false, message: 'Invalid URL format' }
    }

    const pathMatch = parsedUrl.pathname.match(
      /^\/(?:public\/)?email-digest-report(?:\/([^/]+))?\/?$/
    )

    if (!pathMatch) {
      return { ok: true }
    }

    const reportId = pathMatch[1]
    const accessToken = parsedUrl.searchParams.get('access_token')

    if (!reportId) {
      return {
        ok: false,
        message: 'Email digest report URL is missing report id'
      }
    }

    if (!accessToken) {
      return {
        ok: false,
        message: 'Email digest report URL is missing access_token'
      }
    }

    return { ok: true }
  }

  private _getBulkPdfUrlValidationErrors(
    urls: string[]
  ): BulkPdfUrlValidationError[] {
    return urls.flatMap(url => {
      const validation = this._validateBulkPdfUrl(url)

      if (validation.ok) {
        return []
      }

      return [{ url, message: validation.message }]
    })
  }

  private _buildAllInvalidBulkPdfUrlsErrorMessage(
    errors: BulkPdfUrlValidationError[]
  ): string {
    if (errors.length === 1) {
      return errors[0].message
    }

    const messages = Array.from(new Set(errors.map(error => error.message)))

    return `No valid reports to generate. ${messages.join('; ')}`
  }

  /*
   * Streams ZIP entries with bounded concurrency and optional manifest output.
   */
  private async *_createBulkPdfZipEntries(params: {
    urls: string[]
    includeManifest: boolean
    reason?: string
    errors: Array<{ url: string; message: string }>
    stats: BulkPdfStats
    cookie: Record<string, string>
    browser: Browser
  }): AsyncIterable<ZipArchiveEntry> {
    const concurrency = Math.min(BULK_PDF_MAX_CONCURRENCY, params.urls.length)

    type SettledResult = {
      index: number
      ok: boolean
      url: string
      content?: Uint8Array
      message?: string
    }

    const inFlightTasks = new Set<Promise<SettledResult>>()
    let nextIndex = 0

    const enqueueNext = () => {
      if (nextIndex >= params.urls.length) {
        return
      }

      const index = nextIndex
      const url = params.urls[index]
      nextIndex += 1

      const validation = this._validateBulkPdfUrl(url)

      if (!validation.ok) {
        const task = Promise.resolve({
          index,
          ok: false,
          url,
          message: validation.message
        })
        inFlightTasks.add(task)
        return
      }

      const task = (async () => {
        const content = await this.environment.pdfGeneratorService.generatePDF(
          params.cookie,
          url,
          { browser: params.browser }
        )

        return {
          index,
          ok: true,
          url,
          content
        }
      })().catch(error => ({
        index,
        ok: false,
        url,
        message:
          error instanceof Error ? error.message : 'Failed to generate PDF'
      }))

      inFlightTasks.add(task)
    }

    for (let worker = 0; worker < concurrency; worker += 1) {
      enqueueNext()
    }

    let hasSuccess = false

    try {
      while (inFlightTasks.size > 0) {
        const settled = await Promise.race(
          Array.from(inFlightTasks).map(async task => ({
            task,
            result: await task
          }))
        )

        inFlightTasks.delete(settled.task)
        enqueueNext()

        params.stats.reportsProcessed += 1

        if (settled.result.ok && settled.result.content) {
          hasSuccess = true
          params.stats.reportsSucceeded += 1

          yield {
            filename: this._buildPdfEntryFilename(settled.result.index),
            content: settled.result.content
          }

          continue
        }

        params.stats.reportsFailed += 1
        params.errors.push({
          url: settled.result.url,
          message: settled.result.message || 'Failed to generate PDF'
        })
      }
    } finally {
      await params.browser.close()
    }

    if (!hasSuccess) {
      throw new Error('Failed to generate any requested PDF')
    }

    if (params.includeManifest) {
      const manifest = {
        operation: 'pdf:bulkDownload',
        reportsRequested: params.stats.reportsRequested,
        reportsProcessed: params.stats.reportsProcessed,
        reportsSucceeded: params.stats.reportsSucceeded,
        reportsFailed: params.stats.reportsFailed,
        ...(params.reason ? { reason: params.reason } : {}),
        generatedAt: new Date().toISOString(),
        errors: params.errors
      }

      yield {
        filename: 'manifest.json',
        content: JSON.stringify(manifest, null, 2)
      }
    }
  }
}
