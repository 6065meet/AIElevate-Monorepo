import { useQueryClient } from '@tanstack/react-query'
import { useMatches, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button, LoadingAnimation } from '@/service-design-system'
import Drawer from '@/src/components/common/Drawer'
import { DataGrid } from '@/src/components/ui/DataGrid'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { ROUTES } from '@/src/config/routeConstants.ts'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useDeleteOrganizationMutation } from '@/src/queries/useDeleteOrganizationMutation'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { usePostOrganizationEhrNoteToggleMutation } from '@/src/queries/usePostOrganizationEhrNoteToggleMutation'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
import Page from '../../ui/Page.tsx'
import { StandardIcon } from '../../ui/StandardIcon.tsx'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager'
import DeleteOrganizationModal from './DeleteOrganizationModal'
import { createColumnDefinitions } from './EhrConnectionColumnDefinitions'
import {
  handleCloseDeleteModal,
  handleCloseEhrNotesModal,
  handleDeleteOrganization,
  handleEhrNotesConfirm,
  handleHasUnsavedChanges,
  handleOpenCreateModal,
  handleRouteBasedModalManagement,
  handleRowClick,
  handleSaveStep,
  handleValidateStep
} from './EhrConnectionRoute.handlers.tsx'
import EhrNotesModal from './ToggleEhrNotesPrompt'

const TRANS_BASE = 'routes.ehrConnection' as const

export default observer(function EhrConnectionRoute(
  props: OnboardingStepProps
) {
  const { t } = useTypedI18n()
  const { isOnboarding = false, currentStep } = props
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { ehrConnectionStore, organizationFilterStore } = useStores()
  const matches = useMatches()
  // Stable empty object so DataGridUrlState's routeParams dep never changes reference,
  // preventing unnecessary applyUrlState calls on every grid re-render.
  const emptyRouteParams = useMemo(() => ({}), [])
  const urlState = useSearch({
    from: ROUTES.EHR_CONNECTION
  })

  // Check if we're on edit or create routes - if so, disable DataGrid URL sync
  // to prevent it from overwriting the route-specific search params
  const isOnEditRoute = matches.some(
    match => match.routeId === ROUTES.EHR_CONNECTION_EDIT
  )
  const isOnCreateRoute = matches.some(
    match =>
      match.routeId === ROUTES.EHR_CONNECTION_CREATE ||
      match.routeId === ROUTES.EHR_CONNECTION_CREATE_CONNECT ||
      match.routeId === ROUTES.EHR_CONNECTION_CREATE_CONFIRM
  )

  // Modal and processing state is now managed in the store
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

  // Sync edit drawer state with route (only when not in onboarding mode)
  // Whitelist only edit routes to open the drawer (safer than blacklist)
  useDrawerRouteSync(
    ehrConnectionStore.drawerStore,
    ROUTES.EHR_CONNECTION,
    undefined,
    {
      includeRoutes: [ROUTES.EHR_CONNECTION_EDIT]
    }
  )

  // Sync create drawer state with route (only when not in onboarding mode)
  useDrawerRouteSync(
    ehrConnectionStore.createDrawerStore,
    ROUTES.EHR_CONNECTION,
    undefined,
    {
      includeRoutes: [
        ROUTES.EHR_CONNECTION_CREATE,
        ROUTES.EHR_CONNECTION_CREATE_CONNECT,
        ROUTES.EHR_CONNECTION_CREATE_CONFIRM
      ]
    }
  )

  // Handle route-based modal opening (when not in onboarding mode)
  useEffect(() => {
    handleRouteBasedModalManagement(ehrConnectionStore, matches, isOnboarding)
  }, [matches, isOnboarding, ehrConnectionStore, rowData])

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
      ehrConnectionStore.setClientSideRowData(mappedData)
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
      data-component-name="EhrConnectionRoute"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
      breadcrumb={
        !isOnboarding
          ? {
              label: t(`${TRANS_BASE}.title`),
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
              stepTitle: t(`${TRANS_BASE}.title`)
            })}
          </title>
        )}
        <div className="flex justify-between">
          {/* Header */}
          <PageHeader
            title={t(`${TRANS_BASE}.documentTitle`)}
            instructions={t(`${TRANS_BASE}.description`)}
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
              store={ehrConnectionStore}
              createColumnDefinitions={t =>
                createColumnDefinitions(t, ehrConnectionStore, isOnboarding)
              }
              onRowClicked={handleRowClick(ehrConnectionStore, isOnboarding)}
              customActions={
                <Button
                  iconBefore={<StandardIcon type="create" />}
                  testIdKey={
                    EhrConnectionRouteSelectors.createOrganizationButton
                  }
                  onClick={handleOpenCreateModal(
                    ehrConnectionStore,
                    isOnboarding
                  )}
                >
                  {t(`${TRANS_BASE}.createOrganization.button`)}
                </Button>
              }
              getRowClass={params => {
                const status = params.data?.status
                return status && status !== 'healthy' && status !== 'error'
                  ? 'opacity-50'
                  : ''
              }}
              urlSync={
                !isOnboarding && !isOnEditRoute && !isOnCreateRoute
                  ? {
                      routePattern: ROUTES.EHR_CONNECTION,
                      urlState,
                      routeParams: emptyRouteParams
                    }
                  : undefined
              }
              testIdKey={EhrConnectionRouteSelectors.dataGrid}
            />
          </div>
        )}
      </PageContent>

      {/* Delete Organization Modal */}
      {selectedOrganization && (
        <DeleteOrganizationModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal(ehrConnectionStore)}
          onConfirm={handleDeleteOrganization(
            ehrConnectionStore,
            organizationFilterStore,
            queryClient,
            deleteOrganizationMutation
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
            ehrNoteToggleMutation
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

      {/* Organization Summary/Edit Drawer */}
      <Drawer drawerStore={ehrConnectionStore.drawerStore} showHeader={false} />

      {/* Create Organization Drawer */}
      <Drawer
        drawerStore={ehrConnectionStore.createDrawerStore}
        showHeader={false}
      />
    </Page>
  )
})
