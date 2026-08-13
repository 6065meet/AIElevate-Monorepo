import { observer } from 'mobx-react-lite'
import { Button, Dialog, Paragraph } from '@/service-design-system'
import { FileUploadProgress } from '@/src/components/ui/file-upload-progress'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleCancelUpload,
  handleGoToContracts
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

  return (
    <Dialog
      isOpen={contractsCreateStore.isUploading}
      isDismissable={false}
      closeButton={false}
      modal={true}
      className="max-w-[35rem]"
      aria-labelledby="uploading-contract-title"
      title={
        isComplete
          ? t('routes.truePay.createContract.uploadingModal.completedTitle')
          : t('routes.truePay.createContract.uploadingModal.title')
      }
      titleProps={{
        className:
          'text-center text-[1.5rem] font-semibold leading-[130%] tracking-[-0.009rem]'
      }}
      footerContent={
        <div className="flex justify-end">
          {isComplete ? (
            <Button
              variant="default"
              onPress={handleGoToContracts(contractsCreateStore, toast)}
            >
              {t(
                'routes.truePay.createContract.uploadingModal.goToContractsButton'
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
        {/* description */}
        <Paragraph>
          {isComplete
            ? t(
                'routes.truePay.createContract.uploadingModal.completedDescription'
              )
            : t('routes.truePay.createContract.uploadingModal.description')}
        </Paragraph>

        {/* File display with progress */}
        <FileUploadProgress
          files={files}
          progressLabel={t(
            'routes.truePay.createContract.uploadingModal.progressLabel',
            { progress: totalProgressPercent }
          )}
        />
      </div>
    </Dialog>
  )
})
