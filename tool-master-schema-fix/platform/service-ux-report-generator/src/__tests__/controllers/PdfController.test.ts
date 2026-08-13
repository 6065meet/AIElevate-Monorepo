import type { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import {
  createPuppeteerModuleMock,
  puppeteerMocks,
  resetPuppeteerMocks
} from '@/src/__tests__/mocks/puppeteer'
import { PdfController } from '@/src/controllers/PdfController'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

vi.mock('puppeteer', () => createPuppeteerModuleMock())

function readUInt16(buffer: Buffer, offset: number): number {
  return buffer.readUInt16LE(offset)
}

function readUInt32(buffer: Buffer, offset: number): number {
  return buffer.readUInt32LE(offset)
}

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = []

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks)
}

function extractStoredZipEntries(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let offset = 0

  while (offset + 30 <= zipBuffer.length) {
    const signature = readUInt32(zipBuffer, offset)

    if (signature !== 0x04034b50) {
      break
    }

    const method = readUInt16(zipBuffer, offset + 8)
    const size = readUInt32(zipBuffer, offset + 18)
    const filenameLength = readUInt16(zipBuffer, offset + 26)
    const extraLength = readUInt16(zipBuffer, offset + 28)

    if (method !== 0) {
      throw new Error('Test parser expects stored zip entries only')
    }

    const filenameStart = offset + 30
    const filenameEnd = filenameStart + filenameLength
    const filename = zipBuffer.toString('utf8', filenameStart, filenameEnd)

    const contentStart = filenameEnd + extraLength
    const contentEnd = contentStart + size
    entries.set(filename, zipBuffer.subarray(contentStart, contentEnd))

    offset = contentEnd
  }

  return entries
}

describe('PdfController', () => {
  describe('generateBulkPDFArchive', () => {
    let testEnvironment: ReturnType<typeof createTestEnvironment>

    beforeEach(() => {
      vi.resetAllMocks()
      resetPuppeteerMocks()
      testEnvironment = createTestEnvironment()
      testEnvironment.mockClear()
    })

    it('returns an error when the only email digest report URL is missing access_token', async () => {
      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/6c9f66b5-cad6-4150-afd1-9da3afe9ed4e'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      } satisfies ReportDomain.PdfBulkDownloadRequest

      await expect(
        testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )
      ).rejects.toThrow('Email digest report URL is missing access_token')
    })

    it('returns an error when the only email digest report URL is missing report id', async () => {
      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/?access_token=33feb123acd9aa3268417341b9c0f0c6e72f84be9c307ead'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      } satisfies ReportDomain.PdfBulkDownloadRequest

      await expect(
        testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )
      ).rejects.toThrow('Email digest report URL is missing report id')
    })

    it('returns an error when every requested email digest report URL is invalid', async () => {
      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/?access_token=33feb123acd9aa3268417341b9c0f0c6e72f84be9c307ead'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      } satisfies ReportDomain.PdfBulkDownloadRequest

      await expect(
        testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )
      ).rejects.toThrow('No valid reports to generate')
    })

    it('skips invalid email digest report URLs when at least one requested URL is valid', async () => {
      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-2?access_token=token-2'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      } satisfies ReportDomain.PdfBulkDownloadRequest

      const archive =
        await testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )

      const zipBuffer = await streamToBuffer(archive.content)
      const entries = extractStoredZipEntries(zipBuffer)
      const manifest = JSON.parse(
        entries.get('manifest.json')?.toString() ?? ''
      )

      expect(entries.has('report-001.pdf')).toBe(false)
      expect(entries.has('report-002.pdf')).toBe(true)
      expect(manifest).toMatchObject({
        reportsRequested: 2,
        reportsProcessed: 2,
        reportsSucceeded: 1,
        reportsFailed: 1,
        errors: [
          {
            url: 'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1',
            message: 'Email digest report URL is missing access_token'
          }
        ]
      })
    })

    it('reuses one browser across valid bulk PDF renders', async () => {
      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1?access_token=token-1',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-2?access_token=token-2',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-3?access_token=token-3',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-4?access_token=token-4',
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-5?access_token=token-5'
        ],
        archiveName: 'my-reports',
        includeManifest: false
      } satisfies ReportDomain.PdfBulkDownloadRequest

      const pdfController = new PdfController(testEnvironment)
      const archive = await pdfController.generateBulkPDFArchive(
        requestBody,
        'session=abc123'
      )

      const zipBuffer = await streamToBuffer(archive.content)
      const entries = extractStoredZipEntries(zipBuffer)

      expect(puppeteerMocks.mockLaunch).toHaveBeenCalledTimes(1)
      expect(puppeteerMocks.mockNewPage).toHaveBeenCalledTimes(5)
      expect(puppeteerMocks.mockPageClose).toHaveBeenCalledTimes(5)
      expect(puppeteerMocks.mockClose).toHaveBeenCalledTimes(1)
      expect(entries.has('report-001.pdf')).toBe(true)
      expect(entries.has('report-002.pdf')).toBe(true)
      expect(entries.has('report-003.pdf')).toBe(true)
      expect(entries.has('report-004.pdf')).toBe(true)
      expect(entries.has('report-005.pdf')).toBe(true)
      expect(entries.has('manifest.json')).toBe(false)
    })

    it('throws before creating an archive when the shared browser cannot launch', async () => {
      puppeteerMocks.mockLaunch.mockRejectedValueOnce(
        new Error('Browser launch failed')
      )

      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1?access_token=token-1'
        ],
        includeManifest: false
      } satisfies ReportDomain.PdfBulkDownloadRequest

      await expect(
        testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )
      ).rejects.toThrow('Browser launch failed')
    })

    it('fails the archive when no requested PDF can be generated', async () => {
      puppeteerMocks.mockPdf.mockRejectedValueOnce(new Error('PDF failed'))

      const requestBody = {
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1?access_token=token-1'
        ],
        includeManifest: true
      } satisfies ReportDomain.PdfBulkDownloadRequest

      const archive =
        await testEnvironment.pdfController.generateBulkPDFArchive(
          requestBody,
          'session=abc123'
        )

      await expect(streamToBuffer(archive.content)).rejects.toThrow(
        'Failed to generate any requested PDF'
      )
    })
  })
})
