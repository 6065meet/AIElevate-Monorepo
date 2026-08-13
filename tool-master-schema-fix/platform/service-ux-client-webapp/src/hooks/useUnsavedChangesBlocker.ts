import { useBlocker } from '@tanstack/react-router'
import { action } from 'mobx'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { UIHelpers } from '@/src/stores/UIHelpers'

/** Matches the signature of `store.ui.showConfirm` from UIHelpers. */
type ShowConfirmFn = UIHelpers['showConfirm']

interface UseUnsavedChangesBlockerParams {
  /**
   * Called at navigation time (not at render time) to decide whether to block.
   * Must be a live function that reads from store state, *not* a captured boolean — this is
   * the key fix over UnsavedChangesPrompt's `hasUnsavedChanges` prop which closed over a
   * stale snapshot, causing the prompt to appear after a successful save.
   */
  getShouldBlock: () => boolean
  /** Called when the user confirms they want to leave (e.g., discard changes). */
  onConfirmLeave: () => void
  /** Pass `store.ui.showConfirm` directly — keeps the hook free of store dependencies. */
  showConfirm: ShowConfirmFn
  title: string
  message: ReactNode
  confirmLabel: ReactNode
  cancelLabel: ReactNode
  /**
   * When true, navigation is only blocked for pathname changes.
   * Search-param-only changes (e.g., toggling edit mode via ?mode=edit) pass through
   * without triggering the prompt.
   */
  ignoreSearchParamChanges?: boolean
  /** Routes that are always allowed without prompting (e.g., wizard sub-steps). */
  allowedRoutes?: string[]
}

/**
 * Imperative alternative to `UnsavedChangesPrompt` for use with the *.handlers.ts pattern.
 *
 * The core fix this hook provides: `shouldBlockFn` calls `getShouldBlock()` at navigation
 * time so it always reads live store state, rather than relying on a React prop that may be
 * stale when navigation and post-save MobX updates race each other in the same tick.
 *
 * When navigation is blocked, `store.ui.showConfirm` is called imperatively via a
 * `useEffect`. If the user confirms, `onConfirmLeave` is called followed by `proceed()`;
 * otherwise `reset()` dismisses the block.
 *
 * HMR handling mirrors `UnsavedChangesPrompt` to prevent false prompts during Vite hot
 * reloads.
 */
