import { useMatches } from '@tanstack/react-router'
import {
  FileCheck2,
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
import { OrganizationStatusIcon } from '../ui/OrganizationStatusIcon'
import './SideMenu.css'
import { useStores } from '@/src/hooks/useStores'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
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

    // Get organization status from store
    const organizationStatus = dataPollerStore.organizationStatusData
    const isOrganizationStatusLoading =
      dataPollerStore.isOrganizationStatusPollerLoading
    const organizationStatusErrorFromQuery =
      dataPollerStore.organizationStatusPollerError

    const organizationStatusError =
      organizationStatusErrorFromQuery || organizationStatus?.hasErrors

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
        className="absolute w-2 h-2 rounded-full top-[-6px] right-[-6px] bg-token-error-icon"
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

    const navItems = [
      {
        labelKey: 'routes.dashboard.title' as const,
        route: '/dashboard',
        iconBefore: <LayoutDashboardIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-dashboard'
      },
      {
        labelKey: 'routes.claimFlow.title' as const,
        route: '/claim-flow',
        iconBefore: <FileCheck2 className="w-4 h-4 inline" />,
        testidKey: 'side-menu-claim-flow'
      },
      {
        labelKey: 'routes.truePay.title' as const,
        route: '/true-pay',
        iconBefore: <IconaScrollCheck className="w-4 h-4 inline" />,
        testidKey: 'side-menu-true-pay'
      },
      {
        labelKey: 'routes.ehrConnection.title' as const,
        route: '/ehr-connection',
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
        labelKey: 'routes.emailDigest.title' as const,
        route: '/email-digest',
        iconBefore: <MailIcon className="w-4 h-4 inline" />,
        testidKey: 'side-menu-email-digest'
      },
      {
        labelKey: 'routes.config.title' as const,
        route: '/config',
        iconBefore: <Wrench className="w-4 h-4 inline" />,
        testidKey: 'side-menu-config'
      }
    ] satisfies NavItem[]

    const accessibleNavItems = navItems.filter(item => {
      return rbacStore.userCanAccessRoute(item.route)
    })

    // nav py collapses on short viewports (mobile landscape): the breathing
    // room is right on tall screens but pushes the rail into overflow when
    // height is scarce
    return (
      <nav
        className={`flex flex-col gap-2 py-4 [@media(max-height:500px)]:py-1 ${className}`}
      >
        {accessibleNavItems.map(item => (
          <Link
            key={item.route}
            testIdKey={item.testidKey}
            variant="ghost"
            aria-label={t(item.labelKey)}
            href={item.route}
            // Geometry keeps every icon at the same x in both states:
            // expanded is a full-width, left-aligned button whose px-2.5
            // puts the icon 10px in; the rail pill is a centered square
            // 36px button whose (36-16)/2 centering puts the icon at the
            // same 10px. The rail style only applies at rest (the parent
            // passes a lagging presentation state), so mid-animation
            // content stays left-aligned and can't push the icon past the
            // left edge.
            className={cn(
              'side-menu-button font-medium',
              isRailView ? 'w-9 px-0' : 'w-full justify-start px-2.5',
              {
                // Ring color must contrast the active bg in BOTH modes:
                // black on the pale-orange light bg, white on the navy
                // dark bg (ring-black alone was invisible in dark mode).
                'bg-token-nav-active-bg text-token-nav-text data-[hovered]:bg-token-nav-active-bg data-[hovered]:text-token-nav-text data-[focus-visible]:ring-black dark:data-[focus-visible]:ring-white data-[focus-visible]:dark:ring-offset-2':
                  isActive(item)
              }
            )}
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
