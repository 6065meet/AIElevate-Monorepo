import { useEffect, useState } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, Dialog } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface EhrNotesModalLegacyProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (action: 'enable' | 'disable') => void
  currentlyEnabled: boolean
  organizationName: string
}

export default function EhrNotesModalLegacy({
  isOpen,
  onClose,
  onConfirm,
  currentlyEnabled,
  organizationName
}: EhrNotesModalLegacyProps) {
  const { t } = useTypedI18n()
  const { ehrConnectionStoreLegacy } = useStores()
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
      data-component-name="EhrNotesModalLegacy"
      data-file-path={ehrConnectionStoreLegacy.ui.debugFilePath(
        import.meta.url
      )}
      className="min-w-[560px] p-6 border-none"
      title={t('routes.ehrConnection.ehrNoteUpdates.prompt.title', {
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
          ? t('routes.ehrConnection.ehrNoteUpdates.prompt.descriptionEnabled')
          : t('routes.ehrConnection.ehrNoteUpdates.prompt.descriptionDisabled')}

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
            aria-label={t(
              'routes.ehrConnection.ehrNoteUpdates.prompt.buttonAria',
              {
                action: currentlyEnabled
                  ? t('common.labels.disable')
                  : t('common.labels.enable')
              }
            )}
            testIdKey={
              EhrConnectionRouteSelectors.ehrNotesModal.buttons.confirm
            }
          >
            {currentlyEnabled
              ? t('routes.ehrConnection.ehrNoteUpdates.prompt.disable')
              : t('routes.ehrConnection.ehrNoteUpdates.prompt.enable')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
