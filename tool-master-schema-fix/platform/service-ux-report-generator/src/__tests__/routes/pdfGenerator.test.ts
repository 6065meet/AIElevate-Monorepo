import { Readable } from 'node:stream'
import request from 'supertest'
import {
  ForbiddenError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('POST /generate-pdf', () => {
  const testEnvironment = createTestEnvironment()

  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    vi.resetAllMocks()
    testEnvironment.mockClear()
  })

  it('success: generates PDF and returns binary data', async () => {
    const mockPdfBuffer = Buffer.from('Mock PDF content')
    const testUrl = 'https://ailevate.com/dashboard'

    testEnvironment.spies.pdfController
      .spyFor('generatePDF')
      .mockResolvedValue(mockPdfBuffer)

    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .set('cookie', 'session=abc123')
      .send({ url: testUrl })

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('application/pdf')
    expect(res.headers['content-disposition']).toContain(
      'attachment; filename=generated.pdf'
    )
    expect(res.body).toEqual(mockPdfBuffer)
    expect(
      testEnvironment.spies.pdfController.spyFor('generatePDF')
    ).toHaveBeenCalledWith({
      url: testUrl,
      cookieHeader: 'session=abc123',
      requestId: undefined
    })
  })

  it('error: returns 400 when URL is missing', async () => {
    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .set('cookie', 'session=abc123')
      .send({})

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({
      error: 'Request body validation failed'
    })
  })

  it('error: returns 401 when cookie is missing', async () => {
    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .send({ url: 'https://ailevate.com/dashboard' })

    expect(res.status).toBe(401)
    expect(res.body.error).toContain('Must be authenticated')
  })

  it('error: returns 403 when domain is not allowed', async () => {
    testEnvironment.spies.pdfController
      .spyFor('generatePDF')
      .mockRejectedValue(new ForbiddenError('Domain not allowed'))

    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .set('cookie', 'session=abc123')
      .send({ url: 'https://malicious.com/page' })

    expect(res.status).toBe(403)
    expect(res.body.error).toContain('Domain not allowed')
  })

  it('error: returns 500 when PDF generation fails', async () => {
    testEnvironment.spies.pdfController
      .spyFor('generatePDF')
      .mockRejectedValue(new Error('PDF generation failed'))

    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .set('cookie', 'session=abc123')
      .send({ url: 'https://ailevate.com/dashboard' })

    expect(res.status).toBe(500)
    expect(res.body).toMatchObject({
      error: expect.any(String)
    })
  })

  it('error: validates URL format', async () => {
    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf')
      .set('cookie', 'session=abc123')
      .send({ url: 'not-a-valid-url' })

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({
      error: expect.any(String)
    })
  })
})

describe('POST /generate-pdf/bulk:download', () => {
  const testEnvironment = createTestEnvironment()

  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    vi.resetAllMocks()
    testEnvironment.mockClear()
  })

  it('success: returns zip archive for multiple PDF URLs', async () => {
    testEnvironment.spies.pdfController
      .spyFor('generateBulkPDFArchive')
      .mockResolvedValue({
        filename: 'my-reports.zip',
        mimeType: 'application/zip',
        content: Readable.from([Buffer.from('PKzip-content')])
      })

    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf/bulk:download')
      .set('cookie', 'session=abc123')
      .send({
        urls: [
          'https://ailevate.com/reports/1',
          'https://ailevate.com/reports/2'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      })

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('application/zip')
    expect(res.headers['content-disposition']).toContain(
      'attachment; filename="my-reports.zip"'
    )
    expect(res.headers['content-transfer-encoding']).toBe('binary')
    expect(
      testEnvironment.spies.pdfController.spyFor('generateBulkPDFArchive')
    ).toHaveBeenCalledWith(
      {
        urls: [
          'https://ailevate.com/reports/1',
          'https://ailevate.com/reports/2'
        ],
        archiveName: 'my-reports',
        includeManifest: true
      },
      'session=abc123',
      undefined,
      undefined
    )
  })

  it('error: returns 401 when cookie is missing', async () => {
    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf/bulk:download')
      .send({ urls: ['https://ailevate.com/reports/1'] })

    expect(res.status).toBe(401)
    expect(res.body.error).toContain('Must be authenticated')
  })

  it('error: returns 400 when urls are missing', async () => {
    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf/bulk:download')
      .set('cookie', 'session=abc123')
      .send({})

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({
      error: 'Request body validation failed'
    })
  })

  it('error: returns 400 when every requested report URL is invalid', async () => {
    testEnvironment.spies.pdfController
      .spyFor('generateBulkPDFArchive')
      .mockRejectedValue(new ValidationError('No valid reports to generate'))

    const app = buildApp()
    const res = await request(app)
      .post('/generate-pdf/bulk:download')
      .set('cookie', 'session=abc123')
      .send({
        urls: [
          'https://app.staging-env.eng.ailevate.com/public/email-digest-report/report-1'
        ]
      })

    expect(res.status).toBe(400)
    expect(res.headers['content-type']).not.toContain('application/zip')
    expect(res.body).toMatchObject({
      type: 'ValidationError',
      error: 'No valid reports to generate'
    })
  })
})
