import { useRouterState } from '@tanstack/react-router'
import { HelpCircleIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { BasicHeader, ExternalLink, Link } from '@/service-design-system'
import { OrganizationPicker } from '@/src/components/organization-picker/OrganizationPicker'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { ValidRoutePath } from '@/src/types/router'
import ConnectionErrorBanner from './ConnectionErrorBanner'
import MainBreadcrumbs from './MainBreadcrumbs'
import UserMenu from './UserMenu'

const ENTRA_TEST_RESULT_ROUTE = '/entra/test-result' satisfies ValidRoutePath
const SAML_TEST_RESULT_ROUTE = '/saml/test-result' satisfies ValidRoutePath
const LOGIN_ROUTE = '/login' satisfies ValidRoutePath

/**
 * How the header lays out its three pieces (breadcrumbs, org picker,
 * help/account cluster), from roomiest to most cramped:
 * - 'row': everything on one line
 * - 'pickerBelow': org picker moves to its own line under the rest
 * - 'stacked': cluster (right-aligned), then breadcrumbs, then picker,
 *   each on their own line
 */
type HeaderLayout = 'row' | 'pickerBelow' | 'stacked'

/** Horizontal gap-4 between the pieces when they share a row */
const HEADER_ROW_GAP_PX = 16

/**
 * Downgrade this many pixels BEFORE the breadcrumbs actually clip: the
 * clipped-state comparison works on integer scrollWidth (±1px) and the
 * layout switch lands a frame after the squeeze, so waiting for real
 * clipping visibly shaves the last letter first.
 */
const HEADER_CLIP_BUFFER_PX = 4

/**
 * Picks the header layout from real widths — a container media query or
 * breakpoint can't decide this, because the breadcrumb trail's width varies
 * per route and the picker's with the selected org.
 *
 * Anti-flicker design. Live "does everything fit?" re-measurement cannot
 * work here: CollapsibleBreadcrumbs adapts its own width to whatever room
 * the current layout gives it (collapsing crumbs into a menu), so the
 * measured widths legitimately differ between layouts and a symmetric
 * decision oscillates at the boundary. Instead, mirroring the design
 * system's useStackedInputs:
 * - A DOWNGRADE (tighter layout) triggers on an observed fact: the
 *   breadcrumbs are being clipped (scrollWidth > clientWidth), meaning the
 *   current row cannot host everything even after the breadcrumbs' own
 *   collapsing has done what it can.
 * - The width the row WOULD have needed is recorded at that moment.
 * - An UPGRADE (roomier layout) happens only when the container grows past
 *   that recorded requirement — a comparison against a constant, immune to
 *   layout-dependent re-measurement.
 * Requirements only ever ratchet upward (Math.max), so a downgrade can
 * never be followed by an upgrade at the same width: the state machine
 * cannot cycle. Recorded requirements reset on navigation, when new page
 * content invalidates them.
 */
function useHeaderLayout(pathname: string) {
  const containerRef = useRef<HTMLDivElement>(null)
  const breadcrumbsOuterRef = useRef<HTMLDivElement>(null)
  const breadcrumbsRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const clusterRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<HeaderLayout>('row')
  // Container widths required to re-attempt each layout, recorded at the
  // moment that layout overflowed
  const requiredForRow = useRef(0)
  const requiredForPickerBelow = useRef(0)

  const measure = () => {
    const container = containerRef.current
    const breadcrumbsEl = breadcrumbsRef.current
    if (!container || !breadcrumbsEl) {
      return
    }
    const available = container.clientWidth
    // Hidden or not laid out yet — a 0-width container would misdecide
    if (available <= 0) {
      return
    }
    // The wanted width is read off the crumb list (the DS <ol>) itself: the
    // measuring layouts pin it to max-content on one line, so its scrollWidth
    // is the trail's natural single-line width even while the w-full wrapper
    // clips it. (The wrapper can't be measured instead: it is room-sized so
    // that CollapsibleBreadcrumbs — which decides how many crumbs fit by
    // measuring its own container — receives the real room; see the JSX.)
    // Compare against the ROOM the outer flex slot offers (fractional, via
    // getBoundingClientRect) so the downgrade fires a few pixels before
    // glyphs start visibly disappearing.
    const breadcrumbsWanted =
      breadcrumbsEl.querySelector('ol')?.scrollWidth ?? 0
    const breadcrumbsRoom =
      breadcrumbsOuterRef.current?.getBoundingClientRect().width ?? 0
    // wanted > 0: an empty (just-remounted) CollapsibleBreadcrumbs measures
    // 0 and must not read as clipped
    const breadcrumbsClipped =
      breadcrumbsWanted > 0 &&
      breadcrumbsWanted > breadcrumbsRoom - HEADER_CLIP_BUFFER_PX
    const pickerWidth = pickerRef.current?.scrollWidth ?? 0
    const clusterWidth = clusterRef.current?.scrollWidth ?? 0

    setLayout(current => {
      if (current === 'row') {
        if (!breadcrumbsClipped) {
          return current
        }
        // The clip buffer is part of the requirement: an upgrade must
        // hand the breadcrumbs wanted + buffer px of room, or the clip
        // test would immediately re-fire and the two states would loop.
        requiredForRow.current = Math.max(
          requiredForRow.current,
          breadcrumbsWanted +
            HEADER_CLIP_BUFFER_PX +
            HEADER_ROW_GAP_PX +
            pickerWidth +
            HEADER_ROW_GAP_PX +
            clusterWidth
        )
        return 'pickerBelow'
      }

      if (current === 'pickerBelow') {
        if (available > requiredForRow.current) {
          return 'row'
        }
        if (breadcrumbsClipped) {
          requiredForPickerBelow.current = Math.max(
            requiredForPickerBelow.current,
            breadcrumbsWanted +
              HEADER_CLIP_BUFFER_PX +
              HEADER_ROW_GAP_PX +
              clusterWidth
          )
          return 'stacked'
        }
        return current
      }

      // stacked
      if (available > requiredForRow.current) {
        return 'row'
      }
      if (available > requiredForPickerBelow.current) {
        return 'pickerBelow'
      }
      return current
    })
  }

  // New page = new breadcrumb/content widths: stale requirements would block
  // upgrades the new content actually allows
  useLayoutEffect(() => {
    requiredForRow.current = 0
    requiredForPickerBelow.current = 0
  }, [pathname])

  // Re-measure on every commit: content changes (breadcrumb text, the
  // selected org's name, CollapsibleBreadcrumbs collapsing) change the
  // widths without resizing the container. Idempotent once stable.
  useLayoutEffect(() => {
    measure()
  })

  // Observe the pieces as well as the container: switching layouts remounts
  // them (same JSX, different tree position), and CollapsibleBreadcrumbs
  // repopulates itself asynchronously after a remount — its element resizing
  // from empty back to content is what tells us to re-measure. Re-registered
  // per layout because the remounted pieces are new elements.
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(() => measure())
    for (const ref of [
      containerRef,
      breadcrumbsOuterRef,
      breadcrumbsRef,
      pickerRef,
      clusterRef
    ]) {
      if (ref.current) {
        observer.observe(ref.current)
      }
    }
    return () => observer.disconnect()
  }, [layout])

  return {
    layout,
    containerRef,
    breadcrumbsOuterRef,
    breadcrumbsRef,
    pickerRef,
    clusterRef
  }
}

