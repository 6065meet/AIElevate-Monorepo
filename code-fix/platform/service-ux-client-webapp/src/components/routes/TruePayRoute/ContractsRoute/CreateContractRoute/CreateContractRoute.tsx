import { Button } from '@ailevate/design-system'
import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  ContractDetailsStep,
  DownloadContractTemplateStep,
  UploadCompletedContractStep
} from './Steps'

export const CreateContractRoute = observer(() => {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { contractsCreateStore, contractPayersStore } = useStores()
  const fileUploaderRef = useRef<FileUploaderRef>(null)

  // Load payers when component mounts
  useEffect(() => {
    contractPayersStore.load()
  }, [contractPayersStore])

  function handleCancel() {
    contractsCreateStore.reset()
    navigate({ to: '/true-pay/contracts' })
  }

  async function handleSaveDraft() {
    await contractsCreateStore.saveDraft()
    navigate({ to: '/true-pay/contracts' })
  }

  async function handlePublish() {
    // Validate that a file has been uploaded
    const isValid = fileUploaderRef.current?.validate()

    if (!isValid) {
      // Validation failed - error message is shown automatically
      return
    }

    await contractsCreateStore.publish()
    navigate({ to: '/true-pay/contracts' })
  }

  return (
    <PageContent className="relative">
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
