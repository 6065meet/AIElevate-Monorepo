import { useLocation, useMatchRoute, useNavigate } from '@tanstack/react-router'
import { ChevronRight, PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { ConnectionErrorBannerSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Alert, AlertContent, Button } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default observer(function ConnectionErrorBanner() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const matchRoute = useMatchRoute()
  const { rbacStore, dataPollerStore } = useStores()

  // Check if user can access ehr connection route to determine if we need organization status
  const canAccessEhrConnection = rbacStore.userCanAccessRoute('/ehr-connection')

  // Get organization status from store
  const organizationStatus = dataPollerStore.organizationStatusData
  const hasOrganizationStatusErrors = organizationStatus?.hasErrors === true

  // This banner is specifically for organization connection status errors.
  // Polling/refetch failures are tracked separately and should not show this UI,
  // otherwise users can see a false-positive banner while all org statuses are healthy.
  const showConnectionErrorBanner =
    canAccessEhrConnection &&
    hasOrganizationStatusErrors &&
    // Don't display the banner on auth test connection popups
    matchRoute({ to: '/entra/test-result' }) === false &&
    matchRoute({ to: '/saml/test-result' }) === false

  if (!showConnectionErrorBanner) {
    return null
  }

  return (
    <Alert
      variant="error"
      aria-live="assertive"
      // Full-width top banner: keep square corners and a bottom-only border
      className="rounded-none border-x-0 border-t-0 font-normal"
      testId={ConnectionErrorBannerSelectors.container}
    >
      <AlertContent
        className="flex flex-col gap-4 space-y-0 md:flex-row md:items-center md:justify-between"
        data-testid={ConnectionErrorBannerSelectors.errorNotice}
      >
        <div className="flex min-w-0 items-start gap-2">
          <div
            className="mt-0.5 shrink-0"
            data-testid={ConnectionErrorBannerSelectors.icon}
          >
            <PlugIcon size={20} />
          </div>
          <div className="min-w-0">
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

        {/* Go to Connections button */}
        {!location.pathname.startsWith('/ehr-connection') && (
          <div className="md:pl-4">
            <Button
              onClick={() => {
                navigate({ to: '/ehr-connection' })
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
      </AlertContent>
    </Alert>
  )
})
