import { useMatches } from '@tanstack/react-router'
import {
  FileCheck2,
  HeartPulseIcon,
  LayoutDashboardIcon,
  MailIcon,
  Wrench,
  Zap
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type React from 'react'
import { SideMenuSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { IconaScrollCheck, Link } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { HealthStatusIcon } from '../ui/HealthStatusIcon'
import { OrganizationStatusIcon } from '../ui/OrganizationStatusIcon'
import './SideMenu.css'
import { useStores } from '@/src/hooks/useStores'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { useGetHealthStatusQuery } from '@/src/queries/useGetHealthStatusQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'

interface NavItem {
  labelKey: TranslationKeysWithoutInterpolations
  route: ValidRoutePath
  iconBefore: React.ReactNode
  iconAfter?: React.ReactNode
  testidKey: string
  count?: number
}

interface SideMenuProps {
  isRailView?: boolean
  className?: string
}

export default observer(
  ({ isRailView = false, className = '' }: SideMenuProps) => {
    const { t } = useTypedI18n()
    const { rbacStore, dataPollerStore } = useStores()
    const routeMatches = useMatches()

    // Check if user can access routes to determine if we need to poll for status
    const canAccessHealthStatus = rbacStore.userCanAccessRoute(
      ROUTES.HEALTH_STATUS
    )

    // Get organization status from store
    const organizationStatus = dataPollerStore.organizationStatusData
    const isOrganizationStatusLoading =
      dataPollerStore.isOrganizationStatusPollerLoading
    const organizationStatusErrorFromQuery =
      dataPollerStore.organizationStatusPollerError

    // Add health status polling - only enabled if user can access health status
    const {
      data: healthStatus,
      isLoading: isHealthStatusLoading,
      error: healthStatusErrorFromQuery
    } = useGetHealthStatusQuery({}, { enabled: canAccessHealthStatus })

    const organizationStatusError =
      organizationStatusErrorFromQuery || organizationStatus?.hasErrors

    const getHealthStatusError = () => {
      if (healthStatusErrorFromQuery?.message) {
        return healthStatusErrorFromQuery.message
      }

      if (healthStatus?.status !== 'healthy') {
        return 'error'
      }

      return null
    }

    const isActive = (item: NavItem) => {
      const match = routeMatches.find(match => match.routeId === item.route)
      if (match) {
        return true
      }
      // Check if the current route is a child of the item route
      const isChildRoute = routeMatches.some(match => {
        return (
          match.routeId.startsWith(item.route) && match.routeId !== item.route
        )
      })
      return isChildRoute
    }
    const RedDot = () => (
      <span
        className="absolute w-2 h-2 rounded-full top-[-6px] right-[-6px] bg-[#DC2626]"
        data-testid={SideMenuSelectors.errorIndicator}
      />
    )
    const ZapError = () => (
      <span
        className="relative"
        data-testid={SideMenuSelectors.icon}
        data-testid-key={SideMenuSelectors.ehrConnectionIconKey}
      >
        <Zap className="w-4 h-4 inline" />
        <RedDot />
      </span>
    )
    const HeartPulseError = () => (
      <span
        className="relative"
        data-testid={SideMenuSelectors.icon}
        data-testid-key={SideMenuSelectors.healthStatusIconKey}
      >
        <HeartPulseIcon className="w-4 h-4 inline" />
        <RedDot />
      </span>
    )

    const navItems: NavItem[] = [
      {
        labelKey: 'routes.dashboard.title' as const,
        route: ROUTES.DASHBOARD,
        iconBefore: <LayoutDashboardIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-dashboard'
      },
      {
        labelKey: 'routes.ehrConnection.title' as const,
        route: ROUTES.EHR_CONNECTION,
        iconBefore:
          organizationStatusError && isRailView ? (
            <ZapError />
          ) : (
            <span
              data-testid={SideMenuSelectors.icon}
              data-testid-key={SideMenuSelectors.ehrConnectionIconKey}
            >
              <Zap className="w-4 h-4 inline" />
            </span>
          ),
        iconAfter: !isRailView ? (
          <OrganizationStatusIcon
            organizationStatus={organizationStatus}
            isOrganizationStatusLoading={isOrganizationStatusLoading}
            organizationStatusError={organizationStatusError}
          />
        ) : undefined,
        testidKey: 'side-menu-ehr-connection'
      },
      {
        labelKey: 'routes.truePay.title' as const,
        route: ROUTES.TRUE_PAY,
        iconBefore: <IconaScrollCheck className="w-4 h-4 inline" />,
        testidKey: 'side-menu-true-pay'
      },
      {
        labelKey: 'routes.claimFlow.title' as const,
        route: ROUTES.CLAIM_FLOW_BASE,
        iconBefore: <FileCheck2 className="w-4 h-4 inline" />,
        testidKey: 'side-menu-claim-flow'
      },
      {
        labelKey: 'routes.emailDigest.title' as const,
        route: ROUTES.EMAIL_DIGEST,
        iconBefore: <MailIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-email-digest'
      },
      {
        labelKey: 'routes.healthStatus.title' as const,
        route: ROUTES.HEALTH_STATUS,
        iconBefore:
          getHealthStatusError() && isRailView ? (
            <HeartPulseError />
          ) : (
            <span
              data-testid={SideMenuSelectors.icon}
              data-testid-key={SideMenuSelectors.healthStatusIconKey}
            >
              <HeartPulseIcon className="w-4 h-4 inline" />
            </span>
          ),
        iconAfter: !isRailView ? (
          <HealthStatusIcon
            healthStatus={healthStatus}
            isHealthStatusLoading={isHealthStatusLoading}
            healthStatusErrorMessage={getHealthStatusError()}
          />
        ) : undefined,
        testidKey: 'side-menu-health-status'
      },
      {
        labelKey: 'routes.config.title' as const,
        route: ROUTES.CONFIG,
        iconBefore: <Wrench className="w-4 h-4 inline" />,
        testidKey: 'side-menu-config'
      }
    ].filter(item => {
      return rbacStore.userCanAccessRoute(item.route)
    })

    return (
      <nav
        className={`flex flex-col gap-2 py-4 ${isRailView ? 'px-1' : ''} ${className}`}
      >
        {navItems.map(item => (
          <Link
            key={item.route}
            testIdKey={item.testidKey}
            variant="ghost"
            size={isRailView ? 'icon' : undefined}
            aria-label={t(item.labelKey)}
            href={item.route}
            className={cn('side-menu-button w-full px-2 font-medium', {
              'bg-[#FDE7D3] text-[#252525] dark:bg-[#FDE7D3] dark:text-[#252525] data-[hovered]:bg-[#FDE7D3] data-[hovered]:text-[#252525] data-[focus-visible]:ring-black data-[focus-visible]:dark:ring-offset-2':
                isActive(item)
            })}
            iconBefore={item.iconBefore}
            iconAfter={item.iconAfter}
          >
            {isRailView ? null : t(item.labelKey)}
          </Link>
        ))}
      </nav>
    )
  }
)
