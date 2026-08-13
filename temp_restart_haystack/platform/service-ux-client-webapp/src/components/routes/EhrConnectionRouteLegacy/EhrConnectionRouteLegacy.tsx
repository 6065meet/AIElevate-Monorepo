import { useQueryClient } from '@tanstack/react-query'
import { useMatches, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, LoadingAnimation, Skeleton } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { ROUTES } from '@/src/config/routeConstants.ts'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useDeleteOrganizationMutation } from '@/src/queries/useDeleteOrganizationMutation'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { usePostOrganizationEhrNoteToggleMutation } from '@/src/queries/usePostOrganizationEhrNoteToggleMutation'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
import Page from '../../ui/Page.tsx'
import { StandardIcon } from '../../ui/StandardIcon.tsx'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager.tsx'
import DeleteOrganizationModal from './DeleteOrganizationModalLegacy.tsx'
import EditOrganizationModal from './EditOrganizationModalLegacy.tsx'
import { createColumnDefinitions } from './EhrConnectionColumnDefinitionsLegacy.tsx'
import {
  handleCloseDeleteModal,
  handleCloseEhrNotesModal,
  handleCloseOrganizationModal,
  handleDeleteOrganization,
  handleEhrNotesConfirm,
  handleHasUnsavedChanges,
  handleOpenCreateModal,
  handleRouteBasedModalManagement,
  handleRowClick,
  handleSaveStep,
  handleSubmit,
  handleValidateStep
} from './EhrConnectionRoute.handlers.Legacy.tsx'
import EhrNotesModalLegacy from './ToggleEhrNotesPromptLegacy.tsx'

