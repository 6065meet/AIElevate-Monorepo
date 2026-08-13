import { useMatches, useRouterState } from '@tanstack/react-router'
import { HomeIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  CollapsibleBreadcrumbs
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { routeIdToI18nKey } from '@/src/libs/helpers/routing'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { shouldShowBreadcrumb } from '@/src/types/routeDisplay'

const ROUTES_WITH_NO_LANDING_PAGE = ['/config']
// Matches numeric IDs (e.g., "123") or UUIDs (e.g., "550e8400-e29b-41d4-a716-446655440000")
const DYNAMIC_PARAM_PATTERN = /^\d+$|^[a-f0-9-]{36}$/

interface BreadcrumbSegment {
  i18nkeyprefix: string
  path: string
  tokens: Record<string, string>
}

/**
 * MainBreadcrumbs component displays breadcrumb navigation based on the current route.
 *
 * Breadcrumb suppression:
 * Routes can be configured to suppress breadcrumb display in `/src/types/routeDisplay.ts`
 * by setting a displayType (tab, modal, drawer, panel) or suppressBreadcrumb flag.
 *
 * - Tabs, modals, drawers, and panels do not show breadcrumbs
 * - Routes with suppressBreadcrumb: true do not show breadcrumbs
 * - All other routes show breadcrumbs by default
 *
 * Parent breadcrumb preservation:
 * When a route with suppressed breadcrumbs is active (e.g., a modal), the breadcrumb
 * will attempt to show the parent context by inferring it from the URL path structure.
 * This ensures users maintain navigational context even when viewing modal/tab content.
 */
export default function MainBreadcrumbs({
  showIfOnlyOneSegment = true,
  homeIcon = <HomeIcon />,
  homeLabel = 'routes.root.title',
  homeDisplay = 'none',
  homePath = '/',
  suffix
}: {
  showIfOnlyOneSegment?: boolean
  homeIcon?: React.ReactNode
  homeLabel?: TranslationKeysWithoutInterpolations
  homeDisplay?: 'none' | 'icon' | 'label' | 'both'
  homePath?: string
  suffix?: React.ReactNode
}) {
  const { t, tUnsafe, i18n } = useTypedI18n()
  const routeMatches = useMatches()
  const [navKey, setNavKey] = useState(0)
  const router = useRouterState()

  useEffect(() => {
    // This forces a re-render of the breadcrumbs when the pathname changes, so that the focus doesn't stay on an item inside that might have a tooltip.
    // See issue #AI-3018 for more details on why this behavior is necessary.
    setNavKey(prevKey => prevKey + 1)
  }, [router.location.pathname]) // Only run when the actual pathname changes

  const breadcrumbSegments: BreadcrumbSegment[] = routeMatches
    .filter(match => match.routeId !== '__root__')
    .reduce<BreadcrumbSegment[]>((segments, match) => {
      // Always include routes that should show breadcrumbs
      if (shouldShowBreadcrumb(match.staticData)) {
        segments.push({
          i18nkeyprefix: routeIdToI18nKey(match.routeId),
          path: match.pathname,
          tokens: match.params
        })
      }
      // If this route doesn't show breadcrumbs but has a parent-like path,
      // ensure parent is represented in breadcrumbs for context
      else {
        // Extract potential parent path by removing last segment
        // e.g., /claim-flow/123 -> /claim-flow
        const pathParts = match.pathname.split('/').filter(Boolean)

        // Walk up the path hierarchy to find the first non-dynamic segment
        // This ensures /claim-flow/123/tab shows /claim-flow, not /claim-flow/123
        for (let i = pathParts.length - 1; i > 0; i--) {
          const parentPath = `/${pathParts.slice(0, i).join('/')}`

          // Check if this parent path is already in segments
          const alreadyExists = segments.some(
            seg => seg.path === parentPath || seg.path === `${parentPath}/`
          )

          if (!alreadyExists) {
            // Check if this path segment looks dynamic (like an ID)
            // If it's dynamic, keep going up the tree
            const lastSegment = pathParts[i - 1]
            const looksLikeDynamicParam =
              DYNAMIC_PARAM_PATTERN.test(lastSegment)

            if (!looksLikeDynamicParam) {
              // This is a static path segment, add it as a breadcrumb
              // Use routeIdToI18nKey to ensure consistent key generation
              const parentI18nKey = routeIdToI18nKey(parentPath)
              segments.push({
                i18nkeyprefix: parentI18nKey,
                path: parentPath,
                tokens: {}
              })
              break // Only add one parent level
            }
          } else {
            break // Parent already exists, no need to continue
          }
        }
      }

      return segments
    }, [])

  const displayBreadcrumbText = (segment: BreadcrumbSegment) => {
    const breadcrumbOverride = `${segment.i18nkeyprefix}.breadcrumb`
    const title = `${segment.i18nkeyprefix}.title`
    return i18n.exists(breadcrumbOverride)
      ? tUnsafe(breadcrumbOverride, segment.tokens)
      : tUnsafe(title, segment.tokens)
  }

  if (!routeMatches) return null
  const finalHomePath = homePath || '/'
  const totalSegments =
    breadcrumbSegments.length + (homeDisplay !== 'none' ? 1 : 0)
  if (totalSegments === 1 && !showIfOnlyOneSegment) return null
  const hasExtraSegments = breadcrumbSegments.length > 0

  return (
    <nav
      key={navKey}
      aria-label={t('common.breadcrumbs')}
      className="relative flex-1"
    >
      <CollapsibleBreadcrumbs
        menu={{
          tooltip: { content: t('common.breadcrumbsMenuButtonTooltip') },
          buttonAriaLabel: t('common.breadcrumbsMenuButtonAriaLabel')
        }}
      >
        {homeDisplay !== 'none' &&
          !breadcrumbSegments.some(m => m.path === finalHomePath) && (
            <BreadcrumbItem>
              <BreadcrumbLink
                href={finalHomePath}
                aria-label={t(homeLabel)}
                className={homeDisplay === 'both' ? 'flex gap-2' : undefined}
              >
                {(homeDisplay === 'icon' || homeDisplay === 'both') && (
                  <span>{homeIcon}</span>
                )}
                {(homeDisplay === 'label' || homeDisplay === 'both') && (
                  <span>{t(homeLabel)}</span>
                )}
              </BreadcrumbLink>
              {hasExtraSegments && <BreadcrumbSeparator />}
            </BreadcrumbItem>
          )}

        {breadcrumbSegments.map((segment, index) => {
          const isLast = index === breadcrumbSegments.length - 1
          const breadcrumbContent = (
            <>
              {displayBreadcrumbText(segment)}
              {isLast && suffix}
            </>
          )
          return (
            <BreadcrumbItem key={segment.path}>
              {isLast || ROUTES_WITH_NO_LANDING_PAGE.includes(segment.path) ? (
                <BreadcrumbPage>{breadcrumbContent}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink href={segment.path}>
                  {breadcrumbContent}
                </BreadcrumbLink>
              )}
              {!isLast && <BreadcrumbSeparator />}
            </BreadcrumbItem>
          )
        })}
      </CollapsibleBreadcrumbs>
    </nav>
  )
}
