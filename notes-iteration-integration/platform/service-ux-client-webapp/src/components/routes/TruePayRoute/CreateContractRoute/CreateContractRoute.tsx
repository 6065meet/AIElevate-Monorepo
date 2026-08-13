import { useParams } from '@tanstack/react-router'
import { Plus, Save } from 'lucide-react'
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
  const { toast } = useToast()
  const { t } = useTypedI18n()
  const { contractsCreateStore } = useStores()
  const params = useParams({ strict: false })
  const contractIdFromRoute = (params as { contractId?: string })?.contractId

  const title = t('routes.truePay.createContract.title')
  const description = t('routes.truePay.createContract.description')

  // Load existing contract if contractId is present in the route, or reset form if not
  useEffect(() => {
    if (contractIdFromRoute) {
      // Only load if the contract ID has changed
      if (contractIdFromRoute !== contractsCreateStore.contractIdFromRoute) {
        contractsCreateStore
          .loadExistingContract(contractIdFromRoute)
          .then(() => {
            // Show toast for error statuses after contract loads
            const contract = contractsCreateStore.loadedContract
            if (contract) {
              if (contract.status === 'uploading-error') {
                toast({
                  title: t('common.error'),
                  description: t(
                    'routes.truePay.createContract.errors.uploadingError'
                  ),
                  variant: 'destructive'
                })
              } else if (contract.status === 'processing-error') {
                toast({
                  title: t('common.error'),
                  description: t(
                    'routes.truePay.createContract.errors.processingError'
                  ),
                  variant: 'destructive'
                })
              }
            }
          })
          .catch(error => {
            toast({
              title: t('common.error'),
              description: t(
                'routes.truePay.createContract.errors.loadExistingContract'
              ),
              variant: 'destructive'
            })
            contractsCreateStore.logger.error(
              'Failed to load existing contract',
              { error, contractIdFromRoute }
            )
          })
      }
    } else {
      // No contract ID in route - reset form if it currently has a contract loaded
      if (contractsCreateStore.contractIdFromRoute !== null) {
        contractsCreateStore.resetForm()
      }
    }
  }, [contractIdFromRoute, contractsCreateStore, toast, t])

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
                iconBefore={
                  contractsCreateStore.contractIdFromRoute ? (
                    <Save size={16} />
                  ) : (
                    <Plus size={16} />
                  )
                }
                onPress={handleUploadContract(contractsCreateStore)}
                isDisabled={contractsCreateStore.isSubmitDisabled}
              >
                {contractsCreateStore.contractIdFromRoute
                  ? t('routes.truePay.createContract.actions.updateContract')
                  : t('routes.truePay.createContract.actions.createContract')}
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
