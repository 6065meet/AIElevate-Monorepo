import { AuthStatusRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, Dialog } from '@/service-design-system'

interface AuthMethodConfirmDialogProps {
  isOpen: boolean
  pendingAction: 'enable' | 'disable' | null
  cardName: string
  t: (key: string, options?: Record<string, string | number>) => string
  onCancel: () => void
  onConfirm: () => void
}

export const AuthMethodConfirmDialog: React.FC<
  AuthMethodConfirmDialogProps
> = ({ isOpen, pendingAction, cardName, t, onCancel, onConfirm }) => {
  if (pendingAction !== 'disable') return null

  return (
    <Dialog
      isOpen={isOpen}
      isDismissable={true}
      closeButton={false}
      modal={true}
      aria-label={t('routes.config.status.confirmDialog.disableTitle', {
        method: cardName
      })}
      onOpenChange={open => {
        if (!open) onCancel()
      }}
      data-testid={AuthStatusRouteSelectors.confirmDialog.container}
    >
      <div className="text-sm">
        <div
          className="text-xl font-semibold -mt-4 mb-4"
          data-testid={AuthStatusRouteSelectors.confirmDialog.title}
        >
          {t('routes.config.status.confirmDialog.disableTitle', {
            method: cardName
          })}
        </div>
        <div data-testid={AuthStatusRouteSelectors.confirmDialog.description}>
          {t('routes.config.status.confirmDialog.disableDescription')}
        </div>
        <div className="flex justify-end gap-2 pt-6">
          <Button
            variant="outline"
            onClick={onCancel}
            data-testid={AuthStatusRouteSelectors.confirmDialog.cancelButton}
          >
            {t('routes.config.status.confirmDialog.cancelLabel')}
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            data-testid={AuthStatusRouteSelectors.confirmDialog.confirmButton}
          >
            {t('routes.config.status.confirmDialog.disableLabel')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
