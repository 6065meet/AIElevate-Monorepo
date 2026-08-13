import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useRef } from 'react'
import { Button } from '@/service-design-system'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import {
  ContractDetailsStep,
  DownloadContractTemplateStep,
  UploadCompletedContractStep
} from './Steps'
import { UploadingContractModal } from './UploadingContractModal'

export const CreateContractRoute = observer(() => {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { contractsCreateStore } = useStores()
  const fileUploaderRef = useRef<FileUploaderRef>(null)
  const id = 'create-contract-route'

  function handleCancel() {
    contractsCreateStore.reset()
    navigate({ to: '/true-pay/contracts' })
  }

  function handleLeave() {
    contractsCreateStore.discardUnsavedChanges()
  }

  function focusOnFirstInvalidControlInFormAfterDelay() {
    setTimeout(() => {
      focusOnFirstInvalidControl(`#${id}`)
    }, 100)
  }

  async function handleSaveDraft() {
    // Validate all required fields for draft
    const isValid = contractsCreateStore.validate()

    if (!isValid) {
      // Validation errors are set in the store and will be displayed
      focusOnFirstInvalidControlInFormAfterDelay()
      return
    }

    // Save and get whether files were uploaded
    const hadFilesToUpload = await contractsCreateStore.saveDraft()

    // Only navigate immediately if no files were uploaded
    // If files were uploaded, the modal will be shown and navigation happens after
    if (!hadFilesToUpload) {
      navigate({ to: '/true-pay/contracts' })
    }
  }

  return (
    <PageContent className="relative" id={id}>
      <PageHeader
        title={t('routes.truePay.createContract.title')}
        instructions={t('routes.truePay.createContract.description')}
        className="mb-4"
      />
      <PageContentBody>
        <div className="flex flex-col max-w-[640px]">
          <ContractDetailsStep stepNumber={1} />
          <DownloadContractTemplateStep stepNumber={2} />
          <UploadCompletedContractStep stepNumber={3} ref={fileUploaderRef} />

          <div className="flex justify-between">
            <Button variant="outline" onPress={handleCancel}>
              {t('routes.truePay.createContract.actions.cancel')}
            </Button>
            <Button
              variant="default"
              onPress={handleSaveDraft}
              isDisabled={contractsCreateStore.isSubmitDisabled}
            >
              {contractsCreateStore.selectedFiles.length > 0
                ? t(
                    'routes.truePay.createContract.actions.saveAndUploadContract'
                  )
                : t('routes.truePay.createContract.actions.saveContract')}
            </Button>
          </div>
        </div>
      </PageContentBody>

      <UnsavedChangesPrompt
        hasUnsavedChanges={contractsCreateStore.hasUnsavedChanges}
        onLeave={handleLeave}
        title={t('routes.truePay.createContract.unsavedChanges.title')}
        message={t('routes.truePay.createContract.unsavedChanges.message')}
      />
      <UploadingContractModal />
    </PageContent>
  )
})
