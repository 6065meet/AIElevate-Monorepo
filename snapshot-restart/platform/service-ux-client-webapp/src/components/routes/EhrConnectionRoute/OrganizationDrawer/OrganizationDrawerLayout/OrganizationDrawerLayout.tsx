import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState
} from 'react'
import {
  DrawerContainer,
  DrawerContent
} from '@/src/components/ui/DrawerLayout'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  OrganizationDrawerContext,
  type OrganizationDrawerContextValue
} from '../OrganizationDrawerContext'
import { OrganizationDrawerActionsMenu } from './OrganizationDrawerActionsMenu'
import { OrganizationDrawerHeader } from './OrganizationDrawerHeader'

export { useOrganizationDrawerContext } from '../OrganizationDrawerContext'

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

    const [isEditTransitioning, setIsEditTransitioning] = useState(false)
    const setEditTransitioning = useCallback(
      (val: boolean) => setIsEditTransitioning(val),
      []
    )

    const contextValue: OrganizationDrawerContextValue = useMemo(
      () => ({
        organization,
        editOrganizationStore: ehrConnectionStore.editOrganizationStore,
        isEditTransitioning,
        setEditTransitioning
      }),
      [
        organization,
        ehrConnectionStore.editOrganizationStore,
        isEditTransitioning,
        setEditTransitioning
      ]
    )

    return (
      <OrganizationDrawerContext.Provider value={contextValue}>
        <DrawerContainer>
          {/* Header - consistent across all views */}
          <OrganizationDrawerHeader
            organizationName={t(`${TRANS_BASE}.edit.title`)}
            subtitle={t(`${TRANS_BASE}.edit.description`)}
            isNotFound={isOrganizationNotFound}
            actionsMenu={
              organization ? (
                <OrganizationDrawerActionsMenu organization={organization} />
              ) : undefined
            }
          />

          {/* Content */}
          <DrawerContent>
            {isOrganizationNotFound ? (
              <DefaultError error={new Error(t(`${TRANS_BASE}.notFound`))} />
            ) : (
              children
            )}
          </DrawerContent>
        </DrawerContainer>
      </OrganizationDrawerContext.Provider>
    )
  }
)
