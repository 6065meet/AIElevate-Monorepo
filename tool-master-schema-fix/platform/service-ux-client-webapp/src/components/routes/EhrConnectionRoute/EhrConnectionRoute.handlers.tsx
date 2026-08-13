import type {
  MakeRouteMatchUnion,
  RegisteredRouter
} from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { LoadingSpinner } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import type { OrganizationsStore } from '@/src/stores/OrganizationsStore'
import type { StepValidationResult } from '@/src/types/StepValidationResult'

const TRANS_BASE = 'routes.ehrConnection.2' as const
const TRANS_BASE_TEST_DB =
  `${TRANS_BASE}.actionsMenu.testDatabaseConnection.toasts` as const
const TRANS_BASE_TEST_API =
  `${TRANS_BASE}.actionsMenu.testApiConnection.toasts` as const
const TRANS_BASE_TEST_FILE_SHARE =
  `${TRANS_BASE}.actionsMenu.testFileShareConnection.toasts` as const
const TRANS_BASE_DELETE = `${TRANS_BASE}.deleteOrganization` as const
const TRANS_BASE_EHR_NOTES = `${TRANS_BASE}.ehrNoteUpdates` as const

/**
 * Reports that the connection an org is expected to have does not exist.
 *
 * The test actions are shown based on the org's vendor requirements rather than on the presence
 * of the connection record (see createEhrConnectionActionsMenuItems), so an operator can reach
 * these handlers with nothing to test. That is a data problem — a connection was never created,
 * or was deleted out from under the org — and it needs to read as such rather than as a failed
 * connection attempt, which would send the operator off checking credentials that aren't there.
 */
const showMissingConnectionToast = (
  ehrConnectionStore: EhrConnectionStore,
  toast: { testIdKey: string; title: string; description: string }
) => {
  ehrConnectionStore.ui.toast({
    variant: 'destructive',
    isDismissable: true,
    testIdKey: toast.testIdKey,
    title: toast.title,
    description: toast.description
  })
}

/**
 * Finds the match for a specific route id, narrowing the match union so its
 * typed params (e.g. organizationId) are available without assertions.
 */
function findMatchByRouteId<
  TRouteId extends MakeRouteMatchUnion<RegisteredRouter>['routeId']
>(matches: Array<MakeRouteMatchUnion<RegisteredRouter>>, routeId: TRouteId) {
  return matches.find(
    (
      match
    ): match is Extract<
      MakeRouteMatchUnion<RegisteredRouter>,
      { routeId: TRouteId }
    > => match.routeId === routeId
  )
}

/**
 * Handles route-based modal and drawer management
 * - Create routes open create drawer (new flow)
 * - Test routes open modal (legacy behavior)
 * - Edit routes open edit drawer (new flow)
 */
export const handleRouteBasedModalManagement = action(
  (
    ehrConnectionStore: EhrConnectionStore,
    matches: Array<MakeRouteMatchUnion<RegisteredRouter>>,
    isOnboarding: boolean
  ) => {
    if (isOnboarding) return

    // Check for create routes - use create drawer
    const createMatch = matches.find(
      match =>
        match.routeId === '/ehr-connection/2/organization/create' ||
        match.routeId === '/ehr-connection/2/organization/create/connect' ||
        match.routeId === '/ehr-connection/2/organization/create/confirm'
    )

    if (createMatch) {
      // Open create drawer
      ehrConnectionStore.createDrawerStore.open()
      return
    }

    const testMatch = findMatchByRouteId(
      matches,
      '/ehr-connection/2/organization/$organizationId/test'
    )

    if (testMatch) {
      const organizationId = testMatch.params.organizationId

      if (organizationId) {
        const organization = ehrConnectionStore.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          ehrConnectionStore.openTestModal(organization)
        }
      }
      return
    }

    // Check for edit route
    const editMatch = findMatchByRouteId(
      matches,
      '/ehr-connection/2/organization/$organizationId/edit'
    )

    if (editMatch) {
      const organizationId = editMatch.params.organizationId

      if (organizationId) {
        const organization = ehrConnectionStore.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          // Use drawer instead of modal for edit flow
          ehrConnectionStore.drawerStore.setData(organization).open()
        }
      }
      return
    }
  }
)

/**
 * Handler for editing an organization
 */
