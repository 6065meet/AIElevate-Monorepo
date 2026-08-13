import { useNavigate, useParams } from '@tanstack/react-router'
import { Plus, Save } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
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
  const navigate = useNavigate()
  const hasCheckedInitialStatus = useRef(false)
  const hasShownErrorToast = useRef(false)

  const title = t('routes.truePay.createContract.title')
  const description = t('routes.truePay.createContract.description')

  // Load existing contract if contractId is present in the route, or reset form if not
  useEffect(() => {
    if (contractIdFromRoute) {
      // Only load if the contract ID has changed
      if (contractIdFromRoute !== contractsCreateStore.contractIdFromRoute) {
        // Reset refs when loading a new contract
        hasCheckedInitialStatus.current = false
        hasShownErrorToast.current = false

        contractsCreateStore
          .loadExistingContract(contractIdFromRoute)
          .then(() => {
            contractsCreateStore.showErrorToastIfNeeded()
            hasShownErrorToast.current = true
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
        // Reset refs when clearing the contract
        hasCheckedInitialStatus.current = false
        hasShownErrorToast.current = false
      }
    }
  }, [contractIdFromRoute, contractsCreateStore, toast, t])

  // Show error toast on initial load if contract has error status
  useEffect(() => {
    if (
      contractIdFromRoute &&
      contractsCreateStore.loadedContract &&
      !contractsCreateStore.isLoadingExistingContract &&
      !hasShownErrorToast.current
    ) {
      contractsCreateStore.showErrorToastIfNeeded()
      hasShownErrorToast.current = true
    }
  }, [
    contractIdFromRoute,
    contractsCreateStore.loadedContract,
    contractsCreateStore.isLoadingExistingContract,
    contractsCreateStore
  ])

  // Redirect to contract details if status is not allowed for this route
  useEffect(() => {
    // Only check on initial load to avoid redirecting during status updates
    if (hasCheckedInitialStatus.current) {
      return
    }

    // Don't redirect if we're in the middle of an upload process
    if (contractsCreateStore.isUploading) {
      return
    }

    // Don't redirect if data is still loading to prevent using stale cached data
    if (contractsCreateStore.isLoadingExistingContract) {
      return
    }

    if (contractIdFromRoute && contractsCreateStore.shouldRedirectToDetails) {
      hasCheckedInitialStatus.current = true
      // Clear unsaved changes to prevent the "Leave Contract Creation" modal from appearing
      contractsCreateStore.discardUnsavedChanges()
      navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
        params: { contractId: contractIdFromRoute },
        replace: true
      })
    } else if (contractIdFromRoute && contractsCreateStore.loadedContract) {
      // Mark as checked if we have a loaded contract but don't need to redirect
      hasCheckedInitialStatus.current = true
    }
  }, [
    contractIdFromRoute,
    contractsCreateStore.shouldRedirectToDetails,
    contractsCreateStore.loadedContract,
    contractsCreateStore.isUploading,
    contractsCreateStore.isLoadingExistingContract,
    contractsCreateStore,
    navigate
  ])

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
          hasUnsavedChanges={
            hasCheckedInitialStatus.current &&
            contractsCreateStore.hasUnsavedChanges
          }
          onLeave={handleLeaveCreateContractRoute(contractsCreateStore)}
          title={t('routes.truePay.createContract.unsavedChanges.title')}
          message={t('routes.truePay.createContract.unsavedChanges.message')}
        />
        <UploadingContractModal />
      </PageContent>
    </Page>
  )
})
