import { useBlocker } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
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
  title?: ReactNode
  message?: ReactNode
  cancelButtonLabel?: ReactNode
  confirmButtonLabel?: ReactNode
}

export default observer(function UnsavedChangesDialog({
  hasUnsavedChanges,
  onLeave,
  shouldBlock,
  title,
  message,
  cancelButtonLabel,
  confirmButtonLabel
}: UnsavedChangesDialogProps) {
  const { t } = useTypedI18n()

  const { proceed, reset, status } = useBlocker({
    shouldBlockFn: shouldBlock || (() => hasUnsavedChanges),
    disabled: !(shouldBlock ? shouldBlock() : hasUnsavedChanges),
    withResolver: true
  })

  const handleLeave = () => {
    proceed?.()
    onLeave()
  }

  return (
    <Dialog
      isOpen={status === 'blocked'}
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
