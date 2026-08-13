import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { Button, Dialog, Paragraph } from '@/service-design-system'
import { FileUploadProgress } from '@/src/components/ui/file-upload-progress'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const UploadingContractModal = observer(() => {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { contractsCreateStore } = useStores()

  const handleCancel = () => {
    contractsCreateStore.cancelUpload()
  }

  const handleGoToContract = () => {
    // Clear upload state to close the modal
    contractsCreateStore.clearUploadState()
    // Navigate back to contracts list after successful upload
    navigate({ to: '/true-pay/contracts' })
  }

  // Convert store's FileUploadProgress to component's FileUploadItem format
  const files = contractsCreateStore.uploadingFiles.map(fileProgress => ({
    fileName: fileProgress.file.name,
    progress: fileProgress.progress
  }))

  // Calculate total progress percentage for display
  const totalProgressPercent = Math.round(
    contractsCreateStore.uploadProgress * 100
  )

  const isComplete = contractsCreateStore.isUploadingComplete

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
            <Button variant="default" onPress={handleGoToContract}>
              {t(
                'routes.truePay.createContract.uploadingModal.goToContractButton'
              )}
            </Button>
          ) : (
            <Button variant="outline" onPress={handleCancel}>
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
