import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { type ReactNode, useEffect, useMemo } from 'react'
import { DefaultError, Skeleton } from '@/service-design-system'
import {
  DrawerContainer,
  DrawerContent,
  DrawerFooter
} from '@/src/components/ui/DrawerLayout'
import { Loader } from '@/src/components/ui/Loader'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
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
  /**
   * Optional footer content rendered inside a `DrawerFooter` at the bottom of
   * the drawer, within the context provider. When omitted, no footer is rendered.
   */
  footer?: ReactNode
}

const TRANS_BASE = 'routes.ehrConnection.2.organization.organizationId' as const

const SectionSkeleton = ({ fieldCount = 4 }: { fieldCount?: number }) => (
  <div className="flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <Skeleton className="h-5 w-40 rounded" />
      <Skeleton className="h-8 w-16 rounded-md" />
    </div>
    {Array.from({ length: fieldCount }, (_, i) => `field-${i}`).map(key => (
      <div key={key} className="flex flex-col gap-1">
        <Skeleton className="h-3.5 w-24 rounded" />
        <Skeleton className="h-4 w-48 rounded" />
      </div>
    ))}
  </div>
)

/**
 * Main layout component for the organization drawer
 * Handles display of organization data in summary and edit modes
 */
export const OrganizationDrawerLayout = observer(
  function OrganizationDrawerLayout({
    children,
    footer
  }: OrganizationDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { organizationId } = useParams({ strict: false })
    const { ehrConnectionStore, organizationsStore } = useStores()
    // Technical error details are only shown to admins
    const isAdmin = useIsAdmin()

    // Resolve the organization from the full source dataset rather than the
    // grid's currently-displayed rows. `rowData` is narrowed by the grid's
    // active global search / filters, so after renaming an organization to a
    // value that no longer matches the active search, it drops out of `rowData`
    // and the drawer would falsely report it as not found (AI-14054). The full
    // source list (used by the save path too) always contains it by id.
    const organization = useMemo(() => {
      return organizationId
        ? ehrConnectionStore.getOrganizationById(organizationId)
        : undefined
    }, [ehrConnectionStore.organizationRows, organizationId])

    // Load organization data if not available
    useEffect(() => {
      if (!organization && organizationId) {
        // Trigger a data refresh
        void organizationsStore.init()
      }
    }, [organization, organizationId, organizationsStore])

    // Stable alias - allows useEffect deps and useMemo to reference the same object
    // MobX tracks observables accessed during render (like isEditTransitioning below)
    const editOrganizationStore = ehrConnectionStore.editOrganizationStore

    // Set the organization entity on the edit store when it's available
    // Only update when organization is defined - avoid clearing the store on
    // transient undefined states (e.g. during hot reload / re-renders before rowData settles)
    useEffect(() => {
      if (organization !== undefined) {
        editOrganizationStore.setOrganizationEntity(organization)
      }
    }, [organization, editOrganizationStore])

    // Read from the store so MobX tracks the observable and re-renders when it changes
    const isEditTransitioning = editOrganizationStore.isEditTransitioning

    const contextValue: OrganizationDrawerContextValue = useMemo(
      () => ({
        organization,
        editOrganizationStore,
        isEditTransitioning,
        setEditTransitioning: (val: boolean) =>
          editOrganizationStore.setEditTransitioning(val)
      }),
      [organization, editOrganizationStore, isEditTransitioning]
    )

    return (
      <OrganizationDrawerContext.Provider value={contextValue}>
        <DrawerContainer>
          {/* Header - consistent across all views */}
          <Loader
            stores={[
              organizationsStore.initialLoader,
              ehrConnectionStore.gridLoader
            ]}
            loadingComponent={<OrganizationDrawerHeader isLoading={true} />}
            errorComponent={
              <OrganizationDrawerHeader
                organizationName={t(`${TRANS_BASE}.edit.title`)}
                subtitle={t(`${TRANS_BASE}.edit.description`)}
                isNotFound={true}
              />
            }
          >
            <OrganizationDrawerHeader
              organizationName={t(`${TRANS_BASE}.edit.title`)}
              subtitle={t(`${TRANS_BASE}.edit.description`)}
              actionsMenu={
                organization ? (
                  <OrganizationDrawerActionsMenu organization={organization} />
                ) : undefined
              }
            />
          </Loader>

          {/* Content */}
          <DrawerContent>
            <Loader
              stores={[
                organizationsStore.initialLoader,
                ehrConnectionStore.gridLoader
              ]}
              loadingComponent={
                <div className="flex flex-col gap-8 pt-4">
                  <SectionSkeleton fieldCount={5} />
                  <SectionSkeleton fieldCount={4} />
                </div>
              }
            >
              {organization ? (
                children
              ) : (
                <DefaultError
                  error={new Error(t(`${TRANS_BASE}.notFound`))}
                  showDetails={isAdmin}
                />
              )}
            </Loader>
          </DrawerContent>

          {/* Optional footer — rendered inside provider so children can access context.
               empty:hidden hides the DrawerFooter shell when the child component returns null. */}
          {footer && (
            <DrawerFooter className="empty:hidden">
              <Loader
                stores={[
                  organizationsStore.initialLoader,
                  ehrConnectionStore.gridLoader
                ]}
                loadingComponent={
                  <div className="flex flex-row p-4 justify-end">
                    <Skeleton className="h-6 w-32 rounded" />
                  </div>
                }
                errorComponent={null} // If there's an error loading the organization, we don't show any footer actions
              >
                {footer}
              </Loader>
            </DrawerFooter>
          )}
        </DrawerContainer>
      </OrganizationDrawerContext.Provider>
    )
  }
)
