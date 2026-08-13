import { useBlocker } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { UnsavedChangesDialogSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button, Dialog, Paragraph } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const DIALOG_SELECTOR = TestSelectors.components.DialogSelectors

interface UnsavedChangesDialogProps {
  hasUnsavedChanges: boolean
  onLeave: () => void
  shouldBlock?: () => boolean
  /**
   * Array of route paths that should be allowed without showing the unsaved changes prompt.
   * Useful for allowing navigation between wizard steps while still protecting against
   * accidental navigation away from the wizard.
   */
  allowedRoutes?: string[]
  /**
   * If true, only blocks navigation for pathname/hash changes, ignoring search param changes.
   * Useful when search params control UI state and you want to handle cancellation separately.
   */
  ignoreSearchParamChanges?: boolean
  /**
   * Suppresses the confirmation dialog while navigation is blocked.
   * Useful for temporarily preventing navigation during save operations.
   */
  suppressPrompt?: boolean
  title?: ReactNode
  message?: ReactNode
  cancelButtonLabel?: ReactNode
  confirmButtonLabel?: ReactNode
  testIdKey?: string
  titleTestIdKey?: string
  messageTestIdKey?: string
  cancelButtonTestIdKey?: string
  confirmButtonTestIdKey?: string
}

export default observer(function UnsavedChangesDialog({
  hasUnsavedChanges,
  onLeave,
  shouldBlock,
  allowedRoutes = [],
  ignoreSearchParamChanges = false,
  suppressPrompt = false,
  title,
  message,
  cancelButtonLabel,
  confirmButtonLabel,
  testIdKey,
  titleTestIdKey,
  messageTestIdKey,
  cancelButtonTestIdKey,
  confirmButtonTestIdKey
}: UnsavedChangesDialogProps) {
  const { t } = useTypedI18n()
  const isBlocking = shouldBlock ? shouldBlock() : hasUnsavedChanges

  // Temporarily disable the blocker while Vite is applying an HMR update.
  // We use a ref (not state) because React state is async — by the time a
  // setState re-render propagates, beforeunload has already fired.
  // We intercept beforeunload in the CAPTURE phase so we run before TanStack
  // Router's bubble-phase listener and can stop it via stopImmediatePropagation.
  const hmrUpdatingRef = useRef(false)
  const [hmrUpdating, setHmrUpdating] = useState(false)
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
      import.meta.hot?.off('vite:beforeUpdate', onBeforeUpdate)
      import.meta.hot?.off('vite:beforeFullReload', onBeforeUpdate)
      import.meta.hot?.off('vite:afterUpdate', onAfterUpdate)
      import.meta.hot?.off('vite:error', onAfterUpdate)
      window.removeEventListener('beforeunload', onBeforeUnloadCapture, {
        capture: true
      })
    }
  }, [])

  const { proceed, reset, status } = useBlocker({
    withResolver: true,
    shouldBlockFn: ({ current, next }) => {
      if (shouldBlock) {
        return shouldBlock()
      }

      // If no unsaved changes, don't block
      if (!hasUnsavedChanges) {
        return false
      }

      // If ignoring search param changes, only block on pathname changes
      if (ignoreSearchParamChanges && current && next) {
        if (current.pathname === next.pathname) {
          return false
        }
      }

      // If navigating to an allowed route, don't block
      if (allowedRoutes.length > 0 && next?.pathname) {
        const isAllowedRoute = allowedRoutes.some(
          route => next.pathname === route
        )
        if (isAllowedRoute) {
          return false
        }
      }

      // Otherwise, block if there are unsaved changes
      return true
    },
    disabled: !isBlocking || hmrUpdating
  })

  useEffect(() => {
    if (status === 'blocked' && !isBlocking) {
      reset?.()
    }
  }, [status, isBlocking, reset])

  const handleLeave = () => {
    onLeave()
    proceed?.()
    // Ensure the blocker state is cleared immediately to avoid brief stale dialog flashes.
    reset?.()
  }

  return (
    <Dialog
      isOpen={status === 'blocked' && !suppressPrompt}
      isDismissable={false}
      closeButton={false}
      modal={true}
      testIdKey={testIdKey ?? UnsavedChangesDialogSelectors.containerKey}
      aria-label={t('common.unsavedChanges')}
      onOpenChange={open => {
        if (!open) reset?.()
      }}
      contentWrapper={{ className: 'flex-1' }}
      className="max-w-[35rem]"
      title={
        <span
          data-testid={DIALOG_SELECTOR.title}
          data-testid-key={
            titleTestIdKey ?? UnsavedChangesDialogSelectors.titleKey
          }
        >
          {title ?? t('common.unsavedChanges')}
        </span>
      }
      titleProps={{
        className: 'text-[1.5rem] -mb-2 leading-[130%]'
      }}
      footerContent={
        <div className="flex justify-end gap-4 pt-6">
          <Button
            variant="outline"
            onClick={reset}
            autoFocus
            testIdKey={
              cancelButtonTestIdKey ??
              UnsavedChangesDialogSelectors.stayButtonKey
            }
          >
            <span className="font-medium leading-[150%]">
              {cancelButtonLabel ?? t('common.stay')}
            </span>
          </Button>
          <Button
            variant="destructive"
            onClick={handleLeave}
            testIdKey={
              confirmButtonTestIdKey ??
              UnsavedChangesDialogSelectors.leaveButtonKey
            }
          >
            {confirmButtonLabel ?? t('common.leave')}
          </Button>
        </div>
      }
    >
      <Paragraph
        lineHeight="compact"
        variant="caption"
        testIdKey={messageTestIdKey ?? UnsavedChangesDialogSelectors.messageKey}
      >
        {message ?? t('common.unsavedChangesMessage')}
      </Paragraph>
    </Dialog>
  )
})
