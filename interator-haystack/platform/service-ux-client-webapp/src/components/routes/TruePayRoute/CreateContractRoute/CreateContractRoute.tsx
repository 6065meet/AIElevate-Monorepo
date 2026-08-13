import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { Button } from '@/service-design-system'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import {
  CREATE_CONTRACT_ROUTE_CLIENT_ID,
  handleCancelCreateContract,
  handleLeaveCreateContractRoute,
  handleUploadContract
} from './CreateContractRoute.handlers'
import { ContractDetailsStep, UploadStandardChargesStep } from './Steps'
import { UploadingContractModal } from './UploadingContractModal'

export const CreateContractRoute = observer(() => {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { contractsCreateStore } = useStores()

  const title = t('routes.truePay.createContract.title')
  const description = t('routes.truePay.createContract.description')

  // Show toast error when data is loaded but unavailable
  useEffect(() => {
    if (
      !contractsCreateStore.isDataLoading &&
      !contractsCreateStore.hasRequiredDataAvailable
    ) {
      const missingData: string[] = []
      if (!contractsCreateStore.hasPayersAvailable) {
        missingData.push(
          t('routes.truePay.createContract.contractDetails.noPayersAvailable')
        )
      }
      if (!contractsCreateStore.hasOrganizationsAvailable) {
        missingData.push(
          t(
            'routes.truePay.createContract.contractDetails.noOrganizationsAvailable'
          )
        )
      }

      if (missingData.length > 0) {
        toast({
          title: t('common.error'),
          description: missingData.join(' '),
          variant: 'destructive'
        })
      }
    }
  }, [
    contractsCreateStore.isDataLoading,
    contractsCreateStore.hasRequiredDataAvailable,
    contractsCreateStore.hasPayersAvailable,
    contractsCreateStore.hasOrganizationsAvailable,
    t,
    toast
  ])

  return (
    <Page
      breadcrumb={{ label: title, navigation: ROUTES.TRUE_PAY_CREATE_CONTRACT }}
    >
      <PageContent className="relative" id={CREATE_CONTRACT_ROUTE_CLIENT_ID}>
        <PageHeader title={title} instructions={description} className="mb-4" />
        <PageContentBody>
          <div className="flex flex-col max-w-[38rem]">
            <ContractDetailsStep />
            <UploadStandardChargesStep />
            <div className="flex justify-between">
              <Button
                variant="outline"
                onPress={handleCancelCreateContract(contractsCreateStore)}
              >
                {t('routes.truePay.createContract.actions.cancel')}
              </Button>
              <Button
                variant="default"
                iconBefore={<Plus size={16} />}
                onPress={handleUploadContract(contractsCreateStore, toast, t)}
                isDisabled={contractsCreateStore.isSubmitDisabled}
              >
                {t('routes.truePay.createContract.actions.createContract')}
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
