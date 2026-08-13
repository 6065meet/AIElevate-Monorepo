import { useLocation, useNavigate } from '@tanstack/react-router'
import { ChevronRight, PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { ConnectionErrorBannerSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'

export default observer(function ConnectionErrorBanner() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const { userStore, dataPollerStore } = useStores()

  // Check if user can access ehr connection route to determine if we need organization status
  const canAccessEhrConnection = userStore.currentUserCanAccessRoute(
    ROUTES.EHR_CONNECTION
  )

  // Get organization status from store
  const organizationStatus = dataPollerStore.organizationStatusData
  const isOrganizationStatusError =
    dataPollerStore.organizationStatusPollerError !== null

  // Control error banner based on organization status check and current route
  const showConnectionErrorBanner =
    canAccessEhrConnection &&
    (isOrganizationStatusError || organizationStatus?.hasErrors === true)

  if (!showConnectionErrorBanner) {
    return null
  }

  return (
    <div
      className="flex relative"
      role="alert"
      aria-live="assertive"
      data-testid={ConnectionErrorBannerSelectors.container}
    >
      <div
        className="error-notice text-sm p-4 bg-[#F8D4D4] dark:bg-[#582424] border-b border-b-[#DC2626] dark:border-b-[#ad6666] flex-1"
        data-testid={ConnectionErrorBannerSelectors.errorNotice}
      >
        <div className="flex items-center gap-2">
          <div
            className="mr-2"
            data-testid={ConnectionErrorBannerSelectors.icon}
          >
            <PlugIcon size={20} />
          </div>
          <div className="flex-1">
            <div
              className="font-bold"
              data-testid={ConnectionErrorBannerSelectors.title}
            >
              {t(
                'routes.ehrConnection.createOrganization.steps.connect.failure.title'
              )}
            </div>
            <p
              className="pt-2"
              data-testid={ConnectionErrorBannerSelectors.description}
            >
              {t('routes.ehrConnection.testConnection.dashboardDescription')}
            </p>
          </div>
        </div>
      </div>

      {/* Go to Connections button */}
      {!location.pathname.startsWith(ROUTES.EHR_CONNECTION) && (
        <div className="absolute right-4 top-0 bottom-0 flex items-center">
          <Button
            onClick={() => {
              navigate({ to: ROUTES.EHR_CONNECTION })
            }}
            variant="destructive"
            size="lg"
            iconAfter={<ChevronRight size={20} />}
            testIdKey={ConnectionErrorBannerSelectors.goToConnectionsButton}
          >
            {t('common.labels.goToConnections')}
          </Button>
        </div>
      )}
    </div>
  )
})