export default observer(function EhrConnectionRoute(
  props: OnboardingStepProps
) {
  const { t } = useTypedI18n()
  const { isOnboarding = false, currentStep } = props
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { ehrConnectionStoreLegacy, organizationsStore } = useStores()
  const matches = useMatches()
  const urlState = useSearch({
    from: ROUTES.EHR_CONNECTION
  })
  // Modal and processing state is now managed in the store
  const isOrganizationModalOpen =
    ehrConnectionStoreLegacy.isOrganizationModalOpen
  const isDeleteModalOpen = ehrConnectionStoreLegacy.isDeleteModalOpen
  const isEhrNotesModalOpen = ehrConnectionStoreLegacy.isEhrNotesModalOpen
  const selectedOrganization = ehrConnectionStoreLegacy.selectedOrganization
  const isProcessing = ehrConnectionStoreLegacy.isProcessing
  const hasDeleteError = ehrConnectionStoreLegacy.hasDeleteError
  const rowData = ehrConnectionStoreLegacy.rowData

  // Initialize the delete organization mutation
  const deleteOrganizationMutation = useDeleteOrganizationMutation()

  // Initialize organizationsStore if not already initialized
  // This is especially important in onboarding mode where the store
  // isn't initialized globally in InitData.tsx
  // The init() method is idempotent and will only run once
  useEffect(() => {
    organizationsStore.init()
  }, [])

  // Handle route-based modal opening (when not in onboarding mode)
  useEffect(() => {
    handleRouteBasedModalManagement(
      ehrConnectionStoreLegacy,
      matches,
      isOnboarding
    )
  }, [matches, isOnboarding, ehrConnectionStoreLegacy, rowData])

  // Fetch EHR vendor data using the query hook
  const {
    data: ehrVendorData,
    isLoading: isEhrVendorLoading,
    error: ehrVendorError,
    isError: isEhrVendorError
  } = useGetEhrVendorDataQuery({})

  useEffect(() => {
    if (isEhrVendorError) {
      ehrConnectionStoreLegacy.logger.error(
        'Error fetching EHR vendor data:',
        ehrVendorError
      )
    }
  }, [
    ehrVendorData,
    isEhrVendorError,
    ehrVendorError,
    ehrConnectionStoreLegacy
  ])

  // Handle data updates
  useEffect(() => {
    if (organizationsStore.organizationsDataError) {
      ehrConnectionStoreLegacy.logger.error(
        'Error fetching organization data:',
        organizationsStore.organizationsDataError
      )
    }

    if (ehrVendorData) {
      ehrConnectionStoreLegacy.setEhrVendorData(ehrVendorData)
    }

    if (organizationsStore.allOrganizations !== null && ehrVendorData) {
      const mappedData = ehrConnectionStoreLegacy.mapOrganizationDataToRows(
        organizationsStore.allOrganizations
      )
      ehrConnectionStoreLegacy.setClientSideRowData(mappedData)
    }
  }, [
    organizationsStore.allOrganizations,
    organizationsStore.organizationsDataError,
    ehrVendorData,
    ehrConnectionStoreLegacy
  ])

  // Initialize mutations
  const ehrNoteToggleMutation = usePostOrganizationEhrNoteToggleMutation()

  // Throw query errors to be caught by error boundaries
  if (organizationsStore.organizationsDataError || ehrVendorError) {
    throw organizationsStore.organizationsDataError || ehrVendorError
  }

  return (
    <Page
      data-component-name="EhrConnectionRouteLegacy"
      data-file-path={ehrConnectionStoreLegacy.ui.debugFilePath(
        import.meta.url
      )}
      breadcrumb={
        !isOnboarding
          ? {
              label: t('routes.ehrConnection.title'),
              navigation: ROUTES.EHR_CONNECTION
            }
          : undefined
      }
    >
      <PageContent
        className="gap-4 h-full"
        testIdKey={EhrConnectionRouteSelectors.container}
      >
        {isOnboarding && (
          <title>
            {t('routes.onboarding.documentTitleFormat', {
              stepTitle: t('routes.ehrConnection.title')
            })}
          </title>
        )}
        <div className="flex justify-between">
          {/* Header */}
          <PageHeader
            title={t('routes.ehrConnection.documentTitle')}
            instructions={t('routes.ehrConnection.description')}
            testIdKey={EhrConnectionRouteSelectors.pageHeader}
          />
        </div>

        {/* Content */}
        {isEhrVendorLoading ? (
          <LoadingAnimation
            block="parent"
            testIdKey={EhrConnectionRouteSelectors.loading}
          />
        ) : (
          <div className="rounded-lg flex flex-col flex-1 screen:overflow-auto mb-8 screen:p-4 bg-white dark:bg-[#3A3A3A] dark:text-[#F5F5F5]">
            {/* Table */}
            <DataGrid
              store={ehrConnectionStoreLegacy}
              createColumnDefinitions={t =>
                createColumnDefinitions(
                  t,
                  ehrConnectionStoreLegacy,
                  isOnboarding
                )
              }
              onRowClicked={handleRowClick(
                ehrConnectionStoreLegacy,
                isOnboarding
              )}
              customActions={
                organizationsStore.hasLoaded ? (
                  <Button
                    variant="outline"
                    subVariant="primary"
                    iconBefore={<StandardIcon type="create" />}
                    testIdKey={
                      EhrConnectionRouteSelectors.createOrganizationButton
                    }
                    onClick={handleOpenCreateModal(
                      ehrConnectionStoreLegacy,
                      isOnboarding
                    )}
                  >
                    {t('routes.ehrConnection.createOrganization.button')}
                  </Button>
                ) : (
                  <Skeleton className="h-8 w-48 rounded-md" />
                )
              }
              getRowClass={params => {
                const status = params.data?.status
                return status && status !== 'healthy' && status !== 'error'
                  ? 'opacity-50'
                  : ''
              }}
              urlSync={
                !isOnboarding
                  ? {
                      routePattern: ROUTES.EHR_CONNECTION,
                      urlState,
                      routeParams: {}
                    }
                  : undefined
              }
              testIdKey={EhrConnectionRouteSelectors.dataGrid}
            />
          </div>
        )}
      </PageContent>

      {/* Edit Organization Modal */}
      {isOrganizationModalOpen && (
        <EditOrganizationModal
          isOpen={isOrganizationModalOpen}
          isEdit={ehrConnectionStoreLegacy.isEdit}
          isTest={ehrConnectionStoreLegacy.isTest}
          selectedOrganization={selectedOrganization}
          ehrVendors={ehrVendorData || []}
          onClose={handleCloseOrganizationModal(
            ehrConnectionStoreLegacy,
            isOnboarding
          )}
          onSubmit={handleSubmit(ehrConnectionStoreLegacy, organizationsStore)}
        />
      )}

      {/* Delete Organization Modal */}
      {selectedOrganization && (
        <DeleteOrganizationModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal(ehrConnectionStoreLegacy)}
          onConfirm={handleDeleteOrganization(
            ehrConnectionStoreLegacy,
            organizationsStore,
            queryClient,
            deleteOrganizationMutation,
            toast
          )}
          organizationId={selectedOrganization.id}
          organizationName={selectedOrganization.name}
          isLoading={isProcessing}
          hasError={hasDeleteError}
        />
      )}

      {/* EHR Notes Modal */}
      {selectedOrganization && (
        <EhrNotesModalLegacy
          isOpen={isEhrNotesModalOpen}
          onClose={handleCloseEhrNotesModal(ehrConnectionStoreLegacy)}
          onConfirm={handleEhrNotesConfirm(
            ehrConnectionStoreLegacy,
            organizationsStore,
            ehrNoteToggleMutation,
            toast
          )}
          currentlyEnabled={Boolean(selectedOrganization.notes)}
          organizationName={selectedOrganization.name}
        />
      )}

      {/* Onboarding Step Pager */}
      {isOnboarding && currentStep && (
        <OnboardingStepPager
          currentStep={currentStep}
          validateStep={handleValidateStep(
            ehrConnectionStoreLegacy,
            organizationsStore,
            isOnboarding
          )}
          saveStep={handleSaveStep(ehrConnectionStoreLegacy)}
          hasUnsavedChanges={handleHasUnsavedChanges(ehrConnectionStoreLegacy)}
        />
      )}
    </Page>
  )
})