export default function MainNavigation() {
  const { t } = useTypedI18n()

  const router = useRouterState()
  const stores = useStores()
  const environment = useEnvironment()
  const {
    layout,
    containerRef,
    breadcrumbsOuterRef,
    breadcrumbsRef,
    pickerRef,
    clusterRef
  } = useHeaderLayout(router.location.pathname)

  const user = stores.userStore?.user
  const currentRouteIsLogin = router.location.pathname === LOGIN_ROUTE
  const currentRouteIsEntraTestResult =
    router.location.pathname === ENTRA_TEST_RESULT_ROUTE
  const currentRouteIsSamlTestResult =
    router.location.pathname === SAML_TEST_RESULT_ROUTE

  if (
    currentRouteIsLogin ||
    currentRouteIsEntraTestResult ||
    currentRouteIsSamlTestResult
  )
    return null

  // The breadcrumbs wrapper is w-full — room-sized, NOT content-sized —
  // because CollapsibleBreadcrumbs decides how many crumbs fit by measuring
  // its own container: a shrink-wrapped (w-fit) wrapper feeds the component
  // back its own output, so it mounts collapsed and can never expand
  // (AI-14920 follow-up: 3-segment trails stayed collapsed at any width).
  // The trail's natural width is measured off the crumb list (<ol>) instead,
  // which the measuring layouts pin to max-content on one line: a wrapped
  // list would report its clamped width as the wanted width, corrupting the
  // recorded requirements. In 'stacked' — the last resort, where the trail
  // owns a full row — wrapping is allowed as the graceful overflow.
  const breadcrumbs = (
    <div ref={breadcrumbsOuterRef} className="min-w-0 flex-1">
      <div
        ref={breadcrumbsRef}
        className={cn(
          // p-1/-m-1 gives keyboard focus rings room inside the clipping
          // box — with bare overflow-hidden the ring drew outside the
          // content edge and was cut off on every breadcrumb.
          'w-full overflow-hidden p-1 -m-1',
          layout !== 'stacked' && '[&_ol]:w-max [&_ol]:flex-nowrap'
        )}
      >
        <MainBreadcrumbs />
      </div>
    </div>
  )

  // No overflow-hidden here: the picker's focus and popover-open styles are
  // rings (box-shadows) drawn just outside the trigger's box, and an
  // overflow-hidden wrapper this snug clips them invisible. scrollWidth
  // measures the natural width fine with visible overflow.
  const picker = (
    <div ref={pickerRef} className="w-fit max-w-full">
      <OrganizationPicker />
    </div>
  )

  const cluster = (
    <div ref={clusterRef} className="flex shrink-0 items-center gap-4">
      {environment.config.HELP_URL && (
        <ExternalLink
          testIdKey="help-link"
          variant="ghost"
          size="icon"
          className="w-8 h-8 rounded-full shrink-0"
          href={environment.config.HELP_URL}
          iconBefore={<HelpCircleIcon />}
          iconAfter={null}
        />
      )}
      {user ? (
        <UserMenu user={user} />
      ) : currentRouteIsLogin ? null : (
        <Link testIdKey="login-link" href={'/login'}>
          {t('usermenu.login')}
        </Link>
      )}
    </div>
  )

  return (
    <>
      <BasicHeader
        className="print:hidden"
        isBackgroundTransparent
        left={
          <div ref={containerRef} className="flex w-full flex-col gap-3">
            {layout === 'row' && (
              <div className="flex items-center gap-4">
                {breadcrumbs}
                {picker}
                {cluster}
              </div>
            )}
            {layout === 'pickerBelow' && (
              <>
                <div className="flex items-center gap-4">
                  {breadcrumbs}
                  {cluster}
                </div>
                {picker}
              </>
            )}
            {layout === 'stacked' && (
              <>
                <div className="flex justify-end">{cluster}</div>
                {breadcrumbs}
                {picker}
              </>
            )}
          </div>
        }
      />
      <ConnectionErrorBanner />
    </>
  )
}
