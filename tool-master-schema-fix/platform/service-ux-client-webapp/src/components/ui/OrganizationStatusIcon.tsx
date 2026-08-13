import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { IconaCircleAlert, LoadingSpinner } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface OrganizationStatusIconProps {
  className?: string
  organizationStatus?: OrganizationDomain.OrganizationStatusCheckResponse | null
  isOrganizationStatusLoading?: boolean
  organizationStatusError?: string | boolean | null
}

export const OrganizationStatusIcon = ({
  className,
  organizationStatus,
  isOrganizationStatusLoading: isLoading,
  organizationStatusError: error,
  ...props
}: OrganizationStatusIconProps) => {
  const { t } = useTypedI18n()
  const baseClass = 'block'
  if (isLoading)
    return (
      <span className={cn(baseClass, 'relative w-6 h-0', className)} {...props}>
        <LoadingSpinner width="24px" aria-busy="true" block="parent" />
      </span>
    )
  if (error || organizationStatus?.hasErrors) {
    // API error strings and boolean flags are not translation keys; use a known translated label.
    const errorLabel = t('common.errors.errorTestingConnection')
    return (
      <span
        className={cn(baseClass, className)}
        role="alert"
        aria-label={errorLabel}
        title={errorLabel}
        {...props}
      >
        <IconaCircleAlert className="w-[24px] h-[24px]" />
      </span>
    )
  }
  return null
}