export const handleEdit = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    (rowData: EhrConnectionRowData) => {
      if (!isOnboarding) {
        // Navigate to edit route when not in onboarding mode
        ehrConnectionStore.ui.navigate({
          to: '/ehr-connection/2/organization/$organizationId/edit',
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openEditModal(rowData)
      }
    }
)

/**
 * Handler for testing a connection
 */
export const handleTestConnection = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    async (rowData: EhrConnectionRowData) => {
      if (!isOnboarding) {
        const { t } = ehrConnectionStore
        const connectionId = rowData.connectionId

        if (!connectionId) {
          showMissingConnectionToast(ehrConnectionStore, {
            testIdKey: 'ehr-database-connection-test-missing',
            title: t(`${TRANS_BASE_TEST_DB}.missing.title`),
            description: t(`${TRANS_BASE_TEST_DB}.missing.description`, {
              name: rowData.name
            })
          })
          return
        }

        const loadingToast = ehrConnectionStore.ui.toast({
          variant: 'default',
          duration: Number.POSITIVE_INFINITY,
          isDismissable: false,
          testIdKey: 'ehr-database-connection-test-loading',
          description: (
            <span className="flex gap-4 items-center">
              <span className="-mt-[9px]">
                <LoadingSpinner />
              </span>
              {t(`${TRANS_BASE_TEST_DB}.loading.description`)}
            </span>
          )
        })

        try {
          const response =
            await ehrConnectionStore.environment.restService.getOrganizationTestConnection(
              {
                organizationId: rowData.id,
                connectionId
              }
            )

          if (response.success) {
            loadingToast.update({
              variant: 'success',
              testIdKey: 'ehr-database-connection-test-success',
              title: t(`${TRANS_BASE_TEST_DB}.success.title`),
              description: t(`${TRANS_BASE_TEST_DB}.success.description`),
              isDismissable: true
            })
          } else {
            loadingToast.update({
              variant: 'destructive',
              testIdKey: 'ehr-database-connection-test-error',
              title: t(`${TRANS_BASE_TEST_DB}.error.title`),
              description:
                response.message ||
                t(`${TRANS_BASE_TEST_DB}.error.description`),
              isDismissable: true
            })
          }
        } catch (error) {
          ehrConnectionStore.logger.error(
            'Error testing organization connection',
            {
              error,
              organizationId: rowData.id,
              connectionId
            }
          )

          loadingToast.update({
            variant: 'destructive',
            testIdKey: 'ehr-database-connection-test-error',
            title: t(`${TRANS_BASE_TEST_DB}.error.title`),
            description: t(`${TRANS_BASE_TEST_DB}.error.description`),
            isDismissable: true
          })
        } finally {
          ehrConnectionStore.stores.dataPollerStore
            .checkOrganizationStatus()
            .catch(refreshError => {
              ehrConnectionStore.logger.warn(
                'Failed to refresh organization status after database connection test',
                { error: getExceptionMessage(refreshError) }
              )
            })
        }
        return
      }

      // Direct modal opening for onboarding mode
      ehrConnectionStore.openTestModal(rowData)
    }
)

/**
 * Handler for testing a REST API (e.g. Athena) connection.
 *
 * Mirrors handleTestConnection but targets the org's API connection id. The
 * backend test-connection-by-id endpoint is connection-type agnostic, so it
 * dispatches to the API probe based on the stored connection's type.
 */
