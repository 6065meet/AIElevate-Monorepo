import { useEffect, useState } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, Dialog } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.ehrConnection.2.ehrNoteUpdates.prompt' as const

interface EhrNotesModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (action: 'enable' | 'disable') => void
  currentlyEnabled: boolean
  organizationName: string
}

export default function EhrNotesModal({
  isOpen,
  onClose,
  onConfirm,
  currentlyEnabled,
  organizationName
}: EhrNotesModalProps) {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  const [isLoading, setIsLoading] = useState(false)

  // Reset loading state when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsLoading(false)
    }
  }, [isOpen])

  const handleConfirm = () => {
    setIsLoading(true)
    const action = currentlyEnabled ? 'disable' : 'enable'
    onConfirm(action)
  }

  const handleClose = () => {
    if (!isLoading) {
      onClose()
    }
  }

  return (
    <Dialog
      data-component-name="EhrNotesModal"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
      className="min-w-[560px] p-6 border-none"
      title={t(`${TRANS_BASE}.title`, {
        action: currentlyEnabled
          ? t('common.labels.disable')
          : t('common.labels.enable')
      })}
      isOpen={isOpen}
      isDismissable={!isLoading}
      onOpenChange={open => {
        if (!open) handleClose()
      }}
      closeButton={false}
      modal={true}
      testIdKey={EhrConnectionRouteSelectors.ehrNotesModal.dialog}
    >
      <div
        className="text-sm flex flex-col gap-6 relative mt-1"
        data-testid-key={EhrConnectionRouteSelectors.ehrNotesModal.description}
      >
        {currentlyEnabled
          ? t(`${TRANS_BASE}.descriptionEnabled`)
          : t(`${TRANS_BASE}.descriptionDisabled`)}

        <div className="flex justify-end gap-2 mt-4">
          <Button
            variant="outline"
            onClick={handleClose}
            isDisabled={isLoading}
            aria-label={t('common.labels.cancel')}
            testIdKey={EhrConnectionRouteSelectors.ehrNotesModal.buttons.cancel}
          >
            {t('common.labels.cancel')}
          </Button>

          <Button
            variant={currentlyEnabled ? 'destructive' : 'default'}
            onClick={handleConfirm}
            isDisabled={isLoading}
            aria-label={t(`${TRANS_BASE}.buttonAria`, {
              action: currentlyEnabled
                ? t('common.labels.disable')
                : t('common.labels.enable')
            })}
            testIdKey={
              EhrConnectionRouteSelectors.ehrNotesModal.buttons.confirm
            }
          >
            {currentlyEnabled
              ? t(`${TRANS_BASE}.disable`)
              : t(`${TRANS_BASE}.enable`)}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
