import { IconaCircleAlert, LoadingAnimation } from '@ailevate/design-system'
import type { HeathCheckDomain } from '@/library-common-resources/validators/domains/HealthCheck'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface HealthStatusIconProps {
  className?: string
  healthStatus?: HeathCheckDomain.HeathCheckStatusGetResponse | null
  isHealthStatusLoading?: boolean
  healthStatusErrorMessage?: string | null
  [k: string]: any
}

export const HealthStatusIcon = ({
  className,
  healthStatus,
  isHealthStatusLoading,
  healthStatusErrorMessage,
  ...props
}: HealthStatusIconProps) => {
  const { t, tUnsafe } = useTypedI18n()

  if (isHealthStatusLoading)
    return (
      <div className={cn('relative w-12 h-0', className)} {...props}>
        <LoadingAnimation aria-busy="true" block="parent" />
      </div>
    )
  if (healthStatusErrorMessage)
    return (
      <div
        className={className}
        role="alert"
        aria-label={tUnsafe(healthStatusErrorMessage)}
        title={tUnsafe(healthStatusErrorMessage)}
        {...props}
      >
        <IconaCircleAlert className="w-[24px] h-[24px]" />
      </div>
    )
  if (healthStatus && healthStatus.status !== 'healthy')
    return (
      <div
        className={className}
        role="alert"
        aria-label={t('routes.healthStatus.statusLabel', {
          status: healthStatus.status
        })}
        title={t('routes.healthStatus.statusLabel', {
          status: healthStatus.status
        })}
        {...props}
      >
        <IconaCircleAlert className="w-[24px] h-[24px]" />
      </div>
    )
  return null
}
