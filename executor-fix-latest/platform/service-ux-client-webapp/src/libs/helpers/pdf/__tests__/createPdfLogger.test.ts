import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { createPdfLogger } from '../createPdfLogger'

describe('createPdfLogger', () => {
  beforeAll(() => {
    // Ensure we use real timers first to avoid conflicts with previous tests
    vi.useRealTimers()
    // Now set up fake timers
    vi.useFakeTimers()
  })

  afterAll(() => {
    vi.useRealTimers()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllTimers()
  })

  it('should not log anything if not started', () => {
    const logger = { info: vi.fn() }
    createPdfLogger(logger)
    expect(logger.info).not.toHaveBeenCalled()
  })

  it('should log __PAGE_LOADING__ every 500ms after start', () => {
    const logger = { info: vi.fn() }
    const pdfLogger = createPdfLogger(logger)

    pdfLogger.start()

    vi.advanceTimersByTime(499)
    expect(logger.info).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('__PAGE_LOADING__')

    vi.advanceTimersByTime(500)
    expect(logger.info).toHaveBeenCalledTimes(2)
  })

  it('should stop logging __PAGE_LOADING__ after terminate', () => {
    const logger = { info: vi.fn() }
    const pdfLogger = createPdfLogger(logger)

    pdfLogger.start()
    vi.advanceTimersByTime(500)
    expect(logger.info).toHaveBeenCalledTimes(1)

    pdfLogger.terminate()
    vi.advanceTimersByTime(1000)
    expect(logger.info).toHaveBeenCalledTimes(1)
  })

  it('should log __PAGE_READY__ 2000ms after ready() is called', () => {
    const logger = { info: vi.fn() }
    const pdfLogger = createPdfLogger(logger)

    pdfLogger.start().ready()

    // It should stop logging __PAGE_LOADING__ immediately
    vi.advanceTimersByTime(500)
    expect(logger.info).not.toHaveBeenCalledWith('__PAGE_LOADING__')

    vi.advanceTimersByTime(1499)
    expect(logger.info).not.toHaveBeenCalledWith('__PAGE_READY__')

    vi.advanceTimersByTime(1)
    expect(logger.info).toHaveBeenCalledWith('__PAGE_READY__')
    expect(logger.info).toHaveBeenCalledTimes(1)
  })

  it('should return isReady correctly', () => {
    const logger = { info: vi.fn() }
    const pdfLogger = createPdfLogger(logger)

    expect(pdfLogger.isReady()).toBe(false)

    pdfLogger.start().ready()
    expect(pdfLogger.isReady()).toBe(false)

    vi.advanceTimersByTime(2000)
    expect(pdfLogger.isReady()).toBe(true)
  })

  it('should not call ready if not started', () => {
    const logger = { info: vi.fn() }
    const pdfLogger = createPdfLogger(logger)

    pdfLogger.ready()
    vi.advanceTimersByTime(3000)

    expect(logger.info).not.toHaveBeenCalled()
  })
})
