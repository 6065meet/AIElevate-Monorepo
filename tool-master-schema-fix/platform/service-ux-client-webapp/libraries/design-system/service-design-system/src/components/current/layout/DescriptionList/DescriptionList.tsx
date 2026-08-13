import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { useDescriptionListTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { DescriptionListSelectors } from '@/service-design-system/selectors/components/DescriptionList'
import { DefinitionDetails } from './DefinitionDetails'
import { DefinitionTerm } from './DefinitionTerm'
import type { DefinitionTextSize } from './descriptionListSizing'

export type DescriptionListVariant = 'default' | 'vertical' | 'horizontal'

export type DescriptionListHorizontalOverflowBehavior =
  | 'scroll'
  | 'wrap'
  | 'stack'
  | 'vertical-then-stack'

export type DescriptionListHorizontalLayout = 'content' | 'space-between'

export type DescriptionListVerticalOverflowBehavior = 'none' | 'stack'

export type DescriptionListHorizontalResponsiveMode = 'viewport' | 'on-overflow'
export type DescriptionListVerticalResponsiveMode = 'viewport' | 'on-overflow'
export type DescriptionListOverflowResponsiveLayout =
  | 'base'
  | 'vertical'
  | 'stacked'
export type DescriptionListTermSizing = 'equal' | 'content' | 'compact'

export type DescriptionListBorderTone = 'base' | 'subtle'

interface DescriptionListLayoutContextType {
  variant: DescriptionListVariant
  horizontalOverflowBehavior: DescriptionListHorizontalOverflowBehavior
  horizontalResponsiveMode: DescriptionListHorizontalResponsiveMode
  overflowResponsiveLayout: DescriptionListOverflowResponsiveLayout
  verticalOverflowBehavior: DescriptionListVerticalOverflowBehavior
  verticalResponsiveMode: DescriptionListVerticalResponsiveMode
  showLabels: boolean
  termLabel: React.ReactNode
  detailsLabel: React.ReactNode
  /** When true, each vertical row cell is locked to h-small (40px) so all rows share a uniform height. */
  fixedRowHeight: boolean
  /** Default font-size for every term, overridable per `DefinitionItem`. */
  termSize: DefinitionTextSize
  /** Default font-size for every details value, overridable per `DefinitionItem`. */
  detailsSize: DefinitionTextSize
}

const DescriptionListLayoutContext =
  createContext<DescriptionListLayoutContextType>({
    variant: 'default',
    horizontalOverflowBehavior: 'scroll',
    horizontalResponsiveMode: 'viewport',
    overflowResponsiveLayout: 'base',
    verticalOverflowBehavior: 'none',
    verticalResponsiveMode: 'viewport',
    showLabels: true,
    termLabel: 'Term',
    detailsLabel: 'Details',
    fixedRowHeight: false,
    termSize: 'xxs',
    detailsSize: 'xs'
  })

export function useDescriptionListLayoutContext() {
  return useContext(DescriptionListLayoutContext)
}

export interface DescriptionListProps
  extends React.HTMLAttributes<HTMLDListElement> {
  /**
   * Number of columns to display the list in
   * @default 1
   */
  columns?: 1 | 2 | 3 | 4

  /**
   * Description list layout variant
   * @default 'default'
   */
  variant?: DescriptionListVariant

  /**
   * Horizontal overflow behavior when using `variant="horizontal"`
   * @default 'scroll'
   */
  horizontalOverflowBehavior?: DescriptionListHorizontalOverflowBehavior

  /**
   * Horizontal item distribution strategy when using `variant="horizontal"`.
   * - `content`: fit list width to content
   * - `space-between`: fill available width and distribute items between edges
   * @default 'content'
   */
  horizontalLayout?: DescriptionListHorizontalLayout

  /**
   * Vertical overflow behavior when using `variant="vertical"`
   * @default 'none'
   */
  verticalOverflowBehavior?: DescriptionListVerticalOverflowBehavior

  /**
   * Determines how horizontal responsive behavior activates for wrap/stack modes.
   * - `viewport`: uses existing media-query behavior.
   * - `on-overflow`: switches into the configured responsive behavior when container overflow is detected.
   * @default 'viewport'
   */
  horizontalResponsiveMode?: DescriptionListHorizontalResponsiveMode

  /**
   * Determines how vertical responsive behavior activates for stack mode.
   * - `viewport`: uses media-query behavior.
   * - `on-overflow`: switches into stacked mode when container overflow is detected.
   * @default 'viewport'
   */
  verticalResponsiveMode?: DescriptionListVerticalResponsiveMode

  /**
   * Whether to show the Term/Details labels in vertical and horizontal variants
   * @default true
   */
  showLabels?: boolean

  /**
   * Override label for term heading/cell
   */
  termLabel?: React.ReactNode

  /**
   * Override label for details heading/cell
   */
  detailsLabel?: React.ReactNode

  /**
   * When true, locks every vertical-variant row cell to `h-small` (40px) so all
   * rows share a uniform height. Sized to fit `micro` tags plus `p-2` padding.
   * Only applies when `variant="vertical"`.
   * @default false
   */
  fixedRowHeight?: boolean

  /**
   * Controls the column width distribution in vertical layout.
   * - `equal`: both term and details columns share equal width (`grid-cols-2`).
   * - `content`: term column shrinks to its content width; details column takes the remaining space (`grid-cols-[max-content_minmax(0,1fr)]`). Useful when labels are short and values need maximum room.
   * - `compact`: term column keeps a minimum width and caps at ~38% (`grid-cols-[minmax(8rem,38%)_1fr]`), for a traditional label/value table.
   * Only applies when `variant="vertical"`.
   * @default 'equal'
   */
  termSizing?: DescriptionListTermSizing

  /**
   * Wraps the list in an outer border (the same colour as the inner row
   * dividers) for a self-contained, table-like card. In the vertical variant the
   * final row's bottom divider is dropped so it doesn't double with the border.
   */
  isBordered?: boolean

  /**
   * Rounds the outer corners (clipping inner surfaces to match). Typically paired
   * with `isBordered`.
   */
  isRounded?: boolean

  /**
   * Colour of the list's borders (outer border + row/column dividers).
   * - `base` (default): the design-system base border token (`--tokens-base-border`).
   * - `subtle`: the lower-contrast `border` colour — lighter in light mode and
   *   darker in dark mode — for dense, table-like lists.
   */
  borderTone?: DescriptionListBorderTone

  /**
   * Default font-size for every term and details value, applied independently of
   * each item's semantic `variant` (which only sets colour/weight). A convenience
   * for setting `termSize` and `detailsSize` together; either can still override
   * it, as can a per-`DefinitionItem` `size`.
   */
  size?: DefinitionTextSize

  /**
   * Default font-size for every term. Overrides `size` for the term column.
   * @default 'xxs'
   */
  termSize?: DefinitionTextSize

  /**
   * Default font-size for every details value. Overrides `size` for the details
   * column.
   * @default 'xs'
   */
  detailsSize?: DefinitionTextSize

  /**
   * Ref to the dl element
   */
  ref?: React.Ref<HTMLDListElement>
}

/**
 * A semantic description list component that renders a `<dl>` element.
 * Provides a grid layout for displaying term-value pairs in multiple columns.
 */
function DescriptionList({
  className,
  columns = 1,
  variant = 'default',
  horizontalOverflowBehavior = 'scroll',
  horizontalLayout = 'content',
  verticalOverflowBehavior = 'none',
  horizontalResponsiveMode = 'viewport',
  verticalResponsiveMode = 'viewport',
  showLabels = true,
  termLabel,
  detailsLabel,
  fixedRowHeight = false,
  termSizing = 'equal',
  isBordered = false,
  isRounded = false,
  borderTone = 'base',
  size,
  termSize,
  detailsSize,
  children,
  ref,
  ...props
}: DescriptionListProps) {
  const resolvedTermSize = termSize ?? size ?? 'xxs'
  const resolvedDetailsSize = detailsSize ?? size ?? 'xs'
  const forwardedRef = ref
  const listRef = useRef<HTMLDListElement | null>(null)
  const measurementHostRef = useRef<HTMLDivElement | null>(null)
  const [overflowResponsiveLayout, setOverflowResponsiveLayout] =
    useState<DescriptionListOverflowResponsiveLayout>('base')
  const [availableParentWidth, setAvailableParentWidth] = useState(0)
  const [baselineHorizontalWidth, setBaselineHorizontalWidth] = useState(0)
  const [baselineVerticalWidth, setBaselineVerticalWidth] = useState(0)
  const { translations } = useDescriptionListTranslations()
  const columnClasses = {
    1: 'grid-cols-1',
    2: 'md:grid-cols-2',
    3: 'md:grid-cols-3',
    4: 'md:grid-cols-4'
  }

  const resolvedTermLabel = termLabel ?? translations.termLabel ?? 'Term'
  const resolvedDetailsLabel =
    detailsLabel ?? translations.detailsLabel ?? 'Details'

  const shouldObserveHorizontalOverflow =
    variant === 'horizontal' &&
    horizontalResponsiveMode === 'on-overflow' &&
    (horizontalOverflowBehavior === 'stack' ||
      horizontalOverflowBehavior === 'vertical-then-stack')

  const shouldObserveVerticalOverflow =
    variant === 'vertical' &&
    verticalOverflowBehavior === 'stack' &&
    verticalResponsiveMode === 'on-overflow'

  const shouldObserveOnOverflow =
    shouldObserveHorizontalOverflow || shouldObserveVerticalOverflow

  useLayoutEffect(() => {
    const measurementHost = measurementHostRef.current

    if (!shouldObserveOnOverflow) {
      setOverflowResponsiveLayout('base')
      setBaselineHorizontalWidth(0)
      setBaselineVerticalWidth(0)
      setAvailableParentWidth(0)
      measurementHost?.replaceChildren()
      return
    }

    const element = listRef.current
    if (!element || !measurementHost) {
      return
    }

    const clone = element.cloneNode(true) as HTMLDListElement

    const itemNodes = clone.querySelectorAll<HTMLElement>(
      `[data-testid="${DescriptionListSelectors.item.container}"]`
    )
    const horizontalLabelContainer = clone.querySelector<HTMLElement>(
      `[data-testid="${DescriptionListSelectors.labels.container}"]`
    )

    const prepareHorizontalBaseline = () => {
      clone.style.position = 'relative'
      clone.style.width = 'max-content'
      clone.style.maxWidth = 'none'
      clone.style.display = 'inline-flex'
      clone.style.flexDirection = 'row'
      clone.style.flexWrap = 'nowrap'
      clone.style.overflow = 'visible'

      itemNodes.forEach(item => {
        item.style.display = 'flex'
        item.style.flexDirection = 'column'
        item.style.flex = '0 0 auto'
        item.style.minWidth = '10rem'
        item.style.width = 'max-content'
        item.style.borderRightWidth = '1px'
        item.style.borderBottomWidth = '0'
      })

      if (horizontalLabelContainer) {
        horizontalLabelContainer.style.display = 'flex'
        horizontalLabelContainer.style.flexDirection = 'column'
        horizontalLabelContainer.style.flex = '0 0 auto'
        horizontalLabelContainer.style.minWidth = '7.5rem'
        horizontalLabelContainer.style.width = 'max-content'
        horizontalLabelContainer.style.borderRightWidth = '1px'
        horizontalLabelContainer.style.borderBottomWidth = '0'
      }
    }

    const prepareVerticalBaseline = () => {
      clone.style.position = 'relative'
      clone.style.width = 'max-content'
      clone.style.maxWidth = 'none'
      clone.style.display = 'flex'
      clone.style.flexDirection = 'column'
      clone.style.height = 'auto'
      clone.style.overflow = 'visible'

      if (variant === 'horizontal') {
        itemNodes.forEach(item => {
          item.style.display = 'grid'
          item.style.gridTemplateColumns = 'max-content max-content'
          item.style.width = 'max-content'
          item.style.minWidth = '0'
          item.style.borderBottomWidth = '1px'
          item.style.borderRightWidth = '0'
        })

        if (horizontalLabelContainer) {
          horizontalLabelContainer.style.display = 'grid'
          horizontalLabelContainer.style.gridTemplateColumns =
            'max-content max-content'
          horizontalLabelContainer.style.width = 'max-content'
          horizontalLabelContainer.style.minWidth = '0'
          horizontalLabelContainer.style.borderBottomWidth = '1px'
          horizontalLabelContainer.style.borderRightWidth = '0'
        }
        return
      }

      clone.style.display = 'grid'
      clone.style.gridTemplateColumns = 'max-content max-content'
      clone.style.gridAutoFlow = 'row'
    }

    clone.removeAttribute('id')
    clone.removeAttribute('data-testid')
    clone.removeAttribute('data-testid-key')
    clone
      .querySelectorAll<HTMLElement>('[id], [data-testid], [data-testid-key]')
      .forEach(node => {
        node.removeAttribute('id')
        node.removeAttribute('data-testid')
        node.removeAttribute('data-testid-key')
      })

    measurementHost.replaceChildren(clone)

    if (variant === 'horizontal') {
      prepareHorizontalBaseline()
      setBaselineHorizontalWidth(clone.scrollWidth)
    } else {
      setBaselineHorizontalWidth(0)
    }

    if (
      (variant === 'horizontal' &&
        horizontalOverflowBehavior === 'vertical-then-stack') ||
      variant === 'vertical'
    ) {
      prepareVerticalBaseline()
      setBaselineVerticalWidth(clone.scrollWidth)
    } else {
      setBaselineVerticalWidth(0)
    }

    return () => {
      setBaselineHorizontalWidth(0)
      setBaselineVerticalWidth(0)
      measurementHost.replaceChildren()
    }
  }, [
    shouldObserveOnOverflow,
    variant,
    horizontalOverflowBehavior,
    children,
    showLabels,
    resolvedTermLabel,
    resolvedDetailsLabel
  ])

  useLayoutEffect(() => {
    if (!shouldObserveOnOverflow) {
      return
    }

    const element = listRef.current
    if (!element) {
      return
    }

    let frameId = 0

    const getContentBoxWidth = (target: HTMLElement) => {
      const styles = window.getComputedStyle(target)
      const contentWidth =
        target.clientWidth -
        Number.parseFloat(styles.paddingLeft) -
        Number.parseFloat(styles.paddingRight)

      return Math.max(contentWidth, 0)
    }

    const updateAvailableWidth = () => {
      const width = element.parentElement
        ? getContentBoxWidth(element.parentElement)
        : element.getBoundingClientRect().width

      setAvailableParentWidth(prev => (prev === width ? prev : width))
    }

    const scheduleMeasure = () => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(updateAvailableWidth)
    }

    const resizeObserver = new ResizeObserver(scheduleMeasure)
    if (element.parentElement) {
      resizeObserver.observe(element.parentElement)
    } else {
      resizeObserver.observe(element)
    }

    scheduleMeasure()

    return () => {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
    }
  }, [shouldObserveOnOverflow])

  useLayoutEffect(() => {
    if (!shouldObserveOnOverflow) {
      setOverflowResponsiveLayout('base')
      return
    }

    if (availableParentWidth <= 0) {
      return
    }

    let nextLayout: DescriptionListOverflowResponsiveLayout = 'base'

    if (variant === 'horizontal') {
      if (baselineHorizontalWidth <= 0) {
        return
      }

      if (horizontalOverflowBehavior === 'stack') {
        nextLayout =
          baselineHorizontalWidth > availableParentWidth ? 'stacked' : 'base'
      } else if (horizontalOverflowBehavior === 'vertical-then-stack') {
        if (baselineHorizontalWidth <= availableParentWidth) {
          nextLayout = 'base'
        } else if (
          baselineVerticalWidth > 0 &&
          baselineVerticalWidth <= availableParentWidth
        ) {
          nextLayout = 'vertical'
        } else {
          nextLayout = 'stacked'
        }
      }
    }

    if (variant === 'vertical' && verticalOverflowBehavior === 'stack') {
      if (baselineVerticalWidth <= 0) {
        return
      }

      nextLayout =
        baselineVerticalWidth > availableParentWidth ? 'stacked' : 'base'
    }

    setOverflowResponsiveLayout(prev =>
      prev === nextLayout ? prev : nextLayout
    )
  }, [
    shouldObserveOnOverflow,
    variant,
    horizontalOverflowBehavior,
    verticalOverflowBehavior,
    baselineHorizontalWidth,
    baselineVerticalWidth,
    availableParentWidth
  ])

  const horizontalBehaviorClasses = {
    scroll: 'h-auto max-w-full flex-row flex-nowrap overflow-x-auto',
    wrap: 'h-auto max-w-full flex-wrap',
    stack: 'h-auto max-w-full flex-col md:flex-row',
    'vertical-then-stack':
      'h-auto max-w-full flex-col md:flex-col xl:flex-row xl:flex-nowrap'
  }

  const horizontalOverflowLayoutClasses: Record<
    DescriptionListOverflowResponsiveLayout,
    string
  > = {
    base: 'h-auto max-w-full flex-row flex-nowrap overflow-x-auto',
    vertical: 'h-auto max-w-full flex-col',
    stacked: 'h-auto max-w-full flex-col'
  }

  const resolvedHorizontalClasses = shouldObserveHorizontalOverflow
    ? horizontalOverflowLayoutClasses[overflowResponsiveLayout]
    : horizontalBehaviorClasses[horizontalOverflowBehavior]

  const horizontalLayoutClasses =
    variant === 'horizontal' && horizontalLayout === 'space-between'
      ? horizontalResponsiveMode === 'on-overflow'
        ? overflowResponsiveLayout === 'base'
          ? 'w-full justify-between'
          : undefined
        : horizontalOverflowBehavior === 'scroll' ||
            horizontalOverflowBehavior === 'wrap'
          ? 'w-full justify-between'
          : horizontalOverflowBehavior === 'stack'
            ? 'md:w-full md:justify-between'
            : 'xl:w-full xl:justify-between'
      : undefined

  const twoColsClass =
    termSizing === 'content'
      ? 'grid-cols-[max-content_minmax(0,1fr)]'
      : termSizing === 'compact'
        ? 'grid-cols-[minmax(8rem,38%)_minmax(0,1fr)]'
        : 'grid-cols-[fit-content(50%)_minmax(0,1fr)]'
  const mdTwoColsClass =
    termSizing === 'content'
      ? 'md:grid-cols-[max-content_minmax(0,1fr)]'
      : termSizing === 'compact'
        ? 'md:grid-cols-[minmax(8rem,38%)_minmax(0,1fr)]'
        : 'md:grid-cols-[fit-content(50%)_minmax(0,1fr)]'

  const resolvedVerticalClasses =
    variant === 'vertical' && verticalOverflowBehavior === 'stack'
      ? shouldObserveVerticalOverflow
        ? overflowResponsiveLayout === 'stacked'
          ? 'grid w-full grid-cols-1'
          : cn('grid w-full', twoColsClass)
        : cn('grid w-full grid-cols-1', mdTwoColsClass)
      : cn('grid w-full', twoColsClass)

  const listClasses = {
    default: cn('grid gap-6', columnClasses[columns]),
    vertical: resolvedVerticalClasses,
    horizontal: cn(
      'inline-flex h-auto items-start',
      resolvedHorizontalClasses,
      horizontalLayoutClasses
    )
  }

  const shouldRenderLabels = showLabels && variant !== 'default'
  const isStackedOnOverflow = overflowResponsiveLayout === 'stacked'

  useEffect(() => {
    const node = listRef.current

    if (typeof forwardedRef === 'function') {
      forwardedRef(node)
      return
    }

    if (forwardedRef && 'current' in forwardedRef) {
      forwardedRef.current = node
    }
  }, [forwardedRef])

  return (
    <>
      <DescriptionListLayoutContext.Provider
        value={{
          variant,
          horizontalOverflowBehavior,
          horizontalResponsiveMode,
          overflowResponsiveLayout,
          verticalOverflowBehavior,
          verticalResponsiveMode,
          showLabels,
          termLabel: resolvedTermLabel,
          detailsLabel: resolvedDetailsLabel,
          fixedRowHeight,
          termSize: resolvedTermSize,
          detailsSize: resolvedDetailsSize
        }}
      >
        <dl
          ref={listRef}
          data-testid={DescriptionListSelectors.container}
          data-overflow-responsive-layout={
            shouldObserveOnOverflow ? overflowResponsiveLayout : undefined
          }
          data-horizontal-responsive-fallback-active={
            shouldObserveHorizontalOverflow
              ? String(overflowResponsiveLayout !== 'base')
              : undefined
          }
          className={cn(
            listClasses[variant],
            // Retint every border (outer + dividers) by scoping the border token
            // to the lower-contrast `--border` colour for this subtree.
            borderTone === 'subtle' &&
              '[--tokens-base-border:hsl(var(--border))]',
            isBordered && 'border border-[var(--tokens-base-border)]',
            // Drop the final vertical row's bottom divider so it doesn't double
            // with the outer border.
            isBordered &&
              variant === 'vertical' &&
              '[&>*:nth-last-child(-n+2)]:border-b-0',
            isRounded && 'overflow-hidden rounded-lg',
            className
          )}
          {...props}
        >
          {variant === 'vertical' && shouldRenderLabels ? (
            <>
              <DefinitionTerm
                data-testid={DescriptionListSelectors.labels.term}
                aria-hidden="true"
                role="presentation"
                className={cn(
                  'flex items-center gap-2 border-b border-[var(--tokens-base-border)] p-2 text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-nav-head)]',
                  verticalOverflowBehavior === 'stack' &&
                    verticalResponsiveMode === 'viewport' &&
                    'hidden md:flex',
                  shouldObserveVerticalOverflow &&
                    isStackedOnOverflow &&
                    'hidden'
                )}
              >
                {resolvedTermLabel}
              </DefinitionTerm>
              <DefinitionDetails
                data-testid={DescriptionListSelectors.labels.details}
                aria-hidden="true"
                role="presentation"
                className={cn(
                  'flex items-center gap-2 border-b border-[var(--tokens-base-border)] p-2 text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-nav-head)]',
                  verticalOverflowBehavior === 'stack' &&
                    verticalResponsiveMode === 'viewport' &&
                    'hidden md:flex',
                  shouldObserveVerticalOverflow &&
                    isStackedOnOverflow &&
                    'hidden'
                )}
              >
                {resolvedDetailsLabel}
              </DefinitionDetails>
            </>
          ) : null}
          {variant === 'horizontal' && shouldRenderLabels ? (
            <div
              data-testid={DescriptionListSelectors.labels.container}
              aria-hidden="true"
              role="presentation"
              className={cn(
                'flex min-w-[7.5rem] flex-col items-start gap-1 self-stretch border-r border-[var(--tokens-base-border)] px-4 py-2',
                horizontalOverflowBehavior === 'stack' &&
                  horizontalResponsiveMode === 'viewport' &&
                  'hidden md:flex',
                horizontalOverflowBehavior === 'vertical-then-stack' &&
                  horizontalResponsiveMode === 'viewport' &&
                  'hidden md:grid md:min-w-0 md:grid-cols-2 md:gap-2 md:border-b md:border-r-0 md:px-2 md:py-2 xl:flex xl:min-w-[7.5rem] xl:grid-cols-none xl:flex-col xl:items-start xl:gap-1 xl:self-stretch xl:border-b-0 xl:border-r xl:px-4 xl:py-2',
                shouldObserveHorizontalOverflow &&
                  overflowResponsiveLayout === 'stacked' &&
                  'hidden',
                shouldObserveHorizontalOverflow &&
                  overflowResponsiveLayout === 'vertical' &&
                  'grid min-w-0 grid-cols-2 gap-2 border-b border-r-0 px-2 py-2',
                horizontalOverflowBehavior === 'stack' &&
                  horizontalResponsiveMode === 'viewport' &&
                  'border-b md:border-b-0 md:border-r'
              )}
            >
              <DefinitionTerm
                data-testid={DescriptionListSelectors.labels.term}
                role="presentation"
                className={cn(
                  'text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-nav-head)]',
                  horizontalResponsiveMode === 'viewport' &&
                    (horizontalOverflowBehavior === 'vertical-then-stack'
                      ? 'xl:text-right'
                      : 'md:text-right'),
                  shouldObserveHorizontalOverflow &&
                    overflowResponsiveLayout === 'base' &&
                    'text-right'
                )}
              >
                {resolvedTermLabel}
              </DefinitionTerm>
              <DefinitionDetails
                data-testid={DescriptionListSelectors.labels.details}
                role="presentation"
                className={cn(
                  'text-[0.75rem] font-normal leading-[150%] text-[var(--tokens-nav-head)]',
                  horizontalResponsiveMode === 'viewport' &&
                    (horizontalOverflowBehavior === 'vertical-then-stack'
                      ? 'xl:text-right'
                      : 'md:text-right'),
                  shouldObserveHorizontalOverflow &&
                    overflowResponsiveLayout === 'base' &&
                    'text-right'
                )}
              >
                {resolvedDetailsLabel}
              </DefinitionDetails>
            </div>
          ) : null}
          {children}
        </dl>
      </DescriptionListLayoutContext.Provider>
      {shouldObserveOnOverflow ? (
        <div
          ref={measurementHostRef}
          aria-hidden="true"
          role="presentation"
          style={{
            display: 'block',
            position: 'absolute',
            top: 0,
            left: '-99999px',
            height: 0,
            visibility: 'hidden',
            pointerEvents: 'none',
            overflow: 'hidden',
            whiteSpace: 'nowrap'
          }}
        />
      ) : null}
    </>
  )
}

export { DescriptionList }
