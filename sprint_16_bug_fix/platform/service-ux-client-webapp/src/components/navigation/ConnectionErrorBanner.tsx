import { Button } from '@ailevate/design-system'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { ChevronRight, PlugIcon } from 'lucide-react'
import { useOrganizationStatusPoller } from '@/src/hooks/useOrganizationStatusPoller'
import { usePermissions } from '@/src/hooks/usePermissions'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default function ConnectionErrorBanner() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUserCanAccessRoute } = usePermissions()
  const EHR_CONNECTION_ROUTE = '/ehr-connection' as const
  // Check if user can access ehr connection route to determine if we need organization status
  const canAccessEhrConnection = currentUserCanAccessRoute(EHR_CONNECTION_ROUTE)

  // Organization status check hook to control error banner
  const { data: organizationStatus, isError: isOrganizationStatusError } =
    useOrganizationStatusPoller({ enabled: canAccessEhrConnection })

  // Control error banner based on organization status check and current route
  const showConnectionErrorBanner =
    canAccessEhrConnection &&
    (isOrganizationStatusError || organizationStatus?.hasErrors === true)

  if (!showConnectionErrorBanner) {
    return null
  }

  return (
    <div className="flex relative" role="alert" aria-live="assertive">
      <div className="error-notice text-sm p-4 bg-[#F8D4D4] dark:bg-[#582424] border-b border-b-[#DC2626] dark:border-b-[#ad6666] flex-1">
        <div className="flex items-center gap-2">
          <div className="mr-2">
            <PlugIcon size={20} />
          </div>
          <div className="flex-1">
            <div className="font-bold">
              {t(
                'routes.ehrConnection.createOrganization.steps.connect.failure.title'
              )}
            </div>
            <p className="pt-2">
              {t('routes.ehrConnection.testConnection.dashboardDescription')}
            </p>
          </div>
        </div>
      </div>

      {/* Go to Connections button */}
      {!location.pathname.startsWith(EHR_CONNECTION_ROUTE) && (
        <div className="absolute right-4 top-0 bottom-0 flex items-center">
          <Button
            onClick={() => {
              navigate({ to: EHR_CONNECTION_ROUTE })
            }}
            variant="destructive"
            size="lg"
            iconAfter={<ChevronRight size={20} />}
          >
            {t('common.labels.goToConnections')}
          </Button>
        </div>
      )}
    </div>
  )
}
