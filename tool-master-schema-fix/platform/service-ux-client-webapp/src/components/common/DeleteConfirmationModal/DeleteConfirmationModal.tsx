import { observer } from 'mobx-react-lite'
import { DeleteConfirmationModalSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Button,
  Dialog,
  LoadingSpinner,
  TextField
} from '@/service-design-system'
import type { DeleteConfirmationStore } from '@/src/stores/DeleteConfirmationStore'
import { StandardIcon } from '../../ui/StandardIcon'
import {
  handleClose,
  handleConfirm,
  handleConfirmTextChange,
  handleConfirmTextKeyDown,
  handleOpenChange
} from './DeleteConfirmationModal.handlers'
import { DeleteModalContent } from './DeleteModalContent'

export interface DeleteConfirmationModalProps {
  store: DeleteConfirmationStore
  /**
   * Optional test ID key for automated testing
   */
  testIdKey?: string
}
/**
 * Generic delete confirmation modal that can be used throughout the application.
 * Requires typing a confirmation word before deletion is allowed.
 *
 * Usage via the DeleteConfirmationStore:
 * ```tsx
 * deleteConfirmationStore.open({
 *   title: 'Delete Item?',
 *   description: 'This is permanent...',
 *   item: myItem,
 *   onConfirm: async (item) => { await deleteItem(item.id) }
 * })
 * ```
 */
export const DeleteConfirmationModal = observer(
  ({
    store,
    testIdKey = DeleteConfirmationModalSelectors.containerKey
  }: DeleteConfirmationModalProps) => {
    const {
      isOpen,
      config,
      isProcessing,
      hasError,
      errorTitle,
      errorMessage,
      confirmText,
      requiredConfirmText,
      isCancelButtonDisabled,
      isConfirmButtonDisabled,
      t
    } = store

    if (!config) return null

    const {
      title,
      description,
      warningMessage,
      confirmButtonLabel = t('common.labels.delete'),
      confirmButtonAriaLabel,
      cancelButtonLabel = t('common.labels.cancel'),
      cancelButtonAriaLabel
    } = config

    return (
      <Dialog
        className="min-w-[560px] p-6 border-none text-sm"
        isOpen={isOpen}
        isDismissable={false}
        closeButton={false}
        modal={true}
        onOpenChange={handleOpenChange(store)}
        testIdKey={testIdKey}
        title={title}
      >
        {isProcessing && (
          <LoadingSpinner
            block="parent"
            testIdKey={DeleteConfirmationModalSelectors.loadingKey}
          />
        )}
        <div className="flex flex-col gap-2 relative">
          <DeleteModalContent
            description={description}
            warningMessage={warningMessage}
            hasError={hasError}
            errorTitle={errorTitle}
            errorMessage={errorMessage}
            suppressConfirmationInput={config.suppressConfirmationInput}
          />

          {!config.suppressConfirmationInput && (
            <div className="flex flex-col gap-4 mb-6">
              <div data-testid={DeleteConfirmationModalSelectors.confirmLabel}>
                {config.confirmLabel}
              </div>
              <TextField
                autoFocus
                type="text"
                value={confirmText}
                onChange={handleConfirmTextChange(store)}
                onKeyDown={handleConfirmTextKeyDown(store)}
                placeholder={
                  config.placeholder ||
                  t('common.deleteConfirmation.placeholder', {
                    confirmText: requiredConfirmText
                  })
                }
                isDisabled={isProcessing}
                autoComplete="off"
                aria-label={t('common.labels.confirmDelete')}
                testIdKey={DeleteConfirmationModalSelectors.confirmTextFieldKey}
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              isDisabled={isCancelButtonDisabled}
              onClick={handleClose(store)}
              aria-label={cancelButtonAriaLabel}
              testIdKey={DeleteConfirmationModalSelectors.cancelButtonKey}
              {...config.cancelButtonProps}
            >
              {cancelButtonLabel}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm(store)}
              isDisabled={isConfirmButtonDisabled}
              aria-label={confirmButtonAriaLabel}
              testIdKey={DeleteConfirmationModalSelectors.confirmButtonKey}
              iconBefore={<StandardIcon type="delete" />}
              {...config.confirmButtonProps}
              autoFocus={config.suppressConfirmationInput}
            >
              {confirmButtonLabel}
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }
)
