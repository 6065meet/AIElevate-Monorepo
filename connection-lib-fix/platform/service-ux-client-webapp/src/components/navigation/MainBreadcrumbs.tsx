import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  CollapsibleBreadcrumbs
} from '@ailevate/design-system'
import { useMatches, useRouterState } from '@tanstack/react-router'
import { HomeIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { routeIdToI18nKey } from '@/src/libs/helpers/routing'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

const ROUTES_WITH_NO_LANDING_PAGE = ['/config']

interface BreadcrumbSegment {
  i18nkeyprefix: string
  path: string
  tokens: Record<string, string>
}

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
    .map(match => ({
      i18nkeyprefix: routeIdToI18nKey(match.routeId),
      path: match.pathname,
      tokens: match.params
    }))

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
