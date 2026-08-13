import request from 'supertest'
import {
  InternalServerError,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('GET /email-digest-reports/:reportId/image', () => {
  const testEnvironment = createTestEnvironment()

  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('POST /email-digest-reports/execute/:schedulerId', () => {
    it('success: executes scheduler in preview mode and returns execution result', async () => {
      testEnvironment.spies.emailDigestExecutionService
        .spyFor('executeBySchedulerId')
        .mockResolvedValue({
          reportId: 'report-preview-1',
          accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a',
          deliveryStatus: 'success',
          successfulRecipients: [],
          failedRecipients: []
        })

      const app = buildApp()
      const res = await request(app)
        .post('/email-digest-reports/execute/scheduler-1')
        .send({ previewReport: true })

      expect(res.status).toBe(200)
      expect(res.body).toEqual({
        reportId: 'report-preview-1',
        accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a',
        deliveryStatus: 'success',
        successfulRecipients: [],
        failedRecipients: []
      })
      expect(
        testEnvironment.spies.emailDigestExecutionService.spyFor(
          'executeBySchedulerId'
        )
      ).toHaveBeenCalledWith('scheduler-1', { previewReport: true })
    })

    it('success: executes scheduler regardless of x-api-webapp-key header', async () => {
      testEnvironment.spies.emailDigestExecutionService
        .spyFor('executeBySchedulerId')
        .mockResolvedValue({
          reportId: 'report-preview-2',
          accessToken: 'e0ee7605691adf7021e47e326e2a531ff16349078551570a',
          deliveryStatus: 'success',
          successfulRecipients: [],
          failedRecipients: []
        })

      const app = buildApp()
      const res = await request(app)
        .post('/email-digest-reports/execute/scheduler-2')
        .set('x-api-webapp-key', 'any-value')
        .send({ previewReport: true })

      expect(res.status).toBe(200)
      expect(
        testEnvironment.spies.emailDigestExecutionService.spyFor(
          'executeBySchedulerId'
        )
      ).toHaveBeenCalledWith('scheduler-2', { previewReport: true })
    })
  })

  it('success: returns PNG image buffer with correct headers', async () => {
    const imageBuffer = Buffer.from('fake-png-binary-data')

    testEnvironment.spies.emailDigestImageService
      .spyFor('readReportImage')
      .mockResolvedValue(imageBuffer)

    const app = buildApp()
    const res = await request(app).get(
      '/email-digest-reports/report-abc-123/image'
    )

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('image/png')
    expect(res.body).toEqual(imageBuffer)
    expect(
      testEnvironment.spies.emailDigestImageService.spyFor('readReportImage')
    ).toHaveBeenCalledWith('report-abc-123')
    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Report image retrieved',
        metadata: expect.objectContaining({ reportId: 'report-abc-123' })
      })
    )
  })

  it('error: returns 400 for invalid reportId format', async () => {
    const app = buildApp()
    const res = await request(app).get('/email-digest-reports/report.abc/image')

    expect(res.status).toBe(400)
    expect(
      testEnvironment.spies.emailDigestImageService.spyFor('readReportImage')
    ).not.toHaveBeenCalled()
  })

  it('error: returns 404 when image file does not exist', async () => {
    testEnvironment.spies.emailDigestImageService
      .spyFor('readReportImage')
      .mockRejectedValue(new NotFoundError('Report image not found'))

    const app = buildApp()
    const res = await request(app).get(
      '/email-digest-reports/report-abc-123/image'
    )

    expect(res.status).toBe(404)
    expect(res.body).toMatchObject({ error: expect.any(String) })
  })

  it('error: returns 500 when service throws an unexpected error', async () => {
    testEnvironment.spies.emailDigestImageService
      .spyFor('readReportImage')
      .mockRejectedValue(new InternalServerError('Unexpected disk failure'))

    const app = buildApp()
    const res = await request(app).get(
      '/email-digest-reports/report-abc-123/image'
    )

    expect(res.status).toBe(500)
    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
  })
})

describe('GET /email-digest-reports/:reportId/pdf', () => {
  const testEnvironment = createTestEnvironment()
  const buildApp = () => createTestApp(testEnvironment).expressApp

  const REPORT_ID = 'report-pdf-123'
  const ACCESS_TOKEN = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'
  const PDF_BUFFER = Buffer.from('fake-pdf-binary')

  const mockDocWithToken = {
    properties: { access_token: ACCESS_TOKEN }
  }

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('success: returns PDF buffer with correct headers and calls generatePDF with the full URL including access_token and print=true', async () => {
    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockResolvedValue(mockDocWithToken)
    testEnvironment.spies.pdfGeneratorService
      .spyFor('generatePDF')
      .mockResolvedValue(PDF_BUFFER)

    const app = buildApp()
    const res = await request(app).get(`/email-digest-reports/${REPORT_ID}/pdf`)

    const expectedUrl = `http://localhost:5173/public/email-digest-report/${REPORT_ID}?access_token=${ACCESS_TOKEN}&print=true`

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('application/pdf')
    expect(res.body).toEqual(PDF_BUFFER)
    expect(
      testEnvironment.spies.dataService.spyFor('getDocument')
    ).toHaveBeenCalledWith('email_digest_reports', REPORT_ID)
    expect(
      testEnvironment.spies.pdfGeneratorService.spyFor('generatePDF')
    ).toHaveBeenCalledWith({}, expectedUrl)
    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Report PDF generated',
        metadata: expect.objectContaining({ reportId: REPORT_ID })
      })
    )
  })

  it('error: returns 400 for invalid reportId format without calling downstream services', async () => {
    const app = buildApp()
    const res = await request(app).get('/email-digest-reports/report.pdf/pdf')

    expect(res.status).toBe(400)
    expect(
      testEnvironment.spies.dataService.spyFor('getDocument')
    ).not.toHaveBeenCalled()
    expect(
      testEnvironment.spies.pdfGeneratorService.spyFor('generatePDF')
    ).not.toHaveBeenCalled()
  })

  it('error: returns 500 when dataService.getDocument throws', async () => {
    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockRejectedValue(new InternalServerError('ES unavailable'))

    const app = buildApp()
    const res = await request(app).get(`/email-digest-reports/${REPORT_ID}/pdf`)

    expect(res.status).toBe(500)
    expect(
      testEnvironment.spies.pdfGeneratorService.spyFor('generatePDF')
    ).not.toHaveBeenCalled()
    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
  })

  it('error: returns 500 when pdfGeneratorService.generatePDF throws', async () => {
    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockResolvedValue(mockDocWithToken)
    testEnvironment.spies.pdfGeneratorService
      .spyFor('generatePDF')
      .mockRejectedValue(new InternalServerError('Headless browser crashed'))

    const app = buildApp()
    const res = await request(app).get(`/email-digest-reports/${REPORT_ID}/pdf`)

    expect(res.status).toBe(500)
    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
  })
})
