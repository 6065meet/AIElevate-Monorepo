import { useNavigate, useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  CREATE_CONTRACT_ROUTE_CLIENT_ID,
  handleCancelCreateContract,
  handleLeaveCreateContractRoute,
  handleUploadContract,
  shouldEnableCreateContractUnsavedChangesPrompt,
  shouldSuppressCreateContractUnsavedChangesPrompt
} from './CreateContractRoute.handlers'
import { ContractDetailsStep, UploadStandardChargesStep } from './Steps'
import { UploadingContractModal } from './UploadingContractModal'

const TRANS_BASE = 'routes.truePay.createContract' as const
const TRANS_BASE_ERRORS = `${TRANS_BASE}.errors` as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.actions` as const
const TRANS_BASE_DETAILS = `${TRANS_BASE}.contractDetails` as const
const TRANS_BASE_UNSAVED = `${TRANS_BASE}.unsavedChanges` as const
const CREATE_CONTRACT_ROUTE_SELECTORS =
  TestSelectors.pages.CreateContractRouteSelectors
const PAGE_TITLE_SELECTOR =
  TestSelectors.components.TypographySelectors.pageTitle
const PAGE_INSTRUCTIONS_SELECTOR =
  TestSelectors.webapp.PageInstructionsSelectors

export const CreateContractRoute = observer(() => {
  const { toast } = useToast()
  const { t } = useTypedI18n()
  const { contractsCreateStore } = useStores()
  const params = useParams({ strict: false })
  const contractIdFromRoute = params.contractId
  const navigate = useNavigate()
  const hasCheckedInitialStatus = useRef(false)

  const title = t(`${TRANS_BASE}.title`)
  const description = t(`${TRANS_BASE}.description`)
  const shouldProtectUnsavedChanges =
    shouldEnableCreateContractUnsavedChangesPrompt(contractIdFromRoute) ||
    hasCheckedInitialStatus.current
  const shouldSuppressUnsavedChangesPrompt =
    shouldSuppressCreateContractUnsavedChangesPrompt(
      contractsCreateStore.isUploading,
      contractsCreateStore.isUploadComplete,
      contractsCreateStore.uploadError !== null
    )

  // Load existing contract if contractId is present in the route, or reset form if not
  useEffect(() => {
    if (contractIdFromRoute) {
      // Only load if the contract ID has changed
      if (contractIdFromRoute !== contractsCreateStore.contractIdFromRoute) {
        // Reset refs when loading a new contract
        hasCheckedInitialStatus.current = false

        contractsCreateStore
          .loadExistingContract(contractIdFromRoute)
          .then(() => {
            contractsCreateStore.showErrorToastIfNeeded()
          })
          .catch(error => {
            toast({
              title: t('common.error'),
              description: t(`${TRANS_BASE_ERRORS}.loadExistingContract`),
              variant: 'destructive'
            })
            contractsCreateStore.logger.error(
              'Failed to load existing contract',
              { error, contractIdFromRoute }
            )
          })
      }
    } else {
      // No contract ID in route - full reset if it currently has a contract loaded
      // Use reset() (not resetForm()) to also clear upload state, preventing stale
      // uploadedContractId from a previous contract leaking into the next upload.
      if (contractsCreateStore.contractIdFromRoute !== null) {
        contractsCreateStore.reset()
        // Reset ref when clearing the contract
        hasCheckedInitialStatus.current = false
      }
    }
  }, [contractIdFromRoute, contractsCreateStore, toast, t])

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
        to: '/true-pay/contract-details/$contractId',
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
      if (!contractsCreateStore.hasOrganizationsAvailable) {
        missingData.push(t(`${TRANS_BASE_DETAILS}.noOrganizationsAvailable`))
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
    contractsCreateStore.hasOrganizationsAvailable,
    t,
    toast
  ])

  return (
    <Page
      breadcrumb={{ label: title, navigation: '/true-pay/create-contract' }}
    >
      <PageContent
        className="relative"
        id={CREATE_CONTRACT_ROUTE_CLIENT_ID}
        testIdKey={CREATE_CONTRACT_ROUTE_SELECTORS.containerKey}
      >
        <PageHeader
          title={
            <span
              data-testid={PAGE_TITLE_SELECTOR.root}
              data-testid-key={CREATE_CONTRACT_ROUTE_SELECTORS.header.titleKey}
            >
              {title}
            </span>
          }
          instructions={
            <span
              data-testid={PAGE_INSTRUCTIONS_SELECTOR.container}
              data-testid-key={
                CREATE_CONTRACT_ROUTE_SELECTORS.header.descriptionKey
              }
            >
              {description}
            </span>
          }
          className="mb-4"
        />
        <PageContentBody>
          <div className="flex flex-col max-w-[38rem]">
            <ContractDetailsStep />
            <UploadStandardChargesStep />
            <div className="flex justify-between">
              <Button
                variant="outline"
                onPress={handleCancelCreateContract(contractsCreateStore)}
                testIdKey={
                  CREATE_CONTRACT_ROUTE_SELECTORS.actions.cancelButtonKey
                }
              >
                {t(`${TRANS_BASE_ACTIONS}.cancel`)}
              </Button>
              <Button
                variant="default"
                iconBefore={
                  contractsCreateStore.contractIdFromRoute ? (
                    <StandardIcon type="save" />
                  ) : (
                    <StandardIcon type="create" />
                  )
                }
                onPress={handleUploadContract(contractsCreateStore)}
                isDisabled={contractsCreateStore.isSubmitDisabled}
                testIdKey={
                  CREATE_CONTRACT_ROUTE_SELECTORS.actions.uploadButtonKey
                }
              >
                {contractsCreateStore.contractIdFromRoute
                  ? t(`${TRANS_BASE_ACTIONS}.updateContract`)
                  : t(`${TRANS_BASE_ACTIONS}.createContract`)}
              </Button>
            </div>
          </div>
        </PageContentBody>

        <UnsavedChangesPrompt
          hasUnsavedChanges={
            shouldProtectUnsavedChanges &&
            contractsCreateStore.hasUnsavedChanges
          }
          suppressPrompt={shouldSuppressUnsavedChangesPrompt}
          onLeave={handleLeaveCreateContractRoute(contractsCreateStore)}
          title={t(`${TRANS_BASE_UNSAVED}.title`)}
          message={t(`${TRANS_BASE_UNSAVED}.message`)}
        />
        <UploadingContractModal />
      </PageContent>
    </Page>
  )
})
