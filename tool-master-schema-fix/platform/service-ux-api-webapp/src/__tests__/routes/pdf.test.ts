import { Readable } from 'node:stream'
import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('pdf routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('POST /export/pdf:bulkDownload', () => {
    it('success: proxies bulk PDF zip from report generator', async () => {
      const requestBody = createFixture(
        ReportDomain.validators.PdfBulkDownloadRequestSchema
      )

      testEnvironment.spies.pdfController
        .spyFor('handleBulkPDFStreamRequest')
        .mockResolvedValue({
          content: Readable.from(['PKzip-content']),
          contentType: 'application/zip',
          contentDisposition: 'attachment; filename="reports.zip"'
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/export/pdf:bulkDownload')
        .send(requestBody)

      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('application/zip')
      expect(res.headers['content-disposition']).toContain('reports.zip')
      expect(res.headers['content-transfer-encoding']).toBe('binary')

      expect(
        testEnvironment.spies.pdfController.spyFor('handleBulkPDFStreamRequest')
      ).toHaveBeenCalledWith(
        {
          ...requestBody,
          includeManifest: requestBody.includeManifest ?? true
        },
        expect.any(Object),
        undefined,
        expect.any(String)
      )
    })

    it('error: validates body when urls are missing', async () => {
      const validRequestBody = createFixture(
        ReportDomain.validators.PdfBulkDownloadRequestSchema
      )
      const { urls: _urls, ...invalidRequestBody } = validRequestBody

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/export/pdf:bulkDownload')
        .send(invalidRequestBody)

      expect(res.status).toBe(400)
      expect(res.body).toMatchObject({
        error: 'Request body validation failed'
      })
      expect(
        testEnvironment.spies.pdfController.spyFor('handleBulkPDFStreamRequest')
      ).not.toHaveBeenCalled()
    })
  })
})
