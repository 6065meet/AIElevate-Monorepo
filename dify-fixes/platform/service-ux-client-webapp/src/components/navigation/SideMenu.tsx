import { useMatches } from '@tanstack/react-router'
import {
  FileCheck2,
  HeartPulseIcon,
  LayoutDashboardIcon,
  SquareIcon,
  Wrench,
  Zap
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type React from 'react'
import { SideMenuSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Link } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { HealthStatusIcon } from '../ui/HealthStatusIcon'
import { OrganizationStatusIcon } from '../ui/OrganizationStatusIcon'
import './SideMenu.css'
import { useStores } from '@/src/hooks/useStores'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { useGetHealthStatusQuery } from '@/src/queries/useGetHealthStatusQuery'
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
    const { userStore, dataPollerStore } = useStores()
    const EHR_CONNECTION_ROUTE: ValidRoutePath = '/ehr-connection'
    const HEALTH_STATUS_ROUTE: ValidRoutePath = '/health-status'
    const routeMatches = useMatches()

    // Check if user can access routes to determine if we need to poll for status
    const canAccessHealthStatus =
      userStore.currentUserCanAccessRoute(HEALTH_STATUS_ROUTE)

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
        route: '/dashboard' as const,
        iconBefore: <LayoutDashboardIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-dashboard'
      },
      {
        labelKey: 'routes.ehrConnection.title' as const,
        route: EHR_CONNECTION_ROUTE,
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
        route: '/true-pay' as const,
        iconBefore: <SquareIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-true-pay'
      },
      {
        labelKey: 'routes.claimFlow.title' as const,
        route: '/claim-flow' as const,
        iconBefore: <FileCheck2 className="w-4 h-4 inline" />,
        testidKey: 'side-menu-claim-flow'
      },
      {
        labelKey: 'routes.healthStatus.title' as const,
        route: '/health-status' as const,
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
        route: '/config' as const,
        iconBefore: <Wrench className="w-4 h-4 inline" />,
        testidKey: 'side-menu-config'
      }
    ].filter(item => {
      return userStore.currentUserCanAccessRoute(item.route)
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
