import type { BlockerFn, BlockerFnArgs } from '@tanstack/history'
import { RouterContextProvider } from '@tanstack/react-router'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import { useUnsavedChangesBlocker } from '../useUnsavedChangesBlocker'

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

type BlockerParams = Parameters<typeof useUnsavedChangesBlocker>[0]
type ShowConfirm = BlockerParams['showConfirm']
type CapturedBlockerFn = BlockerFn

let capturedBlockerFn: CapturedBlockerFn | null = null

function nav(
  currentPathname: string,
  nextPathname: string,
  nextSearch = ''
): BlockerFnArgs {
  return {
    currentLocation: {
      pathname: currentPathname,
      search: '',
      hash: '',
      href: currentPathname,
      state: { __TSR_index: 0 }
    },
    nextLocation: {
      pathname: nextPathname,
      search: nextSearch,
      hash: '',
      href: `${nextPathname}${nextSearch}`,
      state: { __TSR_index: 1 }
    },
    action: 'PUSH'
  }
}

function makeShowConfirm(resolves: boolean) {
  return vi.fn<ShowConfirm>().mockResolvedValue(resolves)
}

function makeShowConfirmRejecting(err: unknown) {
  return vi.fn<ShowConfirm>().mockRejectedValue(err)
}

function makePendingShowConfirm() {
  return vi.fn<ShowConfirm>(() => new Promise<boolean>(() => undefined))
}

function callCapturedShouldBlock(args: BlockerFnArgs) {
  expect(capturedBlockerFn).toBeTypeOf('function')

  return capturedBlockerFn?.(args)
}

const BASE_PARAMS: BlockerParams = {
  getShouldBlock: () => true,
  onConfirmLeave: vi.fn(),
  showConfirm: makeShowConfirm(true),
  title: 'Discard Changes?',
  message: 'You have unsaved changes.',
  confirmLabel: 'Discard',
  cancelLabel: 'Cancel'
}

