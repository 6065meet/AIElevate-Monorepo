import { ForbiddenError } from '@/library-common-resources/errors/exceptions'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

// Mock puppeteer
const mockOn = jest.fn()
const mockPdf = jest.fn().mockResolvedValue(Buffer.from('Mock PDF content'))
const mockSetCookie = jest.fn().mockResolvedValue(null)
const mockGoto = jest.fn().mockResolvedValue(null)
const mockUrl = jest.fn().mockReturnValue('https://ailevate.com/page')
const mockClose = jest.fn().mockResolvedValue(null)
const mockCookies = jest.fn().mockResolvedValue([])

jest.mock('puppeteer', () => ({
  launch: jest.fn().mockImplementation(() => ({
    newPage: jest.fn().mockImplementation(() => ({
      on: mockOn,
      goto: mockGoto,
      pdf: mockPdf,
      setCookie: mockSetCookie,
      url: mockUrl
    })),
    cookies: mockCookies,
    close: mockClose
  }))
}))

// Mock cookie library
jest.mock('cookie', () => ({
  parse: jest.fn().mockImplementation(cookieString => {
    if (cookieString === 'session=123') {
      return { session: '123' }
    }
    if (cookieString === 'session=123; token=abc456') {
      return { session: '123', token: 'abc456' }
    }
    return {}
  })
}))

describe('PDFGenerator Service', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    jest.clearAllMocks()
    mockOn.mockClear()
    mockPdf.mockClear()
    mockSetCookie.mockClear()
    mockGoto.mockClear()
    mockUrl.mockClear()
    mockClose.mockClear()
    mockCookies.mockClear()
  })

  describe('generatePDF', () => {
    it('success: generates PDF for allowed domain', async () => {
      const pdfBuffer = await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'https://ailevate.com/dashboard'
      )

      expect(pdfBuffer).toBeInstanceOf(Uint8Array)
      expect(pdfBuffer.length).toBeGreaterThan(0)
    })

    it('error: throws ForbiddenError for disallowed domain', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'https://malicious.com/page'
        )
      ).rejects.toThrow(ForbiddenError)
    })

    it('error: throws ForbiddenError for insecure protocol on non-localhost domain', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'http://ailevate.com/page'
        )
      ).rejects.toThrow(ForbiddenError)
    })

    it('success: allows HTTP for localhost', async () => {
      const pdfBuffer = await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'http://localhost:4000/page'
      )

      expect(pdfBuffer).toBeInstanceOf(Uint8Array)
    })

    it('success: allows HTTP for 127.0.0.1', async () => {
      const pdfBuffer = await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'http://127.0.0.1:4000/page'
      )

      expect(pdfBuffer).toBeInstanceOf(Uint8Array)
    })

    it('error: throws ForbiddenError for encoded path traversal', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'https://ailevate.com/..%2Fsensitive%2Fdata'
        )
      ).rejects.toThrow(ForbiddenError)
    })

    it('error: throws ForbiddenError for disallowed port', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'https://ailevate.com:9999/page'
        )
      ).rejects.toThrow(ForbiddenError)
    })

    it('error: throws ForbiddenError for invalid protocol', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'ftp://ailevate.com/file'
        )
      ).rejects.toThrow(ForbiddenError)
    })
  })
})
