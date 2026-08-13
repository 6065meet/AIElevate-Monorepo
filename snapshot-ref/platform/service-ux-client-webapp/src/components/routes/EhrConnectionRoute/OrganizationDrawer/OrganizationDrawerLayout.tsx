import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { type ReactNode, useEffect, useMemo } from 'react'
import { Button } from '@/service-design-system'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  OrganizationDrawerContext,
  type OrganizationDrawerContextValue
} from './OrganizationDrawerContext'
import { OrganizationDrawerHeader } from './OrganizationDrawerHeader'
import { handleClose } from './OrganizationDrawerLayout.handlers'

export { useOrganizationDrawerContext } from './OrganizationDrawerContext'

interface OrganizationDrawerLayoutProps {
  children: ReactNode
}

const TRANS_BASE = 'routes.ehrConnection.organization.organizationId' as const

/**
 * Main layout component for the organization drawer
 * Handles display of organization data in summary and edit modes
 */
export const OrganizationDrawerLayout = observer(
  function OrganizationDrawerLayout({
    children
  }: OrganizationDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { organizationId } = useParams({ strict: false })
    const { ehrConnectionStore, organizationFilterStore } = useStores()

    // Find the organization data from the store
    const organization = useMemo(() => {
      return ehrConnectionStore.rowData?.find(org => org.id === organizationId)
    }, [ehrConnectionStore.rowData, organizationId])

    // Load organization data if not available
    useEffect(() => {
      if (!organization && organizationId) {
        // Trigger a data refresh
        void organizationFilterStore.init()
      }
    }, [organization, organizationId, organizationFilterStore])

    // Determine whether we've finished loading but the organization still can't be found
    const isOrganizationNotFound = useMemo(() => {
      return (
        organizationId !== undefined &&
        organization === undefined &&
        organizationFilterStore.hasOrganizationLoadCompleted &&
        !organizationFilterStore.isLoading
      )
    }, [
      organizationId,
      organization,
      organizationFilterStore.hasOrganizationLoadCompleted,
      organizationFilterStore.isLoading
    ])

    // Set the organization entity on the edit store when it's available
    // Only update when organization is defined - avoid clearing the store on
    // transient undefined states (e.g. during hot reload / re-renders before rowData settles)
    useEffect(() => {
      if (organization !== undefined) {
        ehrConnectionStore.editOrganizationStore.setOrganizationEntity(
          organization
        )
      }
    }, [organization, ehrConnectionStore.editOrganizationStore])

    const contextValue: OrganizationDrawerContextValue = {
      organization,
      editOrganizationStore: ehrConnectionStore.editOrganizationStore
    }

    return (
      <OrganizationDrawerContext.Provider value={contextValue}>
        <div className="flex flex-col h-full">
          {/* Header - consistent across all views */}
          <OrganizationDrawerHeader
            organizationName={organization?.name}
            subtitle={t(`${TRANS_BASE}.edit.description`)}
            isNotFound={isOrganizationNotFound}
          />

          {/* Content */}
          <div className="flex-1 screen:overflow-auto px-1">
            {isOrganizationNotFound ? (
              <DefaultError error={new Error(t(`${TRANS_BASE}.notFound`))} />
            ) : (
              children
            )}
          </div>

          {/* Footer - always show Close button */}
          <div className="flex justify-end gap-2 py-6 border-t">
            <Button
              variant="outline"
              onPress={handleClose(ehrConnectionStore)}
              aria-label={t('common.labels.close')}
            >
              {t('common.labels.close')}
            </Button>
          </div>
        </div>
      </OrganizationDrawerContext.Provider>
    )
  }
)
