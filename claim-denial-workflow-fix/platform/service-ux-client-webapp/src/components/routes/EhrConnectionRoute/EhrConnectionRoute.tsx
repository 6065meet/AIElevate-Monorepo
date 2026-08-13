import { useQueryClient } from '@tanstack/react-query'
import { useMatches } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, LoadingAnimation } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useDeleteOrganizationMutation } from '@/src/queries/useDeleteOrganizationMutation'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { usePostOrganizationEhrNoteToggleMutation } from '@/src/queries/usePostOrganizationEhrNoteToggleMutation'
import { ROUTES } from '@/src/routes/config/routeConstants.ts'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
import Page from '../../ui/Page.tsx'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager'
import DeleteOrganizationModal from './DeleteOrganizationModal'
import EditOrganizationModal from './EditOrganizationModal'
import { createEhrConnectionColumns } from './EhrConnectionColumnDefinitions'
import {
  handleCloseDeleteModal,
  handleCloseEhrNotesModal,
  handleCloseOrganizationModal,
  handleDelete,
  handleDeleteOrganization,
  handleEdit,
  handleEhrNotesConfirm,
  handleEhrNoteToggle,
  handleHasUnsavedChanges,
  handleOpenCreateModal,
  handleRouteBasedModalManagement,
  handleRowClick,
  handleSaveStep,
  handleSubmit,
  handleTestConnection,
  handleValidateStep
} from './EhrConnectionRoute.handlers.tsx'
import EhrNotesModal from './ToggleEhrNotesPrompt'