export function useUnsavedChangesBlocker({
  getShouldBlock,
  onConfirmLeave,
  showConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  ignoreSearchParamChanges = false,
  allowedRoutes = []
}: UseUnsavedChangesBlockerParams): void {
  // Temporarily disable the blocker while Vite is applying an HMR update.
  // We use a ref (not state) because React state is async — by the time a setState
  // re-render propagates, beforeunload has already fired. We intercept beforeunload in
  // the CAPTURE phase so we run before TanStack Router's bubble-phase listener and can
  // stop it via stopImmediatePropagation.
  const hmrUpdatingRef = useRef(false)
  const [hmrUpdating, setHmrUpdating] = useState(false)

  // Stable ref so the enableBeforeUnload callback below always evaluates the latest
  // getShouldBlock without needing to be recreated (and therefore doesn't force
  // history.block to re-register on every render).
  // Updated in an effect (not during render) to keep renders pure under React 18
  // concurrent mode, where render work can be abandoned before commit.
  const getShouldBlockRef = useRef(getShouldBlock)
  useEffect(() => {
    getShouldBlockRef.current = getShouldBlock
  }, [getShouldBlock])

  // Passed to useBlocker as enableBeforeUnload so TanStack Router's history module
  // only activates the native browser "discard changes" dialog when there are actual
  // unsaved changes. Without this, @tanstack/history checks enableBeforeUnload before
  // calling blockerFn — meaning the dialog fires unconditionally on any page reload
  // (e.g., resetting data-grid preferences) whenever a blocker is registered.
  const enableBeforeUnload = useCallback(
    () => !hmrUpdatingRef.current && getShouldBlockRef.current(),
    [] // Stable: intentionally empty deps — reads live values through refs
  )

  useEffect(() => {
    if (!import.meta.hot) return

    const onBeforeUpdate = () => {
      hmrUpdatingRef.current = true
      setHmrUpdating(true)
    }
    const onAfterUpdate = () => {
      hmrUpdatingRef.current = false
      setHmrUpdating(false)
    }
    const onBeforeUnloadCapture = (e: BeforeUnloadEvent) => {
      if (hmrUpdatingRef.current) {
        e.stopImmediatePropagation()
      }
    }

    import.meta.hot.on('vite:beforeUpdate', onBeforeUpdate)
    import.meta.hot.on('vite:beforeFullReload', onBeforeUpdate)
    import.meta.hot.on('vite:afterUpdate', onAfterUpdate)
    import.meta.hot.on('vite:error', onAfterUpdate)
    window.addEventListener('beforeunload', onBeforeUnloadCapture, {
      capture: true
    })

    return () => {
      import.meta.hot?.off?.('vite:beforeUpdate', onBeforeUpdate)
      import.meta.hot?.off?.('vite:beforeFullReload', onBeforeUpdate)
      import.meta.hot?.off?.('vite:afterUpdate', onAfterUpdate)
      import.meta.hot?.off?.('vite:error', onAfterUpdate)
      window.removeEventListener('beforeunload', onBeforeUnloadCapture, {
        capture: true
      })
    }
  }, [])

  const { proceed, reset, status } = useBlocker({
    withResolver: true,
    enableBeforeUnload,
    shouldBlockFn: ({ current, next }) => {
      if (!getShouldBlock()) return false

      if (ignoreSearchParamChanges && current && next) {
        if (current.pathname === next.pathname) return false
      }

      if (allowedRoutes.length > 0 && next?.pathname) {
        if (allowedRoutes.some(route => next.pathname === route)) return false
      }

      return true
    },
    disabled: hmrUpdating
  })

  // If the block condition cleared while the dialog is in-flight (e.g., a concurrent save
  // completed), dismiss the block immediately rather than waiting for user input.
  useEffect(() => {
    if (status === 'blocked' && !getShouldBlock()) {
      reset?.()
    }
  }, [status, getShouldBlock, reset])

  // Stable ref to avoid stale closures in the dialog effect while keeping deps correct.
  // Updated every render so the dialog always reads the latest values.
  const paramsRef = useRef({
    showConfirm,
    message,
    title,
    confirmLabel,
    cancelLabel,
    onConfirmLeave
  })
  paramsRef.current = {
    showConfirm,
    message,
    title,
    confirmLabel,
    cancelLabel,
    onConfirmLeave
  }

  // Show the confirm dialog imperatively when navigation is blocked.
  // Deps are [status, proceed, reset]: the effect fires once per block event (when status
  // transitions to 'blocked' and proceed/reset become defined). Content strings are read
  // via paramsRef to avoid re-opening the dialog if translations change mid-flight.
  useEffect(() => {
    if (status !== 'blocked') return

    const {
      showConfirm,
      message,
      title,
      confirmLabel,
      cancelLabel,
      onConfirmLeave
    } = paramsRef.current

    void showConfirm(message, {
      title,
      confirmLabel,
      cancelLabel,
      confirmButtonProps: { variant: 'destructive' },
      className: 'max-w-[35rem]'
    })
      .then(
        action((confirmed: boolean) => {
          if (confirmed) {
            onConfirmLeave()
            proceed?.()
            // Immediately clear the blocked state so the router doesn't linger
            // in a blocked state if the navigation is interrupted or delayed.
            reset?.()
          } else {
            reset?.()
          }
        })
      )
      .catch(
        action((err: unknown) => {
          // Non-cancellation error (e.g., DialogProvider not yet mounted threw).
          // Log and reset so the user isn't stuck with a permanently blocked router.
          console.error('[useUnsavedChangesBlocker] showConfirm error:', err)
          reset?.()
        })
      )
  }, [status, proceed, reset])
}
