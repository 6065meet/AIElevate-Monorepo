import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyTextToClipboard } from '../copyTextToClipboard'

describe('copyTextToClipboard', () => {
  let originalClipboard: Clipboard | undefined

  beforeEach(() => {
    originalClipboard = navigator.clipboard
    vi.clearAllMocks()
  })

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true
    })
  })

  it('returns false when text is empty', async () => {
    const result = await copyTextToClipboard({ text: '' })

    expect(result).toBe(false)
  })

  it('returns false when clipboard API is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true
    })

    const result = await copyTextToClipboard({ text: 'hello' })

    expect(result).toBe(false)
  })

  it('writes text and invokes onSuccess when clipboard write succeeds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const onSuccess = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    })

    const result = await copyTextToClipboard({
      text: 'hello',
      onSuccess
    })

    expect(result).toBe(true)
    expect(writeText).toHaveBeenCalledWith('hello')
    expect(onSuccess).toHaveBeenCalledOnce()
  })

  it('invokes onError and returns false when clipboard write fails', async () => {
    const clipboardError = new Error('Permission denied')
    const writeText = vi.fn().mockRejectedValue(clipboardError)
    const onError = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    })

    const result = await copyTextToClipboard({
      text: 'hello',
      onError
    })

    expect(result).toBe(false)
    expect(writeText).toHaveBeenCalledWith('hello')
    expect(onError).toHaveBeenCalledWith(clipboardError)
  })
})
