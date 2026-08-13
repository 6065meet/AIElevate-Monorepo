import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShareLinkOptions } from './shareLink'
import { shareLink } from './shareLink'

describe('shareLink', () => {
  const mockToast = vi.fn()
  const mockUrl = 'https://example.com/share/123'

  const defaultOptions: ShareLinkOptions = {
    url: mockUrl,
    toast: mockToast,
    successTitle: 'Link Copied!',
    errorTitle: 'Failed to Copy Link',
    errorDescription: 'Please copy the link manually:',
    errorTextFieldLabel: 'URL to copy'
  }

  // Store original clipboard
  let originalClipboard: Clipboard

  beforeEach(() => {
    // Save original clipboard
    originalClipboard = navigator.clipboard

    // Mock window.location
    Object.defineProperty(window, 'location', {
      value: {
        protocol: 'https:',
        host: 'app.example.com',
        hostname: 'app.example.com',
        port: '',
        pathname: '/current/path',
        search: '',
        hash: '',
        origin: 'https://app.example.com',
        href: 'https://app.example.com/current/path'
      },
      writable: true,
      configurable: true
    })

    // Clear mocks before each test
    vi.clearAllMocks()
  })

  afterEach(() => {
    // Restore original clipboard
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      writable: true,
      configurable: true
    })
  })

  describe('successful clipboard write', () => {
    beforeEach(() => {
      // Mock successful clipboard API
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi.fn().mockResolvedValue(undefined)
        },
        writable: true,
        configurable: true
      })
    })

    it('should copy URL to clipboard', async () => {
      shareLink(defaultOptions)

      // Wait for promise to resolve
      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockUrl)
      })
    })

    it('should show success toast after copying', async () => {
      shareLink(defaultOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalledWith({
          title: 'Link Copied!',
          variant: 'success'
        })
      })
    })

    it('should only show success toast once', async () => {
      shareLink(defaultOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalledTimes(1)
      })
    })

    it('should handle custom success title', async () => {
      const customOptions: ShareLinkOptions = {
        ...defaultOptions,
        successTitle: 'Custom Success Message'
      }

      shareLink(customOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalledWith({
          title: 'Custom Success Message',
          variant: 'success'
        })
      })
    })
  })

  describe('failed clipboard write', () => {
    beforeEach(() => {
      // Mock failed clipboard API
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi
            .fn()
            .mockRejectedValue(new Error('Clipboard access denied'))
        },
        writable: true,
        configurable: true
      })
    })

    it('should show error toast when clipboard write fails', async () => {
      shareLink(defaultOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Failed to Copy Link',
            variant: 'destructive'
          })
        )
      })
    })

    it('should display error description and TextField in error toast', async () => {
      shareLink(defaultOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalled()
      })

      const toastCall = mockToast.mock.calls[0][0]
      expect(toastCall.title).toBe('Failed to Copy Link')
      expect(toastCall.variant).toBe('destructive')
      expect(toastCall.description).toBeDefined()

      // Render the description to verify its content
      const { container } = render(<div>{toastCall.description}</div>)

      // Check error description text is present
      expect(container.textContent).toContain('Please copy the link manually:')

      // Check TextField is rendered with correct props
      const textField = screen.getByRole('textbox', { name: 'URL to copy' })
      expect(textField).toBeInTheDocument()
      expect(textField).toHaveValue(mockUrl)
      expect(textField).toHaveFocus()
    })

    it('should select text when TextField is focused', async () => {
      shareLink(defaultOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalled()
      })

      const toastCall = mockToast.mock.calls[0][0]
      render(<div>{toastCall.description}</div>)

      const textField = screen.getByRole('textbox', {
        name: 'URL to copy'
      }) as HTMLInputElement

      // Mock the select method
      const selectMock = vi.fn()
      textField.select = selectMock

      // Trigger focus event
      fireEvent.focus(textField)

      expect(selectMock).toHaveBeenCalled()
    })

    it('should handle custom error messages', async () => {
      const customOptions: ShareLinkOptions = {
        ...defaultOptions,
        errorTitle: 'Custom Error Title',
        errorDescription: 'Custom error description',
        errorTextFieldLabel: 'Custom label'
      }

      shareLink(customOptions)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalled()
      })

      const toastCall = mockToast.mock.calls[0][0]
      expect(toastCall.title).toBe('Custom Error Title')

      render(<div>{toastCall.description}</div>)
      expect(screen.getByText(/Custom error description/i)).toBeInTheDocument()

      const textField = screen.getByRole('textbox', { name: 'Custom label' })
      expect(textField).toBeInTheDocument()
    })
  })

  describe('edge cases', () => {
    it('should handle empty URL by converting to root absolute URL', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi.fn().mockResolvedValue(undefined)
        },
        writable: true,
        configurable: true
      })

      const emptyUrlOptions: ShareLinkOptions = {
        ...defaultOptions,
        url: ''
      }

      shareLink(emptyUrlOptions)

      await vi.waitFor(() => {
        // Empty URL becomes the root absolute URL
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://app.example.com/'
        )
      })
    })

    it('should handle very long URLs', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi.fn().mockResolvedValue(undefined)
        },
        writable: true,
        configurable: true
      })

      const longUrl = `https://example.com/${'a'.repeat(2000)}`
      const longUrlOptions: ShareLinkOptions = {
        ...defaultOptions,
        url: longUrl
      }

      shareLink(longUrlOptions)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(longUrl)
      })
    })

    it('should handle special characters in URL', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi.fn().mockResolvedValue(undefined)
        },
        writable: true,
        configurable: true
      })

      const specialUrl =
        'https://example.com/path?param=value&other=test#section'
      const specialUrlOptions: ShareLinkOptions = {
        ...defaultOptions,
        url: specialUrl
      }

      shareLink(specialUrlOptions)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(specialUrl)
      })
    })
  })

  describe('clipboard API availability', () => {
    it('should handle missing clipboard API', async () => {
      // Remove clipboard API
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        writable: true,
        configurable: true
      })

      // This should throw an error
      expect(() => shareLink(defaultOptions)).toThrow()
    })
  })

  describe('URL conversion to absolute', () => {
    beforeEach(() => {
      // Mock successful clipboard API
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi.fn().mockResolvedValue(undefined)
        },
        writable: true,
        configurable: true
      })
    })

    it('should keep absolute URLs unchanged', async () => {
      const absoluteUrl = 'https://example.com/path/to/resource'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: absoluteUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(absoluteUrl)
      })
    })

    it('should convert relative URLs starting with / to absolute', async () => {
      const relativeUrl = '/truepay/contracts/123/charges/456'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: relativeUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://app.example.com/truepay/contracts/123/charges/456'
        )
      })
    })

    it('should convert relative URLs without leading / to absolute', async () => {
      const relativeUrl = 'truepay/contracts/123'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: relativeUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://app.example.com/truepay/contracts/123'
        )
      })
    })

    it('should preserve query parameters in relative URLs', async () => {
      const relativeUrl = '/dashboard?tab=summary&filter=active'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: relativeUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://app.example.com/dashboard?tab=summary&filter=active'
        )
      })
    })

    it('should preserve hash fragments in relative URLs', async () => {
      const relativeUrl = '/page#section-name'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: relativeUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://app.example.com/page#section-name'
        )
      })
    })

    it('should handle http protocol correctly', async () => {
      const httpUrl = 'http://insecure.example.com/path'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: httpUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(httpUrl)
      })
    })

    it('should use absolute URL in error toast when clipboard fails', async () => {
      // Mock failed clipboard API
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: vi
            .fn()
            .mockRejectedValue(new Error('Clipboard access denied'))
        },
        writable: true,
        configurable: true
      })

      const relativeUrl = '/truepay/contracts/123'
      const options: ShareLinkOptions = {
        ...defaultOptions,
        url: relativeUrl
      }

      shareLink(options)

      await vi.waitFor(() => {
        expect(mockToast).toHaveBeenCalled()
      })

      const toastCall = mockToast.mock.calls[0][0]
      render(<div>{toastCall.description}</div>)

      const textField = screen.getByRole('textbox', {
        name: 'URL to copy'
      }) as HTMLInputElement

      // Should show absolute URL in the text field
      expect(textField).toHaveValue(
        'https://app.example.com/truepay/contracts/123'
      )
    })
  })
})
