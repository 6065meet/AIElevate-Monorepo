import { vi } from 'vitest'

// Shared handles you can override in a test (for example: mockPdf.mockRejectedValueOnce(...)).
export const puppeteerMocks = {
  mockOn: vi.fn(),
  mockPdf: vi.fn(),
  mockSetCookie: vi.fn(),
  mockGoto: vi.fn(),
  mockUrl: vi.fn(),
  mockClose: vi.fn(),
  mockPageClose: vi.fn(),
  mockCookies: vi.fn(),
  mockNewPage: vi.fn(),
  mockLaunch: vi.fn(),
  mockWaitForSelector: vi.fn(),
  mockEval: vi.fn()
}

// Use in test files: vi.mock('puppeteer', () => createPuppeteerModuleMock())
export function createPuppeteerModuleMock() {
  return {
    __esModule: true,
    launch: puppeteerMocks.mockLaunch,
    default: {
      launch: puppeteerMocks.mockLaunch
    }
  }
}

// Call in beforeEach to clear call history and restore default happy-path behavior.
export function resetPuppeteerMocks() {
  puppeteerMocks.mockOn.mockClear()
  puppeteerMocks.mockPdf.mockClear()
  puppeteerMocks.mockSetCookie.mockClear()
  puppeteerMocks.mockGoto.mockClear()
  puppeteerMocks.mockUrl.mockClear()
  puppeteerMocks.mockClose.mockClear()
  puppeteerMocks.mockPageClose.mockClear()
  puppeteerMocks.mockCookies.mockClear()
  puppeteerMocks.mockNewPage.mockClear()
  puppeteerMocks.mockLaunch.mockClear()
  puppeteerMocks.mockWaitForSelector.mockClear()
  puppeteerMocks.mockEval.mockClear()

  puppeteerMocks.mockPdf.mockResolvedValue(Buffer.from('Mock PDF content'))
  puppeteerMocks.mockSetCookie.mockResolvedValue(null)
  puppeteerMocks.mockGoto.mockResolvedValue(null)
  puppeteerMocks.mockUrl.mockReturnValue('https://ailevate.com/page')
  puppeteerMocks.mockClose.mockResolvedValue(null)
  puppeteerMocks.mockPageClose.mockResolvedValue(null)
  puppeteerMocks.mockCookies.mockResolvedValue([])
  puppeteerMocks.mockWaitForSelector.mockResolvedValue({})
  puppeteerMocks.mockEval.mockResolvedValue('')
  puppeteerMocks.mockNewPage.mockImplementation(() => ({
    on: puppeteerMocks.mockOn,
    goto: puppeteerMocks.mockGoto,
    pdf: puppeteerMocks.mockPdf,
    setCookie: puppeteerMocks.mockSetCookie,
    url: puppeteerMocks.mockUrl,
    close: puppeteerMocks.mockPageClose,
    waitForSelector: puppeteerMocks.mockWaitForSelector,
    $eval: puppeteerMocks.mockEval
  }))
  puppeteerMocks.mockLaunch.mockImplementation(() => ({
    newPage: puppeteerMocks.mockNewPage,
    cookies: puppeteerMocks.mockCookies,
    close: puppeteerMocks.mockClose
  }))
}
