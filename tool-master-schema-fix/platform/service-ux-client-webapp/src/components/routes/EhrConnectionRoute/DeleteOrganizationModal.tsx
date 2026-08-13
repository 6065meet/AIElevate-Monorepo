import type { KeyboardEvent } from 'react'
import { useEffect, useState } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import {
  Button,
  Dialog,
  EMPTY_VALUE_DISPLAY,
  LoadingSpinner,
  TextField
} from '@/service-design-system'
import { DeleteModalContent } from '@/src/components/common/DeleteConfirmationModal/DeleteModalContent'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardIcon } from '../../ui/StandardIcon.tsx'

const TRANS_BASE = 'routes.ehrConnection.2.deleteOrganization' as const
const TRANS_BASE_CONFIRM = `${TRANS_BASE}.confirm` as const

interface DeleteOrganizationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (organizationId: string) => void
  organizationId: string
  organizationName: string
  isLoading?: boolean
  hasError?: boolean
}

type StepType = 'prompt' | 'confirm'

export default function DeleteOrganizationModal({
  isOpen,
  onClose,
  onConfirm,
  organizationId,
  organizationName,
  isLoading = false,
  hasError
}: DeleteOrganizationModalProps) {
  const { t } = useTypedI18n()
  const { organizationsStore } = useStores()
  const [currentStep, setCurrentStep] = useState<StepType>('prompt')
  const [confirmText, setConfirmText] = useState('')
  const [confirmError, setConfirmError] = useState(false)

  // Reset form when modal is opened
  useEffect(() => {
    if (isOpen) {
      setCurrentStep('prompt')
      setConfirmText('')
      setConfirmError(false)
    }
  }, [isOpen])

  const handleClose = () => {
    onClose()
  }

  const handleNextStep = () => {
    setCurrentStep('confirm')
  }

  const confirmKeyword = t(`${TRANS_BASE_CONFIRM}.delete`)
  const deleteButtonLabel = t('common.labels.deleteOrganization')
  const isConfirmTextValid =
    confirmText.trim().toLowerCase() === confirmKeyword.toLowerCase()
  const isCancelDisabled = isLoading
  const isConfirmDisabled = isLoading || !isConfirmTextValid

  const handleConfirm = () => {
    if (isConfirmTextValid) {
      onConfirm(organizationId)
      setConfirmText('')
      setConfirmError(false)
    } else {
      setConfirmError(true)
    }
  }

  const handleConfirmTextKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isConfirmDisabled) {
      e.preventDefault()
      handleConfirm()
      return
    }

    if (e.key === 'Escape' && !isCancelDisabled) {
      e.preventDefault()
      e.stopPropagation()
      handleClose()
    }
  }

  return (
    <Dialog
      data-component-name="DeleteOrganizationModal"
      data-file-path={organizationsStore.ui.debugFilePath(import.meta.url)}
      className="min-w-[560px] p-6 border-none text-sm"
      isOpen={isOpen}
      isDismissable={false}
      closeButton={false}
      modal={true}
      onOpenChange={nextIsOpen => {
        if (!nextIsOpen && !isCancelDisabled) {
          handleClose()
        }
      }}
      aria-label={t(`${TRANS_BASE}.title`)}
      testIdKey={EhrConnectionRouteSelectors.deleteOrganizationModal.dialog}
    >
      {isLoading && (
        <LoadingSpinner
          block="parent"
          testIdKey={
            EhrConnectionRouteSelectors.deleteOrganizationModal.loadingAnimation
          }
        />
      )}
      <div className="flex flex-col gap-2 relative">
        <div
          className="text-2xl font-semibold mb-2"
          data-testid-key={
            EhrConnectionRouteSelectors.deleteOrganizationModal.title
          }
        >
          {t(`${TRANS_BASE}.title`)}
        </div>

        {currentStep === 'prompt' ? (
          <DeleteModalContent
            warningMessage={
              <TypedTrans
                i18nKey={`${TRANS_BASE}.description`}
                values={{ name: organizationName }}
              />
            }
            warningTestIdKey={
              EhrConnectionRouteSelectors.deleteOrganizationModal.description
            }
          />
        ) : (
          <>
            <DeleteModalContent
              warningMessage={
                <TypedTrans
                  i18nKey={`${TRANS_BASE_CONFIRM}.description`}
                  values={{ name: organizationName }}
                />
              }
              hasError={hasError}
              errorTitle={t(`${TRANS_BASE}.failure.title`)}
              errorMessage={
                <TypedTrans
                  i18nKey={`${TRANS_BASE}.failure.description`}
                  values={{ name: organizationName || EMPTY_VALUE_DISPLAY }}
                />
              }
              warningTestIdKey={
                EhrConnectionRouteSelectors.deleteOrganizationModal.description
              }
              errorAlertTestIdKey={
                EhrConnectionRouteSelectors.deleteOrganizationModal.errorMessage
              }
            />

            <div className="flex flex-col gap-4 mb-6">
              <div>
                <TypedTrans
                  i18nKey="common.deleteConfirmation.defaultConfirmLabel"
                  values={{
                    confirmText: confirmKeyword,
                    confirmButtonLabel: deleteButtonLabel
                  }}
                />
              </div>
              <TextField
                autoFocus
                id="confirm-delete"
                type="text"
                value={confirmText}
                onChange={value => {
                  setConfirmText(String(value))
                  setConfirmError(false)
                }}
                placeholder={t('common.deleteConfirmation.placeholder', {
                  confirmText: confirmKeyword
                })}
                isDisabled={isLoading}
                isInvalid={confirmError}
                errorMessage={
                  confirmError
                    ? t(`${TRANS_BASE_CONFIRM}.validationError`)
                    : undefined
                }
                onKeyDown={handleConfirmTextKeyDown}
                autoComplete="off"
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal
                    .confirmTextField
                }
              />
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 mt-10">
          {currentStep === 'prompt' && (
            <>
              <Button
                variant="outline"
                isDisabled={isCancelDisabled}
                onClick={handleClose}
                aria-label={t('common.labels.cancel')}
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal.buttons
                    .cancel
                }
              >
                {t('common.labels.cancel')}
              </Button>
              <Button
                autoFocus
                onClick={handleNextStep}
                isDisabled={isLoading}
                aria-label={t('common.labels.next')}
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal.buttons
                    .next
                }
              >
                {t('common.labels.next')}
              </Button>
            </>
          )}

          {currentStep === 'confirm' && (
            <>
              <Button
                variant="outline"
                isDisabled={isCancelDisabled}
                onClick={handleClose}
                aria-label={t('common.labels.cancel')}
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal.buttons
                    .cancel
                }
              >
                {t('common.labels.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirm}
                isDisabled={isConfirmDisabled}
                aria-label={t('common.labels.deleteOrganization')}
                iconBefore={<StandardIcon type="delete" />}
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal.buttons
                    .delete
                }
              >
                {deleteButtonLabel}
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  )
}
