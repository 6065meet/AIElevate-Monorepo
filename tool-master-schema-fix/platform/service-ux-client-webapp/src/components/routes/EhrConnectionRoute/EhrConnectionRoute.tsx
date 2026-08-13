import { useMatches, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { Button } from '@/service-design-system'
import Drawer from '@/src/components/common/Drawer'
import { DataGrid } from '@/src/components/ui/DataGrid'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import Page from '../../ui/Page.tsx'
import { StandardIcon } from '../../ui/StandardIcon.tsx'
import DeleteOrganizationModal from './DeleteOrganizationModal'
import { createColumnDefinitions } from './EhrConnectionColumnDefinitions'
import {
  handleCloseDeleteModal,
  handleCloseEhrNotesModal,
  handleDeleteOrganization,
  handleEhrNotesConfirm,
  handleOpenCreateModal,
  handleRouteBasedModalManagement,
  handleRowClick
} from './EhrConnectionRoute.handlers.tsx'
import EhrNotesModal from './ToggleEhrNotesPrompt'

const TRANS_BASE = 'routes.ehrConnection.2' as const

export default observer(function EhrConnectionRoute() {
  const { t } = useTypedI18n()
  const isOnboarding = false
  const { ehrConnectionStore, organizationsStore } = useStores()
  const matches = useMatches()
  // Stable empty object so DataGridUrlState's routeParams dep never changes reference,
  // preventing unnecessary applyUrlState calls on every grid re-render.
  const emptyRouteParams = useMemo(() => ({}), [])
  const urlState = useSearch({
    from: '/ehr-connection/2'
  })

  // Check if we're on edit or create routes - if so, disable DataGrid URL sync
  // to prevent it from overwriting the route-specific search params
  const isOnEditRoute = matches.some(
    match =>
      match.routeId === '/ehr-connection/2/organization/$organizationId/edit'
  )
  const isOnCreateRoute = matches.some(
    match =>
      match.routeId === '/ehr-connection/2/organization/create' ||
      match.routeId === '/ehr-connection/2/organization/create/connect' ||
      match.routeId === '/ehr-connection/2/organization/create/confirm'
  )

  // Modal and processing state is now managed in the store
  const isDeleteModalOpen = ehrConnectionStore.isDeleteModalOpen
  const isEhrNotesModalOpen = ehrConnectionStore.isEhrNotesModalOpen
  const selectedOrganization = ehrConnectionStore.selectedOrganization
  const isProcessing = ehrConnectionStore.isProcessing
  const hasDeleteError = ehrConnectionStore.hasDeleteError
  const rowData = ehrConnectionStore.rowData

  // Initialize organizationsStore if not already initialized
  // and load EHR route prerequisites under store-owned loader control.
  useEffect(() => {
    void ehrConnectionStore.initializeRouteData()
  }, [])

  // Sync edit drawer state with route (only when not in onboarding mode)
  // Whitelist only edit routes to open the drawer (safer than blacklist)
  useDrawerRouteSync(
    ehrConnectionStore.drawerStore,
    '/ehr-connection/2',
    undefined,
    {
      getBaseSearchSnapshot: () =>
        ehrConnectionStore.getCurrentUrlSearchSnapshot(),
      includeRoutes: ['/ehr-connection/2/organization/$organizationId/edit']
    }
  )

  // Sync create drawer state with route (only when not in onboarding mode)
  useDrawerRouteSync(
    ehrConnectionStore.createDrawerStore,
    '/ehr-connection/2',
    undefined,
    {
      getBaseSearchSnapshot: () =>
        ehrConnectionStore.getCurrentUrlSearchSnapshot(),
      includeRoutes: [
        '/ehr-connection/2/organization/create',
        '/ehr-connection/2/organization/create/connect',
        '/ehr-connection/2/organization/create/confirm'
      ]
    }
  )

  // Handle route-based modal opening (when not in onboarding mode)
  useEffect(() => {
    handleRouteBasedModalManagement(ehrConnectionStore, matches, isOnboarding)
  }, [matches, isOnboarding, ehrConnectionStore, rowData])

  return (
    <Page
      data-component-name="EhrConnectionRoute"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
      breadcrumb={{
        label: t(`${TRANS_BASE}.title`),
        navigation: '/ehr-connection/2'
      }}
    >
      <PageContent
        bottomPadding="sm"
        testIdKey={EhrConnectionRouteSelectors.container}
      >
        <PageContentHeader>
          <PageHeader
            title={t(`${TRANS_BASE}.documentTitle`)}
            instructions={t(`${TRANS_BASE}.description`)}
            testIdKey={EhrConnectionRouteSelectors.pageHeader}
          />
        </PageContentHeader>

        <DataGrid
          store={ehrConnectionStore}
          createColumnDefinitions={t =>
            createColumnDefinitions(t, ehrConnectionStore, isOnboarding)
          }
          onRowClicked={handleRowClick(ehrConnectionStore, isOnboarding)}
          customActions={
            <Button
              iconBefore={<StandardIcon type="create" />}
              testIdKey={EhrConnectionRouteSelectors.createOrganizationButton}
              onClick={handleOpenCreateModal(ehrConnectionStore, isOnboarding)}
              isDisabled={!organizationsStore.hasLoaded}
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
                  routePattern: '/ehr-connection/2',
                  urlState,
                  routeParams: emptyRouteParams
                }
              : undefined
          }
          testIdKey={EhrConnectionRouteSelectors.dataGrid}
        />
      </PageContent>

      {/* Delete Organization Modal */}
      {selectedOrganization && (
        <DeleteOrganizationModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal(ehrConnectionStore)}
          onConfirm={handleDeleteOrganization(
            ehrConnectionStore,
            organizationsStore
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
            organizationsStore
          )}
          currentlyEnabled={Boolean(selectedOrganization.notes)}
          organizationName={selectedOrganization.name}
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