export const handleTestApiConnection = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    async (rowData: EhrConnectionRowData) => {
      const { t } = ehrConnectionStore
      const apiConnectionId = rowData.apiConnectionId

      if (!apiConnectionId) {
        showMissingConnectionToast(ehrConnectionStore, {
          testIdKey: 'ehr-api-connection-test-missing',
          title: t(`${TRANS_BASE_TEST_API}.missing.title`),
          description: t(`${TRANS_BASE_TEST_API}.missing.description`, {
            name: rowData.name
          })
        })
        return
      }

      const loadingToast = ehrConnectionStore.ui.toast({
        variant: 'default',
        duration: Number.POSITIVE_INFINITY,
        isDismissable: false,
        testIdKey: 'ehr-api-connection-test-loading',
        description: (
          <span className="flex gap-4 items-center">
            <span className="-mt-[9px]">
              <LoadingSpinner />
            </span>
            {t(`${TRANS_BASE_TEST_API}.loading.description`)}
          </span>
        )
      })

      try {
        const response =
          await ehrConnectionStore.environment.restService.getOrganizationTestConnection(
            {
              organizationId: rowData.id,
              connectionId: apiConnectionId
            }
          )

        if (response.success) {
          loadingToast.update({
            variant: 'success',
            testIdKey: 'ehr-api-connection-test-success',
            title: t(`${TRANS_BASE_TEST_API}.success.title`),
            description: t(`${TRANS_BASE_TEST_API}.success.description`),
            isDismissable: true
          })
        } else {
          loadingToast.update({
            variant: 'destructive',
            testIdKey: 'ehr-api-connection-test-error',
            title: t(`${TRANS_BASE_TEST_API}.error.title`),
            description:
              response.message || t(`${TRANS_BASE_TEST_API}.error.description`),
            isDismissable: true
          })
        }
      } catch (error) {
        ehrConnectionStore.logger.error(
          'Error testing organization API connection',
          {
            error,
            organizationId: rowData.id,
            apiConnectionId
          }
        )

        loadingToast.update({
          variant: 'destructive',
          testIdKey: 'ehr-api-connection-test-error',
          title: t(`${TRANS_BASE_TEST_API}.error.title`),
          description: t(`${TRANS_BASE_TEST_API}.error.description`),
          isDismissable: true
        })
      } finally {
        ehrConnectionStore.stores.dataPollerStore
          .checkOrganizationStatus()
          .catch(refreshError => {
            ehrConnectionStore.logger.warn(
              'Failed to refresh organization status after API connection test',
              { error: getExceptionMessage(refreshError) }
            )
          })
      }
    }
)

/**
 * Handler for testing a file share (SMB) connection
 */
export const handleTestFileShareConnection = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    async (rowData: EhrConnectionRowData) => {
      const { t } = ehrConnectionStore
      const smbConnectionId = rowData.smbConnectionId

      if (!smbConnectionId) {
        showMissingConnectionToast(ehrConnectionStore, {
          testIdKey: 'ehr-file-share-connection-test-missing',
          title: t(`${TRANS_BASE_TEST_FILE_SHARE}.missing.title`),
          description: t(`${TRANS_BASE_TEST_FILE_SHARE}.missing.description`, {
            name: rowData.name
          })
        })
        return
      }

      const loadingToast = ehrConnectionStore.ui.toast({
        variant: 'default',
        duration: Number.POSITIVE_INFINITY,
        isDismissable: false,
        testIdKey: 'ehr-file-share-connection-test-loading',
        description: (
          <span className="flex gap-4 items-center">
            <span className="-mt-[9px]">
              <LoadingSpinner />
            </span>
            {t(`${TRANS_BASE_TEST_FILE_SHARE}.loading.description`)}
          </span>
        )
      })

      try {
        const response =
          await ehrConnectionStore.environment.restService.getOrganizationTestConnection(
            {
              organizationId: rowData.id,
              connectionId: smbConnectionId
            }
          )

        if (response.success) {
          loadingToast.update({
            variant: 'success',
            testIdKey: 'ehr-file-share-connection-test-success',
            title: t(`${TRANS_BASE_TEST_FILE_SHARE}.success.title`),
            description: t(`${TRANS_BASE_TEST_FILE_SHARE}.success.description`),
            isDismissable: true
          })
        } else {
          loadingToast.update({
            variant: 'destructive',
            testIdKey: 'ehr-file-share-connection-test-error',
            title: t(`${TRANS_BASE_TEST_FILE_SHARE}.error.title`),
            description:
              response.message ||
              t(`${TRANS_BASE_TEST_FILE_SHARE}.error.description`),
            isDismissable: true
          })
        }
      } catch (error) {
        ehrConnectionStore.logger.error(
          'Error testing organization file share connection',
          {
            error,
            organizationId: rowData.id,
            smbConnectionId
          }
        )

        loadingToast.update({
          variant: 'destructive',
          testIdKey: 'ehr-file-share-connection-test-error',
          title: t(`${TRANS_BASE_TEST_FILE_SHARE}.error.title`),
          description: t(`${TRANS_BASE_TEST_FILE_SHARE}.error.description`),
          isDismissable: true
        })
      } finally {
        ehrConnectionStore.stores.dataPollerStore
          .checkOrganizationStatus()
          .catch(refreshError => {
            ehrConnectionStore.logger.warn(
              'Failed to refresh organization status after file share connection test',
              { error: getExceptionMessage(refreshError) }
            )
          })
      }
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDelete = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    (rowData: EhrConnectionRowData) => {
      ehrConnectionStore.openDeleteModal(rowData)
    }
)