export default observer(function EhrConnectionRoute(
  props: OnboardingStepProps
) {
  const { t } = useTypedI18n()
  const { isOnboarding = false, currentStep } = props
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { ehrConnectionStore, organizationFilterStore, userStore } = useStores()
  const matches = useMatches()
  // Modal and processing state is now managed in the store
  const isOrganizationModalOpen = ehrConnectionStore.isOrganizationModalOpen
  const isDeleteModalOpen = ehrConnectionStore.isDeleteModalOpen
  const isEhrNotesModalOpen = ehrConnectionStore.isEhrNotesModalOpen
  const selectedOrganization = ehrConnectionStore.selectedOrganization
  const isProcessing = ehrConnectionStore.isProcessing
  const hasDeleteError = ehrConnectionStore.hasDeleteError
  const rowData = ehrConnectionStore.rowData

  // Initialize the delete organization mutation
  const deleteOrganizationMutation = useDeleteOrganizationMutation()

  // Initialize organizationFilterStore if not already initialized
  // This is especially important in onboarding mode where the store
  // isn't initialized globally in InitData.tsx
  // The init() method is idempotent and will only run once
  useEffect(() => {
    organizationFilterStore.init()
  }, [])

  // Handle route-based modal opening (when not in onboarding mode)
  useEffect(() => {
    handleRouteBasedModalManagement(ehrConnectionStore, matches, isOnboarding)
  }, [matches, isOnboarding, ehrConnectionStore, rowData])

  // Column definitions with action handlers
  // Note: Not using useMemo because this component is wrapped with observer()
  // and needs to react to MobX store changes
  const columnDefs = createEhrConnectionColumns({
    onEdit: handleEdit(ehrConnectionStore, isOnboarding),
    onTestConnection: handleTestConnection(ehrConnectionStore, isOnboarding),
    onDelete: handleDelete(ehrConnectionStore),
    onEhrNoteToggle: handleEhrNoteToggle(ehrConnectionStore),
    canEnableEhrNoteUpload: userStore.currentUserCan('ENABLE_EHR_NOTE_UPLOAD'),
    ehrConnectionStore,
    t
  })

  // Fetch EHR vendor data using the query hook
  const {
    data: ehrVendorData,
    isLoading: isEhrVendorLoading,
    error: ehrVendorError,
    isError: isEhrVendorError
  } = useGetEhrVendorDataQuery({})

  useEffect(() => {
    if (isEhrVendorError) {
      ehrConnectionStore.logger.error(
        'Error fetching EHR vendor data:',
        ehrVendorError
      )
    }
  }, [ehrVendorData, isEhrVendorError, ehrVendorError, ehrConnectionStore])

  // Handle data updates
  useEffect(() => {
    if (organizationFilterStore.organizationsDataError) {
      ehrConnectionStore.logger.error(
        'Error fetching organization data:',
        organizationFilterStore.organizationsDataError
      )
    }

    if (ehrVendorData) {
      ehrConnectionStore.setEhrVendorData(ehrVendorData)
    }

    if (organizationFilterStore.allOrganizations?.length && ehrVendorData) {
      const mappedData = ehrConnectionStore.mapOrganizationDataToRows(
        organizationFilterStore.allOrganizations
      )
      ehrConnectionStore.setRowData(mappedData)
    }
  }, [
    organizationFilterStore.allOrganizations,
    organizationFilterStore.organizationsDataError,
    ehrVendorData,
    ehrConnectionStore
  ])

  // Initialize mutations
  const ehrNoteToggleMutation = usePostOrganizationEhrNoteToggleMutation()

  // Throw query errors to be caught by error boundaries
  if (organizationFilterStore.organizationsDataError || ehrVendorError) {
    throw organizationFilterStore.organizationsDataError || ehrVendorError
  }

  return (
    <Page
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
            {/* Filters */}
            <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
              <div />
              <div>
                <Button
                  variant="outline"
                  subVariant="primary"
                  iconBefore={<PlusIcon size={16} />}
                  testIdKey={
                    EhrConnectionRouteSelectors.createOrganizationButton
                  }
                  onClick={handleOpenCreateModal(
                    ehrConnectionStore,
                    isOnboarding
                  )}
                >
                  {t('routes.ehrConnection.createOrganization.button')}
                </Button>
              </div>
            </div>

            {/* Table */}
            <DataGrid
              store={ehrConnectionStore}
              createColumnDefinitions={(_t, _store) => columnDefs}
              onRowClicked={handleRowClick(ehrConnectionStore, isOnboarding)}
              getRowClass={params => {
                const status = params.data?.status
                return status && status !== 'healthy' && status !== 'error'
                  ? 'opacity-50'
                  : ''
              }}
              testIdKey={EhrConnectionRouteSelectors.dataGrid}
            />
          </div>
        )}
      </PageContent>

      {/* Edit Organization Modal */}
      {isOrganizationModalOpen && (
        <EditOrganizationModal
          isOpen={isOrganizationModalOpen}
          isEdit={ehrConnectionStore.isEdit}
          isTest={ehrConnectionStore.isTest}
          selectedOrganization={selectedOrganization}
          ehrVendors={ehrVendorData || []}
          onClose={handleCloseOrganizationModal(
            ehrConnectionStore,
            isOnboarding
          )}
          onSubmit={handleSubmit(ehrConnectionStore, organizationFilterStore)}
        />
      )}

      {/* Delete Organization Modal */}
      {selectedOrganization && (
        <DeleteOrganizationModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal(ehrConnectionStore)}
          onConfirm={handleDeleteOrganization(
            ehrConnectionStore,
            organizationFilterStore,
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
        <EhrNotesModal
          isOpen={isEhrNotesModalOpen}
          onClose={handleCloseEhrNotesModal(ehrConnectionStore)}
          onConfirm={handleEhrNotesConfirm(
            ehrConnectionStore,
            organizationFilterStore,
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
            ehrConnectionStore,
            organizationFilterStore,
            isOnboarding
          )}
          saveStep={handleSaveStep(ehrConnectionStore)}
          hasUnsavedChanges={handleHasUnsavedChanges(ehrConnectionStore)}
        />
      )}
    </Page>
  )
})