describe('useUnsavedChangesBlocker', () => {
  const testContext = createTestContext()
  let stores: Stores<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    stores = testContext.createStores()
    capturedBlockerFn = null
    vi.spyOn(
      stores.rootStore.environment.router.history,
      'block'
    ).mockImplementation(options => {
      capturedBlockerFn = options.blockerFn
      return vi.fn()
    })
  })

  function wrapper({ children }: { children: ReactNode }) {
    return (
      <RouterContextProvider router={stores.rootStore.environment.router}>
        {children}
      </RouterContextProvider>
    )
  }

  function renderBlocker(params: BlockerParams = BASE_PARAMS) {
    return renderHook(() => useUnsavedChangesBlocker(params), { wrapper })
  }

  describe('shouldBlockFn', () => {
    it('returns false when getShouldBlock() is false', async () => {
      renderBlocker({
        ...BASE_PARAMS,
        getShouldBlock: () => false
      })

      await expect(callCapturedShouldBlock(nav('/foo', '/bar'))).resolves.toBe(
        false
      )
    })

    it('returns true when getShouldBlock() is true and pathname changes', async () => {
      const showConfirm = makePendingShowConfirm()
      renderBlocker({ ...BASE_PARAMS, showConfirm })

      void callCapturedShouldBlock(nav('/foo', '/bar'))

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })
    })

    it('returns true when getShouldBlock() is true and only search params change (ignoreSearchParamChanges=false default)', async () => {
      const showConfirm = makePendingShowConfirm()
      renderBlocker({ ...BASE_PARAMS, showConfirm })

      void callCapturedShouldBlock(nav('/foo', '/foo'))

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })
    })

    it('returns false for same-pathname navigation when ignoreSearchParamChanges=true', async () => {
      renderBlocker({
        ...BASE_PARAMS,
        ignoreSearchParamChanges: true
      })

      await expect(callCapturedShouldBlock(nav('/foo', '/foo'))).resolves.toBe(
        false
      )
    })

    it('still blocks for pathname changes when ignoreSearchParamChanges=true', async () => {
      const showConfirm = makePendingShowConfirm()
      renderBlocker({
        ...BASE_PARAMS,
        ignoreSearchParamChanges: true,
        showConfirm
      })

      void callCapturedShouldBlock(nav('/foo', '/bar'))

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })
    })

    it('returns false when next pathname matches an allowedRoute', async () => {
      renderBlocker({
        ...BASE_PARAMS,
        allowedRoutes: ['/wizard/step-2']
      })

      await expect(
        callCapturedShouldBlock(nav('/wizard/step-1', '/wizard/step-2'))
      ).resolves.toBe(false)
    })

    it('still blocks when next pathname does not match any allowedRoute', async () => {
      const showConfirm = makePendingShowConfirm()
      renderBlocker({
        ...BASE_PARAMS,
        allowedRoutes: ['/wizard/step-2'],
        showConfirm
      })

      void callCapturedShouldBlock(nav('/wizard/step-1', '/other'))

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })
    })
  })

  describe('stale-block auto-reset', () => {
    it('resets the blocked navigation when getShouldBlock() becomes false', async () => {
      let shouldBlock = true
      const getShouldBlock = vi.fn(() => shouldBlock)
      const showConfirm = makeShowConfirm(false)

      const { rerender } = renderBlocker({
        ...BASE_PARAMS,
        getShouldBlock,
        showConfirm
      })

      const blockPromise = Promise.resolve(
        callCapturedShouldBlock(nav('/foo', '/bar'))
      )

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })

      shouldBlock = false
      rerender()

      await expect(blockPromise).resolves.toBe(true)
    })

    it('does not auto-reset while getShouldBlock() remains true', async () => {
      const getShouldBlock = vi.fn().mockReturnValue(true)
      const showConfirm = makePendingShowConfirm()

      renderBlocker({
        ...BASE_PARAMS,
        getShouldBlock,
        showConfirm
      })

      void callCapturedShouldBlock(nav('/foo', '/bar'))

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })

      expect(getShouldBlock).toHaveBeenCalled()
    })
  })

  describe('confirm dialog flow', () => {
    it('calls onConfirmLeave and allows navigation when user confirms', async () => {
      const onConfirmLeave = vi.fn()
      const showConfirm = makeShowConfirm(true)

      renderBlocker({
        ...BASE_PARAMS,
        onConfirmLeave,
        showConfirm
      })

      const blockPromise = Promise.resolve(
        callCapturedShouldBlock(nav('/foo', '/bar'))
      )

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalledWith(
          BASE_PARAMS.message,
          expect.objectContaining({
            title: BASE_PARAMS.title,
            confirmLabel: BASE_PARAMS.confirmLabel,
            cancelLabel: BASE_PARAMS.cancelLabel,
            confirmButtonProps: { variant: 'destructive' }
          })
        )
      })

      await expect(blockPromise).resolves.toBe(false)
      expect(onConfirmLeave).toHaveBeenCalledTimes(1)
    })

    it('keeps navigation blocked when user cancels', async () => {
      const onConfirmLeave = vi.fn()
      const showConfirm = makeShowConfirm(false)

      renderBlocker({
        ...BASE_PARAMS,
        onConfirmLeave,
        showConfirm
      })

      const blockPromise = Promise.resolve(
        callCapturedShouldBlock(nav('/foo', '/bar'))
      )

      await waitFor(() => {
        expect(showConfirm).toHaveBeenCalled()
      })

      await expect(blockPromise).resolves.toBe(true)
      expect(onConfirmLeave).not.toHaveBeenCalled()
    })

    it('keeps navigation blocked and does not rethrow when showConfirm rejects', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      const showConfirm = makeShowConfirmRejecting(new Error('dialog exploded'))

      renderBlocker({ ...BASE_PARAMS, showConfirm })

      const blockPromise = Promise.resolve(
        callCapturedShouldBlock(nav('/foo', '/bar'))
      )

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          '[useUnsavedChangesBlocker] showConfirm error:',
          expect.any(Error)
        )
      })

      await expect(blockPromise).resolves.toBe(true)
    })

    it('does not open the dialog when navigation is not blocked', async () => {
      const showConfirm = makeShowConfirm(true)

      renderBlocker({
        ...BASE_PARAMS,
        getShouldBlock: () => false,
        showConfirm
      })

      await expect(callCapturedShouldBlock(nav('/foo', '/bar'))).resolves.toBe(
        false
      )
      expect(showConfirm).not.toHaveBeenCalled()
    })
  })
})
