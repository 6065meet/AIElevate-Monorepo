import { useBlocker } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import {
  LoginSettingsSelectors,
  UnsavedChangesDialogSelectors
} from '@/library-common-resources/testing/selectors/webapp'
import { Button, Dialog, Paragraph } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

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
  confirmButtonLabel
}: UnsavedChangesDialogProps) {
  const { t } = useTypedI18n()
  const isBlocking = shouldBlock ? shouldBlock() : hasUnsavedChanges

  const { proceed, reset, status } = useBlocker({
    shouldBlockFn: ({ current, next }) => {
      // If custom shouldBlock provided, use it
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
    disabled: !isBlocking,
    withResolver: true
  })

  useEffect(() => {
    if (status === 'blocked' && !isBlocking) {
      reset?.()
    }
  }, [status, isBlocking, reset])

  const handleLeave = () => {
    proceed?.()
    onLeave()
  }

  return (
    <Dialog
      isOpen={status === 'blocked' && !suppressPrompt}
      isDismissable={false}
      closeButton={false}
      modal={true}
      aria-label={t('common.unsavedChanges')}
      onOpenChange={open => {
        if (!open) reset?.()
      }}
      data-testid={UnsavedChangesDialogSelectors.container}
      contentWrapper={{ className: 'flex-1' }}
      className="max-w-[35rem]"
      title={title ?? t('common.unsavedChanges')}
      titleProps={{
        className: 'text-[1.5rem] -mb-2 leading-[130%]'
      }}
      footerContent={
        <div className="flex justify-end gap-4 pt-6">
          <Button variant="outline" onClick={reset}>
            <span className="font-medium leading-[150%]">
              {cancelButtonLabel ?? t('common.stay')}
            </span>
          </Button>
          <Button
            variant="destructive"
            onClick={handleLeave}
            data-testid={LoginSettingsSelectors.leaveAnywayButton}
          >
            {confirmButtonLabel ?? t('common.leave')}
          </Button>
        </div>
      }
    >
      <Paragraph className="leading-[150%]">
        {message ?? t('common.unsavedChangesMessage')}
      </Paragraph>
    </Dialog>
  )
})
