import { IconaCircleAlert, LoadingAnimation } from '@ailevate/design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface OrganizationStatusIconProps {
  className?: string
  organizationStatus?: any
  isOrganizationStatusLoading?: boolean
  organizationStatusError?: any
  [k: string]: any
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
        <LoadingAnimation width="24px" aria-busy="true" block="parent" />
      </span>
    )
  if (error || organizationStatus?.hasErrors) {
    const errorMessage = error?.message || organizationStatus?.error || 'error'
    return (
      <span
        className={cn(baseClass, className)}
        role="alert"
        aria-label={t(errorMessage)}
        title={t(errorMessage)}
        {...props}
      >
        <IconaCircleAlert className="w-[24px] h-[24px]" />
      </span>
    )
  }
  return null
}
