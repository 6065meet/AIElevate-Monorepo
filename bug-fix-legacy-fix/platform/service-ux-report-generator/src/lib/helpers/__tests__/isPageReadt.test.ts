import { EventEmitter } from 'node:events'
import { isPageReady } from '@/src/lib/helpers/isPageReady'

// Mock Puppeteer Page
class MockPage extends EventEmitter {
  emitConsoleMessage(type: string, text: string) {
    this.emit('console', {
      type: () => type,
      text: () => text
    })
  }
}

describe('isPageReady', () => {
  let mockPage: MockPage

  beforeEach(() => {
    mockPage = new MockPage()
    jest.clearAllTimers()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('when no __PAGE_LOADING__ is captured', () => {
    it('should resolve after 5 seconds', async () => {
      const promise = isPageReady(mockPage as any)

      // Fast-forward 5 seconds
      jest.advanceTimersByTime(5000)

      await expect(promise).resolves.toBeUndefined()
    })

    it('should resolve after custom timeout when no __PAGE_LOADING__', async () => {
      const customTimeout = 10000
      const promise = isPageReady(mockPage as any, customTimeout)

      // Fast-forward 5 seconds (PAGE_LOADING_LOG_TIMEOUT_MS)
      jest.advanceTimersByTime(5000)

      await expect(promise).resolves.toBeUndefined()
    })

    it('should ignore __PAGE_READY__ if no __PAGE_LOADING__ was captured', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit __PAGE_READY__ before timeout
      mockPage.emitConsoleMessage('info', '__PAGE_READY__')

      // Fast-forward 5 seconds
      jest.advanceTimersByTime(5000)

      await expect(promise).resolves.toBeUndefined()
    })
  })

  describe('when __PAGE_LOADING__ is captured', () => {
    it('should wait for __PAGE_READY__ and resolve when received', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit __PAGE_LOADING__ before initial timeout
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__')

      // Fast-forward past initial timeout (should not resolve yet)
      jest.advanceTimersByTime(5000)

      // Promise should still be pending
      const promiseState = await Promise.race([
        promise.then(() => 'resolved'),
        Promise.resolve('pending')
      ])
      expect(promiseState).toBe('pending')

      // Now emit __PAGE_READY__
      mockPage.emitConsoleMessage('info', '__PAGE_READY__')

      await expect(promise).resolves.toBeUndefined()
    })

    it('should reject if __PAGE_READY__ not received within timeout', async () => {
      const customTimeout = 10000
      const promise = isPageReady(mockPage as any, customTimeout)

      // Emit __PAGE_LOADING__
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__')

      // Fast-forward past custom timeout
      jest.advanceTimersByTime(customTimeout)

      await expect(promise).rejects.toThrow(
        'Page ready timeout: Page did not signal readiness within timeout.'
      )
    })

    it('should resolve immediately when __PAGE_READY__ is received after __PAGE_LOADING__', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit __PAGE_LOADING__
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__')

      // Immediately emit __PAGE_READY__
      mockPage.emitConsoleMessage('info', '__PAGE_READY__')

      await expect(promise).resolves.toBeUndefined()
    })
  })

  describe('console message filtering', () => {
    it('should ignore non-info console messages', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit __PAGE_LOADING__ with wrong type
      mockPage.emitConsoleMessage('error', '__PAGE_LOADING__')
      mockPage.emitConsoleMessage('warn', '__PAGE_LOADING__')

      // Fast-forward 5 seconds - should resolve as no valid __PAGE_LOADING__ was captured
      jest.advanceTimersByTime(5000)

      await expect(promise).resolves.toBeUndefined()
    })

    it('should ignore unrelated console messages', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit various unrelated messages
      mockPage.emitConsoleMessage('info', 'some other message')
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING_OTHER__')
      mockPage.emitConsoleMessage('info', '__PAGE_READY_OTHER__')

      // Fast-forward 5 seconds - should resolve as no valid __PAGE_LOADING__ was captured
      jest.advanceTimersByTime(5000)

      await expect(promise).resolves.toBeUndefined()
    })
  })

  describe('edge cases', () => {
    it('should handle multiple __PAGE_LOADING__ messages (only first one counts)', async () => {
      const promise = isPageReady(mockPage as any)

      // Emit multiple __PAGE_LOADING__ messages
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__')
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__') // Should be ignored

      // Emit __PAGE_READY__
      mockPage.emitConsoleMessage('info', '__PAGE_READY__')

      await expect(promise).resolves.toBeUndefined()
    })

    it('should handle __PAGE_LOADING__ received right at timeout boundary', async () => {
      const promise = isPageReady(mockPage as any)

      // Fast-forward to just before timeout
      jest.advanceTimersByTime(4999)

      // Emit __PAGE_LOADING__ at the last moment
      mockPage.emitConsoleMessage('info', '__PAGE_LOADING__')

      // Complete the initial timeout
      jest.advanceTimersByTime(1)

      // Now emit __PAGE_READY__
      mockPage.emitConsoleMessage('info', '__PAGE_READY__')

      await expect(promise).resolves.toBeUndefined()
    })
  })
})
