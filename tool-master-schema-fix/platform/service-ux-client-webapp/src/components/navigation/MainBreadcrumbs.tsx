import { HomeIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  CollapsibleBreadcrumbs
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

/**
 * MainBreadcrumbs component displays breadcrumb navigation based on the BreadcrumbStore.
 *
 * Components register breadcrumbs using the Page wrapper component, which automatically
 * handles registration on mount and cleanup on unmount.
 *
 * The store manages the breadcrumb trail and automatically sorts them by order.
 *
 * Example usage in a route component:
 * ```tsx
 * import Page from '@/src/components/ui/Page'
 *
 * <Page breadcrumb={{ label: t('routes.myRoute.title'), navigation: '/my-page' }}>
 *   <PageContent>...</PageContent>
 * </Page>
 * ```
 */
const MainBreadcrumbs = observer(function MainBreadcrumbs({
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
  const { t } = useTypedI18n()
  const { breadcrumbStore } = useStores()
  // Get the current breadcrumbs from the store, which is already sorted by order
  const breadcrumbs = breadcrumbStore.breadcrumbs
  const finalHomePath = homePath || '/'

  const totalSegments = breadcrumbs.length + (homeDisplay !== 'none' ? 1 : 0)
  if (totalSegments === 0) return null
  if (totalSegments === 1 && !showIfOnlyOneSegment) return null

  const hasExtraSegments = breadcrumbs.length > 0

  return (
    <nav
      aria-label={t('common.breadcrumbs')}
      // whitespace-nowrap (inherited by every segment) keeps the page title
      // on one line when the header gets narrow — a word-wrapped title read
      // as broken, and single-line segments also measure stably for
      // CollapsibleBreadcrumbs' own collapse logic.
      className="relative flex-1 whitespace-nowrap"
      data-testid-key="main-breadcrumbs"
    >
      <CollapsibleBreadcrumbs
        data-testid-key="main-breadcrumbs"
        menu={{
          tooltip: { content: t('common.breadcrumbsMenuButtonTooltip') },
          buttonAriaLabel: t('common.breadcrumbsMenuButtonAriaLabel')
        }}
      >
        {homeDisplay !== 'none' &&
          !breadcrumbs.some(b => b.navigation?.to === finalHomePath) && (
            <BreadcrumbItem>
              <BreadcrumbLink
                href={finalHomePath}
                aria-label={t(homeLabel)}
                className={homeDisplay === 'both' ? 'flex gap-2' : undefined}
                data-testid-key="home"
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

        {breadcrumbs.map((breadcrumb, index) => {
          const isLast = index === breadcrumbs.length - 1
          const breadcrumbContent = (
            <>
              {breadcrumb.label}
              {isLast && suffix}
            </>
          )
          // Determine if we should show a link
          // If showLink is explicitly set to true or false, use that value
          // Otherwise (undefined or 'auto'), show link for all except last breadcrumb
          const shouldShowLink =
            Boolean(breadcrumb.navigation) &&
            (breadcrumb.showLink === true ||
              ((breadcrumb.showLink === undefined ||
                breadcrumb.showLink === 'auto') &&
                !isLast))

          // Generate a consistent ID from the href
          const breadcrumbId =
            breadcrumb.href.replace(/\//g, '-').replace(/^-/, '') ||
            `breadcrumb-${index}`

          return (
            <BreadcrumbItem key={breadcrumbId}>
              {shouldShowLink ? (
                <BreadcrumbLink
                  href={breadcrumb.href}
                  data-testid-key={breadcrumbId}
                >
                  {breadcrumbContent}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage data-testid-key={breadcrumbId}>
                  {breadcrumbContent}
                </BreadcrumbPage>
              )}
              {!isLast && <BreadcrumbSeparator />}
            </BreadcrumbItem>
          )
        })}
      </CollapsibleBreadcrumbs>
    </nav>
  )
})

export default MainBreadcrumbs
