import { Button } from '@ailevate/design-system'
import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useRef } from 'react'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import {
  ContractDetailsStep,
  DownloadContractTemplateStep,
  UploadCompletedContractStep
} from './Steps'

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

    await contractsCreateStore.saveDraft()
    navigate({ to: '/true-pay/contracts' })
  }

  async function handlePublish() {
    // Validate all required fields
    const isValid = contractsCreateStore.validate()

    // Validate file upload
    const isFileValid = fileUploaderRef.current?.validate()

    if (!isValid || !isFileValid) {
      // Validation errors are set and displayed automatically
      focusOnFirstInvalidControlInFormAfterDelay()
      return
    }

    await contractsCreateStore.publish()
    navigate({ to: '/true-pay/contracts' })
  }

  return (
    <PageContent className="relative" id={id}>
      <PageHeader
        title={t('routes.truePay.contracts.create.title')}
        instructions={t('routes.truePay.contracts.create.description')}
        rightSlot={
          <Button onPress={handlePublish}>
            {t('routes.truePay.contracts.create.actions.publish')}
          </Button>
        }
        className="mb-4"
      />
      <PageContentBody>
        <div className="flex flex-col max-w-[640px]">
          <ContractDetailsStep stepNumber={1} />
          <DownloadContractTemplateStep stepNumber={2} />
          <UploadCompletedContractStep stepNumber={3} ref={fileUploaderRef} />

          <div className="flex justify-between">
            <Button variant="outline" onPress={handleCancel}>
              {t('routes.truePay.contracts.create.actions.cancel')}
            </Button>
            <Button
              variant="outline"
              subVariant="primary"
              onPress={handleSaveDraft}
            >
              {t('routes.truePay.contracts.create.actions.saveDraftAndExit')}
            </Button>
          </div>
        </div>
      </PageContentBody>
    </PageContent>
  )
})
