import { observer } from 'mobx-react-lite'
import {
  BrandLogo,
  Link,
  Sidebar,
  SidebarBody,
  SidebarFooter,
  SidebarHeader,
  SidebarSubPanel,
  useSidebarContext
} from '@/service-design-system'
import SideMenu from '@/src/components/navigation/SideMenu'
import { useIsMobile } from '@/src/hooks/useMobile'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import SidebarBottom from '@/theme/SidebarBottom'

const SidebarContent = observer(() => {
  const stores = useStores()
  return stores.sidebarStore.content ? <stores.sidebarStore.content /> : null
})

const SidebarSubpanelContent = observer(() => {
  const stores = useStores()
  return stores.sidebarStore.subpanelContent ? (
    <stores.sidebarStore.subpanelContent />
  ) : null
})

/**
 * Whether to RENDER rail-style content (icon-only, centered). Lags the
 * logical rail state while the sidebar's width animates: mid-animation the
 * content renders expanded-style (icon + label, left-aligned) so icons stay
 * pinned in place and labels are progressively revealed/clipped by the
 * moving width — instead of labels popping in/out at the endpoints and
 * centered overflowing content pushing icons past the left edge.
 *
 * Must be called from inside the <Sidebar> (it reads the sidebar context).
 */
function useIsRailPresentation(isRailView: boolean): boolean {
  const { isAnimating } = useSidebarContext()
  return isRailView && !isAnimating
}

/**
 * One lockup SVG in BOTH states: a clipping window shrinks to the mark and
 * the wordmark path fades, so the mark itself is the same path in the same
 * box and physically cannot move or resize across the rail/expanded flip
 * (swapping between the icon-only and full SVGs could never quite match —
 * their viewBoxes carry different internal bearings).
 *
 * Widths: the mark occupies the lockup's left ~26.5px and the wordmark
 * starts ~30px in, so the 28px rail window shows exactly the mark — and
 * px-1 (4) + 28 + 4 fills the 36px button, leaving the mark centered like
 * the rail's icon buttons. Both the window width and the text fade follow
 * the immediate rail state and inherit the sidebar's animation duration
 * via its CSS custom property, staying in sync with the width transition.
 */
const SidebarLogoLink = observer(({ isRailView }: { isRailView: boolean }) => {
  const { t } = useTypedI18n()
  return (
    <Link
      testIdKey="sidebar-home-link"
      href={'/'}
      variant="ghost"
      className="w-full justify-start px-1 data-[hovered]:bg-transparent"
      aria-label={t('sidebar.title')}
      iconBefore={
        <span
          className={cn(
            'block overflow-hidden transition-[width] px-1',
            '[transition-duration:var(--ailds-sidebar-animation-duration,300ms)]',
            isRailView ? 'w-7' : 'w-[180px]'
          )}
        >
          <BrandLogo
            className={cn(
              '[&_.platform-logo-text]:transition-opacity',
              '[&_.platform-logo-text]:[transition-duration:var(--ailds-sidebar-animation-duration,300ms)]',
              isRailView
                ? '[&_.platform-logo-text]:opacity-0'
                : '[&_.platform-logo-text]:opacity-100'
            )}
          />
        </span>
      }
    />
  )
})

const SidebarMenu = observer(({ isRailView }: { isRailView: boolean }) => {
  const isRailPresentation = useIsRailPresentation(isRailView)
  return <SideMenu isRailView={isRailPresentation} />
})

export default observer(function MainSidebar() {
  const { t } = useTypedI18n()
  const stores = useStores()
  const isMobile = useIsMobile()
  // Only fires for the user's own toggle (the Sidebar treats the mobile
  // breakpoint as presentation and never reports it), so this persists
  // genuine preference — SidebarStore.setIsRailView writes localStorage.
  const onRailViewChange = (newValue: boolean) => {
    stores.sidebarStore.setIsRailView(newValue)
  }

  // The logical rail state, mirroring the Sidebar's effective state. The
  // inner components derive the rendered (presentation) state from it via
  // useIsRailPresentation, which lags this during the width animation.
  const isRailView = isMobile || stores.sidebarStore.isRailView
  const hasSubpanelContent = !!stores.sidebarStore.subpanelContent

  return (
    <Sidebar
      expandLabel={null}
      expandAriaLabel={t('sidebar.expand')}
      collapseAriaLabel={t('sidebar.collapse')}
      collapseLabel={t('sidebar.collapse')}
      onRailViewChange={onRailViewChange}
      // Intent only — the Sidebar applies the mobile rail presentation
      // itself, and seeding it with the forced-mobile state would make the
      // collapse sticky when the viewport grows back to desktop.
      defaultRailView={stores.sidebarStore.isRailView}
      className="print:hidden h-full"
      expandedClasses="w-[14.2rem]"
    >
      <SidebarHeader>
        {/* p-1 (not md:-gated): the mobile rail relies on this inset too —
            the DS column's own md:px-1 is absent below the breakpoint */}
        <div className="p-1">
          <SidebarLogoLink isRailView={isRailView} />
        </div>
      </SidebarHeader>

      <SidebarBody>
        <div className="p-1">
          <SidebarMenu isRailView={isRailView} />
          <SidebarContent />
        </div>
      </SidebarBody>

      <SidebarFooter>
        <SidebarBottom isRailView={isRailView} />
      </SidebarFooter>

      {hasSubpanelContent && (
        <SidebarSubPanel className="w-[12.625rem]">
          <SidebarSubpanelContent />
        </SidebarSubPanel>
      )}
    </Sidebar>
  )
})