/**
 * Handler for toggling EHR note uploads
 */
export const handleEhrNoteToggle = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    (rowData: EhrConnectionRowData) => {
      ehrConnectionStore.openEhrNotesModal(rowData)
    }
)

/**
 * Handler for row clicks
 */
export const handleRowClick = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    (event: RowClickedEvent<EhrConnectionRowData>) => {
      if (event.data) {
        handleEdit(ehrConnectionStore, isOnboarding)(event.data)
      }
    }
)

/**
 * Handler for opening the create modal/drawer
 * - In onboarding mode: opens modal directly
 * - In non-onboarding mode: navigates to create route (drawer opens via route handler)
 */
export const handleOpenCreateModal = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) => () => {
    if (isOnboarding) {
      // Open modal directly in onboarding mode
      ehrConnectionStore.openCreateModal()
    } else {
      // Navigate to create route - drawer will open via handleRouteBasedModalManagement
      ehrConnectionStore.ui.navigate({
        to: '/ehr-connection/2/organization/create',
        replace: false
      })
    }
  }
)

/**
 * Handler for closing the delete modal
 */
export const handleCloseDeleteModal = action(
  (ehrConnectionStore: EhrConnectionStore) => () => {
    ehrConnectionStore.closeDeleteModal()
  }
)

/**
 * Handler for closing the EHR notes modal
 */
export const handleCloseEhrNotesModal = action(
  (ehrConnectionStore: EhrConnectionStore) => () => {
    ehrConnectionStore.closeEhrNotesModal()
  }
)

/**
 * Handler for submitting organization changes
 */
