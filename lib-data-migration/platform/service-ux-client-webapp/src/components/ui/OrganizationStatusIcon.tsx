import { IconaCircleAlert, LoadingAnimation } from '@ailevate/design-system'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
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
  const { tUnsafe } = useTypedI18n()
  const baseClass = 'block'
  if (isLoading)
    return (
      <span className={cn(baseClass, 'relative w-6 h-0', className)} {...props}>
        <LoadingAnimation width="24px" aria-busy="true" block="parent" />
      </span>
    )
  if (error || organizationStatus?.hasErrors) {
    const errorMessage =
      (typeof error === 'string' ? error : null) ||
      organizationStatus?.error ||
      'error'
    return (
      <span
        className={cn(baseClass, className)}
        role="alert"
        aria-label={tUnsafe(errorMessage)}
        title={tUnsafe(errorMessage)}
        {...props}
      >
        <IconaCircleAlert className="w-[24px] h-[24px]" />
      </span>
    )
  }
  return null
}
