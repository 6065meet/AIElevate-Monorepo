import { observer } from 'mobx-react-lite'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader,
  Button,
  Dialog,
  Paragraph
} from '@/service-design-system'
import { FileUploadProgress } from '@/src/components/ui/file-upload-progress'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleCancelUpload,
  handleGoToContracts as handleGoToContract,
  handleRetryUpload
} from './UploadingContractModal.handlers'

export const UploadingContractModal = observer(() => {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { contractsCreateStore } = useStores()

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
      className="max-w-[35rem]"
      aria-labelledby="uploading-contract-title"
      title={contractsCreateStore.uploadModalTitle}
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
              >
                {t('routes.truePay.createContract.uploadingModal.closeButton')}
              </Button>
              <Button
                variant="default"
                onPress={handleRetryUpload(contractsCreateStore)}
              >
                {t('routes.truePay.createContract.uploadingModal.retryButton')}
              </Button>
            </>
          ) : isComplete ? (
            <Button
              variant="default"
              onPress={handleGoToContract(contractsCreateStore, toast)}
            >
              {t(
                'routes.truePay.createContract.uploadingModal.goToContractButton'
              )}
            </Button>
          ) : (
            <Button
              variant="outline"
              onPress={handleCancelUpload(contractsCreateStore)}
            >
              {t('routes.truePay.createContract.uploadingModal.cancelButton')}
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Error Alert */}
        {hasError && (
          <Alert variant="error">
            <AlertContent>
              <AlertHeader>
                {t('routes.truePay.createContract.uploadingModal.errorTitle')}
              </AlertHeader>
              <AlertDescription>
                {contractsCreateStore.uploadError?.message ??
                  t(
                    'routes.truePay.createContract.uploadingModal.errorDescription'
                  )}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {/* description */}
        {!hasError && (
          <Paragraph>
            {t('routes.truePay.createContract.uploadingModal.description')}
          </Paragraph>
        )}

        {/* File display with progress */}
        {!hasError && <FileUploadProgress files={files} />}
      </div>
    </Dialog>
  )
})
