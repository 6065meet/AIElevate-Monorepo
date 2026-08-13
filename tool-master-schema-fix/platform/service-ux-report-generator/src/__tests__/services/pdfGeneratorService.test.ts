import {
  ForbiddenError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import {
  createPuppeteerModuleMock,
  puppeteerMocks,
  resetPuppeteerMocks
} from '@/src/__tests__/mocks/puppeteer'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

const { mockParseCookie } = vi.hoisted(() => ({ mockParseCookie: vi.fn() }))
const { mockIsPageReady } = vi.hoisted(() => ({ mockIsPageReady: vi.fn() }))

vi.mock('puppeteer', () => createPuppeteerModuleMock())

vi.mock('cookie', () => ({
  parse: mockParseCookie
}))

vi.mock('@/src/lib/helpers/isPageReady', () => ({
  isPageReady: mockIsPageReady
}))

describe('PDFGenerator Service', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
    resetPuppeteerMocks()
    mockParseCookie.mockClear()
    mockIsPageReady.mockReset()
    mockIsPageReady.mockResolvedValue(undefined)
    mockParseCookie.mockImplementation(cookieString => {
      if (cookieString === 'session=123') {
        return { session: '123' }
      }
      if (cookieString === 'session=123; token=abc456') {
        return { session: '123', token: 'abc456' }
      }
      return {}
    })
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

    it('success: normalizes email digest report URLs into print mode when missing', async () => {
      await testEnvironment.pdfGeneratorService.generatePDF(
        {},
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123'
      )

      expect(puppeteerMocks.mockGoto).toHaveBeenCalledWith(
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123&print=true',
        expect.any(Object)
      )
    })

    it('success: skips cookie session setup for access-token email digest report URLs', async () => {
      await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123'
      )

      expect(puppeteerMocks.mockSetCookie).not.toHaveBeenCalled()
      expect(puppeteerMocks.mockCookies).not.toHaveBeenCalled()
      expect(puppeteerMocks.mockGoto).toHaveBeenCalledTimes(1)
      expect(puppeteerMocks.mockGoto).toHaveBeenCalledWith(
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123&print=true',
        expect.any(Object)
      )
      expect(puppeteerMocks.mockWaitForSelector).toHaveBeenCalled()
    })

    it('success: still generates the PDF when email digest readiness markers are absent', async () => {
      puppeteerMocks.mockWaitForSelector.mockRejectedValue(
        new Error('marker not found')
      )

      const pdfBuffer = await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123'
      )

      expect(pdfBuffer).toBeInstanceOf(Uint8Array)
      expect(puppeteerMocks.mockPdf).toHaveBeenCalled()
    })

    it('waits for the report ready marker when generic fallback readiness completes first', async () => {
      let resolveReadyMarker: (() => void) | undefined
      const readyMarker = new Promise<void>(resolve => {
        resolveReadyMarker = resolve
      })
      const errorMarker = new Promise<void>(() => {})

      puppeteerMocks.mockWaitForSelector.mockImplementation(selector =>
        selector.includes('email-digest-report-ready')
          ? readyMarker
          : errorMarker
      )

      const pdfPromise = testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123'
      )

      await Promise.resolve()
      await Promise.resolve()
      expect(puppeteerMocks.mockPdf).not.toHaveBeenCalled()

      resolveReadyMarker?.()

      await expect(pdfPromise).resolves.toBeInstanceOf(Uint8Array)
    })

    it('throws when the report error marker appears after generic fallback readiness', async () => {
      let resolveErrorMarker: (() => void) | undefined
      const readyMarker = new Promise<void>(() => {})
      const errorMarker = new Promise<void>(resolve => {
        resolveErrorMarker = resolve
      })

      puppeteerMocks.mockWaitForSelector.mockImplementation(selector =>
        selector.includes('email-digest-report-ready')
          ? readyMarker
          : errorMarker
      )
      puppeteerMocks.mockEval.mockResolvedValue('Report data is unavailable')

      const pdfPromise = testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        'https://ailevate.com/public/email-digest-report/report-123?access_token=token-123'
      )

      await Promise.resolve()
      resolveErrorMarker?.()

      await expect(pdfPromise).rejects.toThrow(
        'Email digest report rendered an error state before PDF generation: Report data is unavailable'
      )
      expect(puppeteerMocks.mockPdf).not.toHaveBeenCalled()
    })

    it('success: keeps the organization filter when an organization id looks like a SQL comment', async () => {
      // Elasticsearch ids are base64url, so `--` inside one is legitimate. Dropping
      // the parameter renders every organization instead of the selected ones.
      const url =
        'https://ailevate.com/dashboard?organizationIds=ZkRjzpgB--8jQQ4I4Jz3,krh75ZgBfcs7EKh5Bnhv&print=true'

      await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        url
      )

      expect(puppeteerMocks.mockGoto).toHaveBeenLastCalledWith(
        url,
        expect.any(Object)
      )
    })

    it('success: keeps the dashboard state and access token parameters intact', async () => {
      const url =
        'https://ailevate.com/dashboard?dashboardStore=eyJkYXRlUmFuZ2UiOnsic3RhcnQiOiIyMDI2LTA2LTAxIn19&access_token=a.b--c&print=true'

      await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        url
      )

      expect(puppeteerMocks.mockGoto).toHaveBeenLastCalledWith(
        url,
        expect.any(Object)
      )
    })

    it('success: still strips unsafe parameters the platform does not own', async () => {
      await testEnvironment.pdfGeneratorService.generatePDF(
        { cookie: 'session=123' },
        "https://ailevate.com/dashboard?organizationIds=abc&note=1'%20OR%20'1'%3D'1"
      )

      expect(puppeteerMocks.mockGoto).toHaveBeenLastCalledWith(
        'https://ailevate.com/dashboard?organizationIds=abc',
        expect.any(Object)
      )
    })

    it('error: throws ValidationError when a known parameter exceeds the length ceiling', async () => {
      const oversizedSelection = Array.from({ length: 500 }, () =>
        'ZkRjzpgBH08jQQ4I4Jz3'.repeat(1)
      ).join(',')

      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          `https://ailevate.com/dashboard?organizationIds=${oversizedSelection}&print=true`
        )
      ).rejects.toThrow(ValidationError)
    })

    it('error: throws ValidationError for malformed URLs', async () => {
      await expect(
        testEnvironment.pdfGeneratorService.generatePDF(
          { cookie: 'session=123' },
          'not a valid url'
        )
      ).rejects.toThrow(ValidationError)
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
