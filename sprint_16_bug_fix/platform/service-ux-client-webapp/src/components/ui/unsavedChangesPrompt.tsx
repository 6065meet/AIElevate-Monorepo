import { Button, Dialog } from '@ailevate/design-system'
import { useBlocker } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface UnsavedChangesDialogProps {
  hasUnsavedChanges: boolean
  onLeave: () => void
  shouldBlock?: () => boolean
}

export default observer(function UnsavedChangesDialog({
  hasUnsavedChanges,
  onLeave,
  shouldBlock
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
      onDismiss={reset}
      data-testid="unsaved-changes-dialog"
    >
      <div className="text-sm">
        <div className="text-xl font-semibold -mt-4 mb-4">
          {t('common.unsavedChanges')}
        </div>
        <div>{t('common.unsavedChangesMessage')}</div>
        <div className="flex justify-end gap-2 pt-6">
          <Button variant="outline" onClick={reset}>
            {t('common.stay')}
          </Button>
          <Button
            variant="destructive"
            onClick={handleLeave}
            data-testid="button-leave-anyway"
          >
            {t('common.leave')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
})
