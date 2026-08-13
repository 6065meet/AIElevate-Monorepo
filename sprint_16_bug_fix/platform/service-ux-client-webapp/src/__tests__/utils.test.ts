import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cn, downloadBlob } from '@/src/libs/utils'

describe('cn utility function', () => {
  test('should merge tailwind classes correctly', () => {
    expect(cn('text-red-500', 'bg-blue-500')).toBe('text-red-500 bg-blue-500')
  })

  test('should handle conditional classes', () => {
    const isActive = true
    expect(cn('base-class', isActive && 'active-class')).toBe(
      'base-class active-class'
    )
  })

  test('should properly merge conflicting classes with tailwind-merge', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
    expect(cn('text-sm text-gray-500', 'text-blue-500')).toBe(
      'text-sm text-blue-500'
    )
  })

  test('should handle falsy values', () => {
    expect(
      cn('base-class', false && 'never-added', undefined, null, 'included')
    ).toBe('base-class included')
  })
})

describe('downloadBlob function', () => {
  let mockCreateObjectURL: ReturnType<typeof vi.fn>
  let mockRevokeObjectURL: ReturnType<typeof vi.fn>
  let mockAppendChild: ReturnType<typeof vi.fn>
  let mockRemoveChild: ReturnType<typeof vi.fn>
  let mockClick: ReturnType<typeof vi.fn>
  let mockSetAttribute: ReturnType<typeof vi.fn>

  beforeEach(() => {
    // Mock URL methods
    mockCreateObjectURL = vi.fn().mockReturnValue('blob:mock-url')
    mockRevokeObjectURL = vi.fn()

    // Mock DOM methods
    mockAppendChild = vi.fn()
    mockRemoveChild = vi.fn()
    mockClick = vi.fn()
    mockSetAttribute = vi.fn()

    // Setup global mocks
    global.URL = {
      createObjectURL: mockCreateObjectURL,
      revokeObjectURL: mockRevokeObjectURL
    } as any

    // Mock document.createElement to return a mock link element
    vi.spyOn(document, 'createElement').mockImplementation(
      (tagName: string) => {
        if (tagName === 'a') {
          return {
            href: '',
            click: mockClick,
            setAttribute: mockSetAttribute
          } as any
        }
        return {} as any
      }
    )

    // Mock document.body methods
    Object.defineProperty(document, 'body', {
      value: {
        appendChild: mockAppendChild,
        removeChild: mockRemoveChild
      },
      writable: true
    })

    // Mock setTimeout to execute immediately for testing
    vi.spyOn(global, 'setTimeout').mockImplementation((fn: () => void) => {
      fn()
      return 123 as any
    })
  })

  test('should create object URL and trigger download', () => {
    const blob = new Blob(['test content'], { type: 'text/plain' })
    const fileName = 'test-file.txt'

    downloadBlob(blob, fileName)

    // Verify URL.createObjectURL was called with the blob
    expect(mockCreateObjectURL).toHaveBeenCalledWith(blob)

    // Verify link element was created and configured
    expect(document.createElement).toHaveBeenCalledWith('a')
    expect(mockSetAttribute).toHaveBeenCalledWith('download', fileName)

    // Verify link was added to DOM and clicked
    expect(mockAppendChild).toHaveBeenCalled()
    expect(mockClick).toHaveBeenCalled()
  })

  test('should clean up resources after download', () => {
    const blob = new Blob(['test content'], { type: 'text/plain' })
    const fileName = 'test-file.txt'

    downloadBlob(blob, fileName)

    // Verify cleanup was called (setTimeout mock executes immediately)
    expect(mockRemoveChild).toHaveBeenCalled()
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
  })

  test('should handle different file types and names', () => {
    const pdfBlob = new Blob(['pdf content'], { type: 'application/pdf' })
    const fileName = 'report.pdf'

    downloadBlob(pdfBlob, fileName)

    expect(mockCreateObjectURL).toHaveBeenCalledWith(pdfBlob)
    expect(mockSetAttribute).toHaveBeenCalledWith('download', fileName)
  })

  test('should handle special characters in filename', () => {
    const blob = new Blob(['content'], { type: 'text/plain' })
    const fileName = 'file with spaces & special chars.txt'

    downloadBlob(blob, fileName)

    expect(mockSetAttribute).toHaveBeenCalledWith('download', fileName)
  })

  test('should handle empty blob', () => {
    const emptyBlob = new Blob([], { type: 'text/plain' })
    const fileName = 'empty.txt'

    // Should not throw an error
    expect(() => downloadBlob(emptyBlob, fileName)).not.toThrow()

    expect(mockCreateObjectURL).toHaveBeenCalledWith(emptyBlob)
    expect(mockClick).toHaveBeenCalled()
  })
})
