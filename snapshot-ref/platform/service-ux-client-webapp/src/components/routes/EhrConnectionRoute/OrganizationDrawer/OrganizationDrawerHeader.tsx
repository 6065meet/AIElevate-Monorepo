import { Button, Heading, Paragraph, Skeleton } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleClose } from './OrganizationDrawerLayout.handlers'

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
   * When true, shows a static "Unknown Organization" title instead of a skeleton
   * and hides the subtitle entirely
   */
  isNotFound?: boolean
}

/**
 * Reusable header component for organization drawer
 * Shows organization name with close button, consistent across all drawer views
 */
export function OrganizationDrawerHeader({
  organizationName,
  subtitle,
  isNotFound = false
}: OrganizationDrawerHeaderProps) {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  const closeAriaLabel = t('common.labels.close')
  const showSkeleton = !organizationName && !isNotFound
  return (
    <div className="flex items-start justify-between gap-4 py-6 pb-4 border-b">
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        {showSkeleton ? (
          <Skeleton className="h-6 w-64 mb-1" />
        ) : (
          <Heading level={2} variant="h5">
            {isNotFound
              ? t(
                  'routes.ehrConnection.organization.organizationId.unknownOrganization'
                )
              : organizationName}
          </Heading>
        )}
        {!isNotFound &&
          (showSkeleton ? (
            <Skeleton className="h-8 w-full" />
          ) : (
            subtitle && <Paragraph>{subtitle}</Paragraph>
          ))}
      </div>
      <Button
        variant="ghost"
        size="icon"
        iconAfter={<StandardIcon type="close" />}
        onPress={handleClose(ehrConnectionStore)}
        aria-label={closeAriaLabel}
        className="flex-shrink-0"
      />
    </div>
  )
}