export const handleSubmit = action(
  (
    ehrConnectionStore: EhrConnectionStore,
    organizationsStore: OrganizationsStore
  ) =>
    async (_data: OrganizationDomain.OrganizationUpdateResponse) => {
      // Refetch organization data for OrganizationsStore
      await organizationsStore.refetchOrganizations()
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDeleteOrganization = (
  ehrConnectionStore: EhrConnectionStore,
  organizationsStore: OrganizationsStore
) => {
  return async (organizationId: string) => {
    ehrConnectionStore.setIsProcessing(true)
    ehrConnectionStore.setHasDeleteError(false)

    // Get the organization name for the toast message
    const organizationName = ehrConnectionStore.selectedOrganization?.name || ''

    try {
      const response =
        await ehrConnectionStore.environment.restService.deleteOrganization({
          id: organizationId
        })

      if (response.success) {
        // Refetch organization data for OrganizationsStore
        await organizationsStore.refetchOrganizations()

        // Close the modal and reset state
        ehrConnectionStore.setIsProcessing(false)
        handleCloseDeleteModal(ehrConnectionStore)()

        // Close the edit drawer if it is open
        if (ehrConnectionStore.drawerStore.isOpen) {
          ehrConnectionStore.drawerStore.close()
        }

        // Show success toast using store's t function
        ehrConnectionStore.ui.toast({
          title: ehrConnectionStore.t(`${TRANS_BASE_DELETE}.success.title`),
          description: (
            <TypedTrans
              i18nKey={`${TRANS_BASE_DELETE}.success.description`}
              values={{ name: organizationName }}
            />
          ),
          variant: 'success',
          testIdKey: 'ehr-organization-deleted'
        })

        // Log using store's logger
        ehrConnectionStore.logger.log(
          'Organization deleted successfully:',
          response.message
        )
      } else {
        ehrConnectionStore.setIsProcessing(false)
        ehrConnectionStore.setHasDeleteError(true)
        ehrConnectionStore.logger.error(
          'Organization deletion returned error:',
          response.error
        )
      }
    } catch (error) {
      ehrConnectionStore.setIsProcessing(false)
      ehrConnectionStore.setHasDeleteError(true)
      ehrConnectionStore.logger.error('Error deleting organization:', error)
    }
  }
}

/**
 * Handler for confirming EHR notes toggle
 */
export const handleEhrNotesConfirm = (
  ehrConnectionStore: EhrConnectionStore,
  organizationsStore: OrganizationsStore
) => {
  return async (action: 'enable' | 'disable') => {
    const selectedOrganization = ehrConnectionStore.selectedOrganization
    if (!selectedOrganization) return

    ehrConnectionStore.setIsProcessing(true)

    try {
      const response =
        await ehrConnectionStore.environment.restService.postOrganizationEhrNoteToggle(
          {
            organizationId: selectedOrganization.id,
            enabled: action === 'enable'
          }
        )

      ehrConnectionStore.setIsProcessing(false)
      if (response.notesEnabled !== undefined) {
        // Refetch organization data for OrganizationsStore
        await organizationsStore.refetchOrganizations()

        // Use store's t function for translations
        const actionText =
          action === 'enable'
            ? ehrConnectionStore.t('common.status.enabled')
            : ehrConnectionStore.t('common.status.disabled')

        ehrConnectionStore.ui.toast({
          title: ehrConnectionStore.t(`${TRANS_BASE_EHR_NOTES}.success.title`, {
            action: actionText
          }),
          description: (
            <TypedTrans
              i18nKey={`${TRANS_BASE_EHR_NOTES}.success.description`}
              values={{
                action: actionText.toLowerCase(),
                name: selectedOrganization.name
              }}
            />
          ),
          variant: 'success',
          testIdKey: 'ehr-notes-updated-success'
        })
        handleCloseEhrNotesModal(ehrConnectionStore)()
        return
      }

      // Failure case - use store's t function
      const actionText =
        action === 'enable'
          ? ehrConnectionStore.t('common.status.enabled').toLowerCase()
          : ehrConnectionStore.t('common.status.disabled').toLowerCase()

      ehrConnectionStore.ui.toast({
        title: ehrConnectionStore.t(`${TRANS_BASE_EHR_NOTES}.failure.title`),
        description: (
          <TypedTrans
            i18nKey={`${TRANS_BASE_EHR_NOTES}.failure.description`}
            values={{
              action: actionText,
              name: selectedOrganization.name
            }}
          />
        ),
        variant: 'destructive',
        testIdKey: 'ehr-notes-updated-failure'
      })
      handleCloseEhrNotesModal(ehrConnectionStore)()
    } catch (_error) {
      ehrConnectionStore.setIsProcessing(false)

      // Use store's t function for translations
      const actionText =
        action === 'enable'
          ? ehrConnectionStore.t('common.status.enabled').toLowerCase()
          : ehrConnectionStore.t('common.status.disabled').toLowerCase()

      ehrConnectionStore.ui.toast({
        title: ehrConnectionStore.t(`${TRANS_BASE_EHR_NOTES}.failure.title`),
        description: (
          <TypedTrans
            i18nKey={`${TRANS_BASE_EHR_NOTES}.failure.description`}
            values={{
              action: actionText,
              name: selectedOrganization.name
            }}
          />
        ),
        variant: 'destructive',
        testIdKey: 'ehr-notes-updated-error'
      })
      handleCloseEhrNotesModal(ehrConnectionStore)()
    }
  }
}

/**
 * Handler for validating the onboarding step
 */
export const handleValidateStep = (
  ehrConnectionStore: EhrConnectionStore,
  organizationsStore: OrganizationsStore,
  isOnboarding: boolean
) => {
  return async (): Promise<StepValidationResult> => {
    if (isOnboarding) {
      return ehrConnectionStore.validateOnboardingStep(
        organizationsStore.allOrganizations || undefined
      )
    }
    return { isValid: true }
  }
}

/**
 * Handler for saving the onboarding step
 */
export const handleSaveStep = (ehrConnectionStore: EhrConnectionStore) => {
  return async (): Promise<boolean> => {
    return ehrConnectionStore.saveOnboardingStep()
  }
}

/**
 * Handler for checking if there are unsaved changes in the onboarding step
 */
export const handleHasUnsavedChanges = (
  ehrConnectionStore: EhrConnectionStore
) => {
  return (): boolean => {
    return ehrConnectionStore.hasUnsavedOnboardingChanges()
  }
}
