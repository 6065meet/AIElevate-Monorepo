import { ChevronsLeftIcon, ChevronsRightIcon } from 'lucide-react'
import {
  Children,
  type CSSProperties,
  createContext,
  isValidElement,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { useIsMobile } from '@/service-design-system/hooks/useMobile'
import { usePrefersReducedMotion } from '@/service-design-system/hooks/usePrefersReducedMotion'
import { Button, type ButtonVariant } from '@/service-design-system/index'
import { renderReactNodeArray } from '@/service-design-system/lib/reactUtils'
import { cn } from '@/service-design-system/lib/utils'
import { SidebarSelectors } from '@/service-design-system/selectors/components'
import './Sidebar.css'

// Sidebar Context
interface SidebarContextType {
  isCollapsed: boolean
  isAnimating: boolean
  animationDuration: number
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined)

export const useSidebarContext = () => {
  const context = useContext(SidebarContext)
  if (context === undefined) {
    throw new Error(
      'useSidebarContext must be used within a SidebarContext provider'
    )
  }
  return context
}

// Optional: Export the context itself for advanced use cases
export { SidebarContext }

export const SIDEBAR_DEFAULTS = {
  railView: false,
  allowRailViewToggle: true,
  expandLabel: null,
  collapseLabel: 'Collapse',
  collapseAriaLabel: 'Collapse sidebar',
  expandAriaLabel: 'Expand sidebar',
  expandIcon: <ChevronsRightIcon />,
  collapseIcon: <ChevronsLeftIcon />,
  toggleButtonVariant: 'ghost' as ButtonVariant,
  // 52px: a square icon button (36px) plus the consumer content padding
  // (4px each side) plus the column's own md:px-1 — whitespace symmetric
  // around the button while its left edge stays where it sits in the
  // expanded state.
  collapsedClasses: 'w-[3.25rem]',
  expandedClasses: 'w-[13rem]',
  animationDuration: 300 // in ms
}

export interface SidebarProps {
  children: ReactNode
  defaultRailView?: boolean // initial state of the sidebar rail view
  allowRailViewToggle?: boolean // whether to show the toggle button
  expandLabel?: ReactNode
  collapseLabel?: ReactNode
  expandAriaLabel?: string
  collapseAriaLabel?: string
  expandIcon?: ReactNode
  collapseIcon?: ReactNode
  onRailViewChange?: (isRailView: boolean) => void
  toggleButtonVariant?: ButtonVariant
  className?: string
  collapsedClasses?: string
  expandedClasses?: string
  animationDuration?: number // animation duration in milliseconds
}

export function Sidebar({
  children,
  allowRailViewToggle = SIDEBAR_DEFAULTS.allowRailViewToggle,
  defaultRailView = SIDEBAR_DEFAULTS.railView,
  expandLabel = SIDEBAR_DEFAULTS.expandLabel,
  collapseLabel = SIDEBAR_DEFAULTS.collapseLabel,
  expandAriaLabel = SIDEBAR_DEFAULTS.expandAriaLabel,
  collapseAriaLabel = SIDEBAR_DEFAULTS.collapseAriaLabel,
  expandIcon = SIDEBAR_DEFAULTS.expandIcon,
  collapseIcon = SIDEBAR_DEFAULTS.collapseIcon,
  toggleButtonVariant = SIDEBAR_DEFAULTS.toggleButtonVariant,
  onRailViewChange,
  className,
  collapsedClasses = SIDEBAR_DEFAULTS.collapsedClasses,
  expandedClasses = SIDEBAR_DEFAULTS.expandedClasses,
  animationDuration = SIDEBAR_DEFAULTS.animationDuration
}: SidebarProps) {
  const isMobile = useIsMobile()
  const prefersReducedMotion = usePrefersReducedMotion()
  const [isCollapsed, setIsCollapsed] = useState(defaultRailView)
  const [isAnimating, setIsAnimating] = useState(false)

  // On mobile the sidebar always PRESENTS as a rail — the full-width sidebar
  // doesn't fit. That is presentation, not the user's preference: the chosen
  // state stays in `isCollapsed` untouched and onRailViewChange never fires
  // for it, so consumers don't persist the forced collapse and growing back
  // to desktop restores the sidebar the user actually chose.
  const effectiveIsCollapsed = isMobile || isCollapsed

  // Use 0ms duration when user prefers reduced motion
  const effectiveAnimationDuration = prefersReducedMotion
    ? 0
    : animationDuration

  // Mark the width transition as animating on ANY effective-state change —
  // the toggle button, but also breakpoint crossings (mobile forcing the
  // rail, desktop restoring the user's choice). The slot sections suppress
  // their overflow scrolling while animating; without this, content that no
  // longer fits the mid-transition width (e.g. the full logo) flashes a
  // horizontal scrollbar. Layout effect so the suppression is applied
  // before the frame that starts the transition is painted.
  const previousCollapsedRef = useRef(effectiveIsCollapsed)
  useLayoutEffect(() => {
    if (previousCollapsedRef.current === effectiveIsCollapsed) {
      return
    }
    previousCollapsedRef.current = effectiveIsCollapsed
    setIsAnimating(true)
    const timeout = setTimeout(() => {
      setIsAnimating(false)
    }, effectiveAnimationDuration)
    return () => clearTimeout(timeout)
  }, [effectiveIsCollapsed, effectiveAnimationDuration])

  const handleToggle = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    onRailViewChange?.(newState)
  }
  const slots = {
    header: [] as Array<ReactNode>,
    body: [] as Array<ReactNode>,
    footer: [] as Array<ReactNode>,
    subPanel: [] as Array<ReactNode>,
    unknown: [] as Array<ReactNode>
  }

  Children.forEach(children, child => {
    if (isValidElement(child)) {
      const slotName = (child.type as any).slot as keyof typeof slots
      if (slotName && Object.hasOwn(slots, slotName)) {
        slots[slotName].push(child)
      } else {
        slots.unknown.push(child)
      }
    }
  })
  // On mobile the rail is forced, so the toggle is inoperative — but it stays
  // mounted and animates out (sliding below the sidebar's bottom edge) instead
  // of vanishing the instant the breakpoint is crossed. `invisible` transitions
  // discretely: it applies at the END of the hide transition (keeping the
  // button visible while it slides away) and instantly on show — and a
  // visibility:hidden element can't be focused, so no inert/disabled juggling.
  const showRailViewToggle = allowRailViewToggle && !isMobile

  // Rail-at-rest presentation for the toggle (mirrors how consumers lag
  // their content): while the width animates, the toggle keeps its
  // expanded-style label/icon/alignment so the label can fade with the
  // animation and the chevron stays put; only once the rail settles does it
  // switch to the centered icon-only form.
  const isRailAtRest = effectiveIsCollapsed && !isAnimating

  const contextValue: SidebarContextType = {
    isCollapsed: effectiveIsCollapsed,
    isAnimating,
    animationDuration
  }

  // Lets Sidebar.css keep the label fade in sync with animationDuration.
  // (Intersection type because CSSProperties doesn't admit custom props.)
  const asideStyle: CSSProperties & {
    '--ailds-sidebar-animation-duration': string
  } = {
    '--ailds-sidebar-animation-duration': `${effectiveAnimationDuration}ms`
  }

  return (
    <SidebarContext.Provider value={contextValue}>
      <aside
        data-testid={SidebarSelectors.container}
        data-animating={isAnimating}
        data-collapsed={effectiveIsCollapsed}
        style={asideStyle}
        className={cn(
          // shrink-0: the sidebar is a flex item of the page layout; without
          // it, content that can't shrink squeezes the sidebar below its rail
          // width and the overflow-hidden clips it to a sliver.
          'ailevate-sidebar flex flex-row h-full overflow-hidden shrink-0',
          className
        )}
      >
        <div
          style={{
            transitionDuration: `${effectiveAnimationDuration}ms`,
            animationDuration: `${effectiveAnimationDuration}ms`
          }}
          className={cn(
            // py collapses on short viewports: the vertical breathing room
            // is right on tall screens but eats scarce height on mobile
            // landscape, forcing the rail's icon column into overflow.
            'w-[13rem] flex flex-col overflow-hidden h-full transition-all py-4 [@media(max-height:500px)]:py-1 md:px-1 gap-2 border-r border-sidebar-border bg-sidebar text-sidebar-foreground z-20',
            effectiveIsCollapsed ? collapsedClasses : expandedClasses,
            // The mobile-forced rail loses the column's md:px-1, so shave
            // that off the width to keep the whitespace around the buttons
            // symmetric. (Done via the isMobile flag, not a max-md: variant
            // — the raw screen/print entries in the tailwind screens config
            // disable max-* under tailwind v3.)
            effectiveIsCollapsed && isMobile && 'w-11'
          )}
        >
          {renderReactNodeArray(slots.header)}
          {renderReactNodeArray(slots.body)}
          {slots.unknown.length > 0 && (
            <SidebarBody>{renderReactNodeArray(slots.unknown)}</SidebarBody>
          )}
          {renderReactNodeArray(slots.footer)}
          {allowRailViewToggle && (
            <div
              style={{ transitionDuration: `${effectiveAnimationDuration}ms` }}
              // The data attributes let Sidebar.css fade the toggle label
              // exactly like the slot sections fade theirs. px-1 matches the
              // consumer content insets so the toggle's geometry lines up
              // with the icon buttons above it.
              data-animating={isAnimating}
              data-collapsed={effectiveIsCollapsed}
              className={cn(
                'flex-shrink-0 overflow-hidden transition-all px-1',
                // -mt-2 when hidden: max-h-0 zeroes the wrapper's height but
                // the column's gap-2 before it would still reserve 8px; the
                // negative margin cancels it (and animates via
                // transition-all) so the hidden toggle costs no space.
                showRailViewToggle
                  ? 'visible max-h-14 translate-y-0 opacity-100 mt-0'
                  : 'invisible max-h-0 translate-y-full opacity-0 -mt-2'
              )}
            >
              <Button
                data-testid={SidebarSelectors.toggle}
                onPress={handleToggle}
                variant={toggleButtonVariant}
                iconBefore={isRailAtRest ? expandIcon : collapseIcon}
                // Same trick as icon-button consumers: expanded/animating is
                // left-aligned with px-1.5 (24px chevron at 6px); rail at
                // rest is a centered square 36px button whose (36-24)/2
                // centering lands the chevron at the same 6px — the
                // rail/expanded flip doesn't move the icon.
                className={cn(
                  'ailds--sidebar-button',
                  // Inset focus ring: the sidebar root clips with
                  // overflow-hidden (rail animation), and the toggle sits
                  // flush against its edges — an offset ring gets cut off.
                  'data-[focus-visible]:ring-inset data-[focus-visible]:ring-offset-0',
                  isRailAtRest ? 'w-9 px-0' : 'w-full justify-start px-1.5'
                )}
                aria-label={
                  isRailAtRest
                    ? expandAriaLabel || SIDEBAR_DEFAULTS.expandAriaLabel
                    : collapseAriaLabel || SIDEBAR_DEFAULTS.collapseAriaLabel
                }
              >
                {isRailAtRest ? expandLabel : collapseLabel}
              </Button>
            </div>
          )}
        </div>
        <div
          style={{
            transitionDuration: `${effectiveAnimationDuration}ms`,
            animationDuration: `${effectiveAnimationDuration}ms`,
            transitionDelay: slots.subPanel.length
              ? '0ms'
              : prefersReducedMotion
                ? '0ms'
                : '300ms'
          }}
          className={cn(
            'h-full flex flex-row overflow-hidden transition-transform',
            slots.subPanel.length ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {renderReactNodeArray(slots.subPanel)}
        </div>
      </aside>
    </SidebarContext.Provider>
  )
}

export interface SidebarSlotProps {
  title?: ReactNode
  children: ReactNode
  className?: string
}

export function SidebarHeader({
  title,
  children,
  className
}: SidebarSlotProps) {
  const { isAnimating, isCollapsed } = useSidebarContext()
  return (
    <section
      data-testid={SidebarSelectors.header}
      data-animating={isAnimating}
      data-collapsed={isCollapsed}
      className={cn(
        'flex-shrink-0',
        {
          'screen:overflow-auto': !isAnimating,
          'screen:overflow-hidden': isAnimating
        },
        className
      )}
    >
      {title && <h3 className="text-lg font-semibold">{title}</h3>}
      {children}
    </section>
  )
}
SidebarHeader.slot = 'header'

export function SidebarBody({ title, children, className }: SidebarSlotProps) {
  const { isAnimating, isCollapsed } = useSidebarContext()
  return (
    <section
      data-testid={SidebarSelectors.body}
      data-animating={isAnimating}
      data-collapsed={isCollapsed}
      className={cn(
        'flex-grow',
        {
          'screen:overflow-auto': !isAnimating,
          'screen:overflow-hidden': isAnimating
        },
        className
      )}
    >
      {title && <h3 className="text-lg font-semibold">{title}</h3>}
      {children}
    </section>
  )
}
SidebarBody.slot = 'body'

export function SidebarFooter({
  title,
  children,
  className
}: SidebarSlotProps) {
  const { isAnimating, isCollapsed } = useSidebarContext()
  return (
    <section
      data-testid={SidebarSelectors.footer}
      data-animating={isAnimating}
      data-collapsed={isCollapsed}
      className={cn(
        // empty:hidden — a footer whose theme content renders null would
        // otherwise still cost one of the column's gap-2 slots.
        'flex-shrink-0 empty:hidden',
        {
          'screen:overflow-auto': !isAnimating,
          'screen:overflow-hidden': isAnimating
        },
        className
      )}
    >
      {title && <h3 className="text-lg font-semibold">{title}</h3>}
      {children}
    </section>
  )
}
SidebarFooter.slot = 'footer'

interface SidebarSubPanelProps extends SidebarSlotProps {
  closeLabel?: ReactNode
  closeAriaLabel?: string
  onClose?: () => void
  closeIcon?: ReactNode
  closeButtonVariant?: ButtonVariant
  closeButtonClassName?: string
  closeButtonProps?: any
}

export function SidebarSubPanel({
  title,
  children,
  className
}: SidebarSubPanelProps) {
  const { isAnimating, isCollapsed, animationDuration } = useSidebarContext()
  const prefersReducedMotion = usePrefersReducedMotion()
  const effectiveAnimationDuration = prefersReducedMotion
    ? 0
    : animationDuration

  return (
    <section
      data-testid={SidebarSelectors.subpanel}
      data-animating={isAnimating}
      data-collapsed={isCollapsed}
      style={{
        transitionDuration: `${effectiveAnimationDuration}ms`,
        animationDuration: `${effectiveAnimationDuration}ms`
      }}
      className={cn(
        // flex-col so the scroll area below the title takes exactly the
        // remaining height — with the old h-full-on-both layout the title
        // pushed the scroll box past the section and the overflow clip ate
        // the bottom of the content, leaving dead space.
        // pt-9 only: the bottom inset moves INSIDE the scroll area (pb-3
        // below) so the scrollable region reaches the panel bottom instead
        // of leaving a 36px dead strip under it.
        'w-[12.5rem] h-full overflow-hidden flex flex-col pt-9 px-3 transition-all bg-sidebar-subpanel text-sidebar-subpanel-foreground border-r border-sidebar-subpanel-border z-10',
        className
      )}
    >
      {title && <h3 className="text-lg font-semibold">{title}</h3>}
      <div
        // px-1/-mx-1 keeps keyboard focus rings inside this scroll
        // container's paint area — it hugs the content, so a ring+offset
        // (4px) on any child control (e.g. the config submenu search
        // field) was clipped left and right without the breathing room.
        className={cn('flex-1 min-h-0 px-1 -mx-1', {
          'screen:overflow-auto': !isAnimating,
          'screen:overflow-hidden': isAnimating
        })}
      >
        {children}
      </div>
    </section>
  )
}
SidebarSubPanel.slot = 'subPanel'
