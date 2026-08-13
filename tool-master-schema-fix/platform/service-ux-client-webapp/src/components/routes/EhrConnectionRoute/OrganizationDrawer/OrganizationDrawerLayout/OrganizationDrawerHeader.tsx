import type { ReactNode } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Heading, Paragraph, Skeleton } from '@/service-design-system'
import {
  DrawerCloseButton,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleClose } from './OrganizationDrawerLayout.handlers'

const TRANS_BASE = 'routes.ehrConnection.2.organization.organizationId' as const

interface OrganizationDrawerHeaderProps {
  /**
   * Organization name to display in header
   */
  organizationName?: string
  /**
   * Optional subtitle/description to show below the name
   */
  subtitle?: string
  /**
   * When true, renders skeletons for all standard header elements
   */
  isLoading?: boolean
  /**
   * When true, shows a static "Unknown Organization" title instead of a skeleton
   * and hides the subtitle entirely
   */
  isNotFound?: boolean
  /**
   * Optional actions menu shown before the close button
   */
  actionsMenu?: ReactNode
}

/**
 * Reusable header component for organization drawer
 * Shows organization name with close button, consistent across all drawer views
 */
export function OrganizationDrawerHeader({
  organizationName,
  subtitle,
  isLoading = false,
  isNotFound = false,
  actionsMenu
}: OrganizationDrawerHeaderProps) {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  const showSkeleton = isLoading || (!organizationName && !isNotFound)
  return (
    <DrawerSectionHeader
      actions={
        <>
          {actionsMenu}
          <DrawerCloseButton onPress={handleClose(ehrConnectionStore)} />
        </>
      }
    >
      <div className="flex flex-col gap-2">
        {showSkeleton ? (
          <Skeleton className="h-6 w-64 mb-1" />
        ) : (
          <Heading
            level={2}
            variant="h5"
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.drawerTitleKey
            }
          >
            {isNotFound
              ? t(`${TRANS_BASE}.unknownOrganization`)
              : organizationName}
          </Heading>
        )}
        {!isNotFound &&
          (showSkeleton ? (
            <Skeleton className="h-8 w-full" />
          ) : (
            subtitle && <Paragraph variant="caption">{subtitle}</Paragraph>
          ))}
      </div>
    </DrawerSectionHeader>
  )
}
