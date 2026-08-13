import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import {
  Button,
  Dialog,
  LoadingAnimation,
  TextField
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { EMPTY_VALUE_DISPLAY } from '@/src/components/ui/DisplayValue'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface DeleteOrganizationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (organizationId: string) => void
  organizationId: string
  organizationName: string
  isLoading?: boolean
  hasError?: boolean
}

interface ModalHeaderProps {
  title: string
  description: string | ReactNode
  hasError?: boolean
  organizationName?: string
}

const ModalHeader = ({
  title,
  description,
  hasError,
  organizationName
}: ModalHeaderProps) => {
  const { t } = useTypedI18n()
  return (
    <>
      <div
        className="text-2xl font-semibold mb-6 -mt-4"
        data-testid-key={
          EhrConnectionRouteSelectors.deleteOrganizationModal.title
        }
      >
        {title}
      </div>

      {hasError ? (
        <div
          className="mb-4 rounded bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4"
          data-testid-key={
            EhrConnectionRouteSelectors.deleteOrganizationModal.errorMessage
          }
        >
          <div className="font-semibold mb-2">
            {t('routes.ehrConnection.deleteOrganization.failure.title')}
          </div>
          <div>
            {
              <TypedTrans
                i18nKey="routes.ehrConnection.deleteOrganization.failure.description"
                values={{ name: organizationName ?? EMPTY_VALUE_DISPLAY }}
              />
            }
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center mb-1">
          <div
            className="mb-4 rounded border-[#FED93D] bg-[#FFF6CE] dark:bg-[#554C1C] dark:border-[#D9B300] p-4"
            data-testid-key={
              EhrConnectionRouteSelectors.deleteOrganizationModal.description
            }
          >
            {description}
          </div>
        </div>
      )}
    </>
  )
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
  const { organizationFilterStore } = useStores()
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

  const handleConfirm = () => {
    if (
      confirmText.trim().toLowerCase() ===
      t(
        'routes.ehrConnection.deleteOrganization.confirm.delete'
      ).toLocaleLowerCase()
    ) {
      onConfirm(organizationId)
      setConfirmText('')
      setConfirmError(false)
    } else {
      setConfirmError(true)
    }
  }

  // Content for each step
  const renderStepContent = () => {
    switch (currentStep) {
      case 'prompt':
        return (
          <ModalHeader
            title={t('routes.ehrConnection.deleteOrganization.title')}
            description={
              <TypedTrans
                i18nKey="routes.ehrConnection.deleteOrganization.description"
                values={{ name: organizationName }}
              />
            }
            hasError={hasError}
            organizationName={organizationName}
          />
        )
      case 'confirm':
        return (
          <>
            <ModalHeader
              title={t('routes.ehrConnection.deleteOrganization.title')}
              description={
                <TypedTrans
                  i18nKey="routes.ehrConnection.deleteOrganization.confirm.description"
                  values={{ name: organizationName }}
                />
              }
              hasError={hasError}
              organizationName={organizationName}
            />

            <div className="flex flex-col gap-4">
              <div>
                {
                  <TypedTrans
                    i18nKey="routes.ehrConnection.deleteOrganization.confirm.label"
                    values={{
                      name: t(
                        'routes.ehrConnection.deleteOrganization.confirm.delete'
                      )
                    }}
                  />
                }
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
                placeholder={t(
                  'routes.ehrConnection.deleteOrganization.confirm.placeholder'
                )}
                isDisabled={isLoading}
                isInvalid={confirmError}
                errorMessage={
                  confirmError
                    ? t(
                        'routes.ehrConnection.deleteOrganization.confirm.validationError'
                      )
                    : undefined
                }
                autoComplete="off"
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal
                    .confirmTextField
                }
              />
            </div>
          </>
        )
      default:
        return null
    }
  }

  return (
    <Dialog
      data-component-name="DeleteOrganizationModalLegacy"
      data-file-path={organizationFilterStore.ui.debugFilePath(import.meta.url)}
      className="min-w-[560px] p-6 border-none text-sm"
      isOpen={isOpen}
      isDismissable={false}
      closeButton={false}
      modal={true}
      aria-label={t('routes.ehrConnection.deleteOrganization.title')}
      testIdKey={EhrConnectionRouteSelectors.deleteOrganizationModal.dialog}
    >
      {isLoading && (
        <LoadingAnimation
          block="parent"
          testIdKey={
            EhrConnectionRouteSelectors.deleteOrganizationModal.loadingAnimation
          }
        />
      )}
      <div className="flex flex-col gap-2 relative">
        <div className="flex flex-col">{renderStepContent()}</div>
        <div className="flex justify-end gap-2 mt-10">
          {currentStep === 'prompt' && (
            <>
              <Button
                variant="outline"
                isDisabled={isLoading}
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
                isDisabled={isLoading}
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
                isDisabled={confirmError || isLoading || !confirmText}
                aria-label={t('common.labels.deleteOrganization')}
                testIdKey={
                  EhrConnectionRouteSelectors.deleteOrganizationModal.buttons
                    .delete
                }
              >
                {t('common.labels.deleteOrganization')}
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  )
}
