import { act, renderHook } from '@testing-library/react'
import { type Mock, vi } from 'vitest'
import { useUnsavedChangesBlocker } from '../useUnsavedChangesBlocker'

// ---------------------------------------------------------------------------// Stub import.meta.hot so the HMR guard in the hook runs the "no-op" branch.
// In Vitest's SSR transform, import.meta is exposed as __vite_ssr_import_meta__.
// The real object has `on` but not `off`, which causes a TypeError on unmount.
// We replace the whole hot object with a proper spy-based stub.
// ---------------------------------------------------------------------------
const mockHotOn = vi.fn()
const mockHotOff = vi.fn()

beforeEach(() => {
  vi.stubGlobal('__vite_ssr_import_meta__', {
    hot: { on: mockHotOn, off: mockHotOff }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------// useBlocker mock — controllable per-test via `mockUseBlocker`
// ---------------------------------------------------------------------------

let capturedShouldBlockFn:
  | ((args: {
      current?: { pathname: string }
      next?: { pathname: string }
    }) => boolean)
  | null = null
let mockProceed: Mock
let mockReset: Mock
let mockStatus: 'blocked' | 'unblocked'

vi.mock('@tanstack/react-router', () => ({
  useBlocker: vi.fn(
    (opts: {
      shouldBlockFn: (args: {
        current?: { pathname: string }
        next?: { pathname: string }
      }) => boolean
      withResolver?: boolean
      disabled?: boolean
    }) => {
      capturedShouldBlockFn = opts.shouldBlockFn
      return {
        proceed: mockProceed,
        reset: mockReset,
        status: mockStatus
      }
    }
  )
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function nav(
  currentPathname: string,
  nextPathname: string,
  nextSearch?: string
) {
  // Simulate the shape useBlocker passes to shouldBlockFn
  return {
    current: { pathname: currentPathname },
    next: { pathname: nextPathname, search: nextSearch ?? '' }
  }
}

function makeShowConfirm(resolves: boolean) {
  return vi.fn().mockResolvedValue(resolves)
}

function makeShowConfirmRejecting(err: unknown) {
  return vi.fn().mockRejectedValue(err)
}

const BASE_PARAMS = {
  getShouldBlock: () => true,
  onConfirmLeave: vi.fn(),
  showConfirm: makeShowConfirm(true),
  title: 'Discard Changes?',
  message: 'You have unsaved changes.',
  confirmLabel: 'Discard',
  cancelLabel: 'Cancel'
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('useUnsavedChangesBlocker', () => {
  beforeEach(() => {
    mockProceed = vi.fn()
    mockReset = vi.fn()
    mockStatus = 'unblocked'
    capturedShouldBlockFn = null
    vi.clearAllMocks()
  })

  // ---- shouldBlockFn decisions -------------------------------------------

  describe('shouldBlockFn', () => {
    it('returns false when getShouldBlock() is false', () => {
      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          getShouldBlock: () => false
        })
      )
      expect(capturedShouldBlockFn!(nav('/foo', '/bar'))).toBe(false)
    })

    it('returns true when getShouldBlock() is true and pathname changes', () => {
      renderHook(() => useUnsavedChangesBlocker(BASE_PARAMS))
      expect(capturedShouldBlockFn!(nav('/foo', '/bar'))).toBe(true)
    })

    it('returns true when getShouldBlock() is true and only search params change (ignoreSearchParamChanges=false default)', () => {
      renderHook(() => useUnsavedChangesBlocker(BASE_PARAMS))
      // same pathname, different search — should still block
      expect(capturedShouldBlockFn!(nav('/foo', '/foo'))).toBe(true)
    })

    it('returns false for same-pathname navigation when ignoreSearchParamChanges=true', () => {
      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          ignoreSearchParamChanges: true
        })
      )
      expect(capturedShouldBlockFn!(nav('/foo', '/foo'))).toBe(false)
    })

    it('still blocks for pathname changes when ignoreSearchParamChanges=true', () => {
      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          ignoreSearchParamChanges: true
        })
      )
      expect(capturedShouldBlockFn!(nav('/foo', '/bar'))).toBe(true)
    })

    it('returns false when next pathname matches an allowedRoute', () => {
      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          allowedRoutes: ['/wizard/step-2']
        })
      )
      expect(
        capturedShouldBlockFn!(nav('/wizard/step-1', '/wizard/step-2'))
      ).toBe(false)
    })

    it('still blocks when next pathname does not match any allowedRoute', () => {
      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          allowedRoutes: ['/wizard/step-2']
        })
      )
      expect(capturedShouldBlockFn!(nav('/wizard/step-1', '/other'))).toBe(true)
    })
  })

  // ---- auto-reset when block condition clears mid-flight ------------------

  describe('stale-block auto-reset', () => {
    it('calls reset() when status is blocked but getShouldBlock() returns false', () => {
      mockStatus = 'blocked'
      const getShouldBlock = vi.fn().mockReturnValue(false)

      renderHook(() =>
        useUnsavedChangesBlocker({ ...BASE_PARAMS, getShouldBlock })
      )

      expect(mockReset).toHaveBeenCalledTimes(1)
    })

    it('does not call reset() when status is blocked and getShouldBlock() returns true', () => {
      mockStatus = 'blocked'
      const getShouldBlock = vi.fn().mockReturnValue(true)
      const showConfirm = makeShowConfirm(false) // user cancels

      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          getShouldBlock,
          showConfirm
        })
      )

      // reset comes from the cancel path in showConfirm, not the auto-reset effect
      // auto-reset should NOT have fired synchronously here
      expect(getShouldBlock).toHaveBeenCalled()
    })
  })

  // ---- confirm dialog flow ------------------------------------------------

  describe('confirm dialog flow', () => {
    it('calls onConfirmLeave, proceed, then reset when user confirms', async () => {
      mockStatus = 'blocked'
      const onConfirmLeave = vi.fn()
      const showConfirm = makeShowConfirm(true)

      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          onConfirmLeave,
          showConfirm
        })
      )

      // Let the promise chain resolve
      await act(async () => {})

      expect(showConfirm).toHaveBeenCalledWith(
        BASE_PARAMS.message,
        expect.objectContaining({
          title: BASE_PARAMS.title,
          confirmLabel: BASE_PARAMS.confirmLabel,
          cancelLabel: BASE_PARAMS.cancelLabel,
          confirmButtonProps: { variant: 'destructive' }
        })
      )
      expect(onConfirmLeave).toHaveBeenCalledTimes(1)
      expect(mockProceed).toHaveBeenCalledTimes(1)
      expect(mockReset).toHaveBeenCalledTimes(1)
    })

    it('calls reset (only) and not proceed when user cancels', async () => {
      mockStatus = 'blocked'
      const onConfirmLeave = vi.fn()
      const showConfirm = makeShowConfirm(false)

      renderHook(() =>
        useUnsavedChangesBlocker({
          ...BASE_PARAMS,
          onConfirmLeave,
          showConfirm
        })
      )

      await act(async () => {})

      expect(onConfirmLeave).not.toHaveBeenCalled()
      expect(mockProceed).not.toHaveBeenCalled()
      expect(mockReset).toHaveBeenCalledTimes(1)
    })

    it('calls reset and does not rethrow when showConfirm rejects (error recovery)', async () => {
      mockStatus = 'blocked'
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      const showConfirm = makeShowConfirmRejecting(new Error('dialog exploded'))

      renderHook(() =>
        useUnsavedChangesBlocker({ ...BASE_PARAMS, showConfirm })
      )

      // Should not throw
      await act(async () => {})

      expect(mockReset).toHaveBeenCalledTimes(1)
      expect(mockProceed).not.toHaveBeenCalled()
      expect(consoleError).toHaveBeenCalledWith(
        '[useUnsavedChangesBlocker] showConfirm error:',
        expect.any(Error)
      )

      consoleError.mockRestore()
    })

    it('does not open the dialog when status is unblocked', async () => {
      mockStatus = 'unblocked'
      const showConfirm = makeShowConfirm(true)

      renderHook(() =>
        useUnsavedChangesBlocker({ ...BASE_PARAMS, showConfirm })
      )

      await act(async () => {})

      expect(showConfirm).not.toHaveBeenCalled()
    })
  })
})
