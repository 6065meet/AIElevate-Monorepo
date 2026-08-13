import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { Button } from '@/service-design-system'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  CREATE_CONTRACT_ROUTE_CLIENT_ID,
  handleCancelCreateContract,
  handleLeaveCreateContractRoute,
  handleSaveDraftContract
} from './CreateContractRoute.handlers'
import {
  ContractDetailsStep,
  DownloadContractTemplateStep,
  UploadCompletedContractStep
} from './Steps'
import { UploadingContractModal } from './UploadingContractModal'

export const CreateContractRoute = observer(() => {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { contractsCreateStore } = useStores()
  const fileUploaderRef = useRef<FileUploaderRef>(null)
  const { contractId } = useParams({ strict: false }) as { contractId?: string }

  // Load contract data if contractId is provided (update mode)
  useEffect(() => {
    if (contractId) {
      contractsCreateStore
        .loadContractForUpdate(contractId)
        .then(({ hadInvalidPayer, invalidOrgCount }) => {
          // Show toast if any invalid data was detected
          if (hadInvalidPayer && invalidOrgCount > 0) {
            toast({
              title: t('routes.truePay.createContract.toast.invalidData.title'),
              description: t(
                'routes.truePay.createContract.toast.invalidData.description',
                { count: invalidOrgCount }
              ),
              variant: 'destructive',
              testIdKey: 'contract-invalid-data'
            })
          } else if (hadInvalidPayer) {
            toast({
              title: t(
                'routes.truePay.createContract.toast.invalidPayer.title'
              ),
              description: t(
                'routes.truePay.createContract.toast.invalidPayer.description'
              ),
              variant: 'destructive',
              testIdKey: 'contract-invalid-payer'
            })
          } else if (invalidOrgCount > 0) {
            toast({
              title: t(
                'routes.truePay.createContract.toast.invalidOrganizations.title'
              ),
              description: t(
                'routes.truePay.createContract.toast.invalidOrganizations.description',
                { count: invalidOrgCount }
              ),
              variant: 'destructive',
              testIdKey: 'contract-invalid-organizations'
            })
          }
        })
    } else {
      // Reset store when entering create mode
      contractsCreateStore.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractId])

  // Throw loadError to error boundary
  useEffect(() => {
    if (contractsCreateStore.loadError) {
      throw contractsCreateStore.loadError
    }
  }, [contractsCreateStore.loadError])

  const title = t('routes.truePay.createContract.title')
  const description = t('routes.truePay.createContract.description')

  return (
    <Page
      breadcrumb={{ label: title, navigation: '/true-pay/create-contract' }}
    >
      <PageContent className="relative" id={CREATE_CONTRACT_ROUTE_CLIENT_ID}>
        <PageHeader title={title} instructions={description} className="mb-4" />
        <PageContentBody>
          <div className="flex flex-col max-w-[640px]">
            <ContractDetailsStep stepNumber={1} />
            <DownloadContractTemplateStep stepNumber={2} />
            <UploadCompletedContractStep stepNumber={3} ref={fileUploaderRef} />

            <div className="flex justify-between">
              <Button
                variant="outline"
                onPress={handleCancelCreateContract(contractsCreateStore)}
              >
                {t('routes.truePay.createContract.actions.cancel')}
              </Button>
              <Button
                variant="default"
                onPress={handleSaveDraftContract(
                  contractsCreateStore,
                  toast,
                  t
                )}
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
          onLeave={handleLeaveCreateContractRoute(contractsCreateStore)}
          title={t('routes.truePay.createContract.unsavedChanges.title')}
          message={t('routes.truePay.createContract.unsavedChanges.message')}
        />
        <UploadingContractModal />
      </PageContent>
    </Page>
  )
})
