import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  DefaultError,
  Dialog,
  Paragraph
} from '@/service-design-system'
import { FileUploadProgress } from '@/src/components/ui/file-upload-progress'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleCancelUpload,
  handleGoToContracts as handleGoToContract,
  handleRetryUpload
} from './UploadingContractModal.handlers'

const TRANS_BASE = 'routes.truePay.createContract.uploadingModal' as const
const CREATE_CONTRACT_ROUTE_SELECTORS =
  TestSelectors.pages.CreateContractRouteSelectors
const DIALOG_SELECTOR = TestSelectors.components.DialogSelectors

export const UploadingContractModal = observer(() => {
  const { t } = useTypedI18n()
  const { contractsCreateStore } = useStores()
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()

  // Create file list from selected files
  const files = contractsCreateStore.selectedFiles.map(file => ({
    fileName: file.name,
    progress: contractsCreateStore.uploadProgress
  }))

  // Calculate total progress percentage for display
  const totalProgressPercent = Math.round(
    contractsCreateStore.uploadProgress * 100
  )

  const isComplete = contractsCreateStore.isUploadComplete
  const hasError = contractsCreateStore.uploadError !== null

  return (
    <Dialog
      isOpen={contractsCreateStore.isUploading}
      isDismissable={false}
      closeButton={false}
      modal={true}
      testIdKey={CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.containerKey}
      className="max-w-[35rem]"
      aria-labelledby="uploading-contract-title"
      title={
        <span
          data-testid={DIALOG_SELECTOR.title}
          data-testid-key={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.titleKey
          }
        >
          {contractsCreateStore.uploadModalTitle}
        </span>
      }
      titleProps={{
        className:
          'text-center text-[1.5rem] font-semibold leading-[130%] tracking-[-0.009rem]'
      }}
      footerContent={
        <div className="flex justify-end gap-2">
          {hasError ? (
            <>
              <Button
                variant="outline"
                onPress={handleCancelUpload(contractsCreateStore)}
                testIdKey={
                  CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.closeButtonKey
                }
              >
                {t(`${TRANS_BASE}.closeButton`)}
              </Button>
              <Button
                variant="default"
                onPress={handleRetryUpload(contractsCreateStore)}
                testIdKey={
                  CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.retryButtonKey
                }
              >
                {t(`${TRANS_BASE}.retryButton`)}
              </Button>
            </>
          ) : isComplete ? (
            <Button
              variant="default"
              onPress={handleGoToContract(contractsCreateStore)}
              testIdKey={
                CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal
                  .goToContractButtonKey
              }
            >
              {t(`${TRANS_BASE}.goToContractButton`)}
            </Button>
          ) : undefined}
        </div>
      }
    >
      <div className="flex flex-col gap-6 max-h-[60vh] overflow-y-auto">
        {/* Error Alert */}
        {hasError && contractsCreateStore.uploadError && (
          <div
            data-testid={
              CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.errorMessage
            }
            data-testid-key={
              CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.errorMessageKey
            }
          >
            <DefaultError
              error={contractsCreateStore.uploadError}
              className="p-0"
              showDetails={isAdmin}
            />
          </div>
        )}

        {/* description */}
        {!hasError && (
          <Paragraph
            variant="caption"
            testIdKey={
              CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.descriptionKey
            }
          >
            {t(`${TRANS_BASE}.description`)}
          </Paragraph>
        )}

        {/* File display with progress */}
        {!hasError && (
          <div
            data-testid={
              CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.progress
            }
            data-testid-key={
              CREATE_CONTRACT_ROUTE_SELECTORS.uploadingModal.progressKey
            }
          >
            <FileUploadProgress files={files} />
          </div>
        )}
      </div>
    </Dialog>
  )
})
