import request from 'supertest'
import { ForbiddenError } from '@/library-common-resources/errors/exceptions'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('POST /generate-pdf', () => {
  const testEnvironment = createTestEnvironment()

  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('success: generates PDF and returns binary data', async () => {
    const mockPdfBuffer = Buffer.from('Mock PDF content')
    const testUrl = 'https://ailevate.com/dashboard'

    testEnvironment.spies.pdfGeneratorService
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
      testEnvironment.spies.pdfGeneratorService.spyFor('generatePDF')
    ).toHaveBeenCalledWith({ cookie: 'session=abc123' }, testUrl)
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
    testEnvironment.spies.pdfGeneratorService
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
    testEnvironment.spies.pdfGeneratorService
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
