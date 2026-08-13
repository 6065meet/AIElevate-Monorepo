import React, { Fragment, type ReactNode } from 'react'
import {
  type TagGroupProps as AriaTagGroupProps,
  type TagListProps as AriaTagListProps,
  Text
} from 'react-aria-components'
import {
  BasicTag,
  type BasicTagShape,
  type BasicTagSize
} from '@/service-design-system/components/current/tags/BasicTag/BasicTag'
import {
  TagGroup,
  TagList
} from '@/service-design-system/components/ui/tag-group'
import { Label } from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'
import { TagSelectors } from '@/service-design-system/selectors/components'
import { BasicTagRenderContext } from '../BasicTagRenderContext'
import { useAutoOverflow } from './useAutoOverflow'
import { useTagGroupTooltips } from './useTagGroupTooltips'

interface BasicTagGroupProps<T>
  extends Omit<AriaTagGroupProps, 'children'>,
    Pick<AriaTagListProps<T>, 'items' | 'children' | 'renderEmptyState'> {
  label?: string
  description?: string
  errorMessage?: string
  allowsRemoving?: boolean
  onRemove?: (keys: Set<React.Key>) => void
  isDisabled?: boolean
  isInteractive?: boolean
  tagListClassName?: string
  labelLayout?: 'above' | 'before'
  /**
   * Per-tag tooltip content. When set, the group exposes each tag's description
   * through a single shared, accessible tooltip on hover and keyboard focus
   * (interactive groups). In a non-interactive group the content renders inline
   * as a `tag | description` grid instead. Requires the `items` + render-fn form.
   */
  getTooltip?: (item: T) => ReactNode
  /**
   * When set and exceeded, the first N tags render plus a "+M" overflow tag
   * (arrow-navigable, with the hidden items in its tooltip). `'auto'` sizes the
   * visible tags to the available width (reserving the "+M" tag) so the group
   * never wraps. In a non-interactive group both forms truncate to a plain "+M"
   * pill with no tooltip of its own — hosts like data-grid cells provide their
   * own tooltip.
   */
  maxVisible?: number | 'auto'
  /**
   * Accessible label for the "+M" overflow trigger. A string, or a function of
   * the hidden count (so the label can read "Show 3 more…").
   */
  overflowAriaLabel?: string | ((count: number) => string)
  /**
   * Visible label for the "+M" overflow trigger. A ReactNode, or a function of
   * the hidden count. Defaults to `+{count}`.
   */
  overflowLabel?: ReactNode | ((count: number) => ReactNode)
  /**
   * Custom content for the "+M" overflow tag's tooltip, given the hidden items.
   * Lets business wrappers share one tooltip-content component between the
   * overflow tooltip and external tooltip hosts. Defaults to a static group of
   * the hidden tags (with their `getTooltip` content inline).
   */
  renderOverflowTooltip?: (hiddenItems: T[]) => ReactNode
  /** data-testid for the overflow trigger. */
  overflowTestId?: string
  /** data-testid-key for the overflow trigger. */
  overflowTestIdKey?: string
  /** Size of the muted "+M" overflow pill. Defaults to 'micro'. */
  overflowTagSize?: BasicTagSize
  /** Shape of the muted "+M" overflow pill. Defaults to 'tag'. */
  overflowTagShape?: BasicTagShape
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/** Collection key for an item, mirroring react-aria (`id` then `key`). No assertions. */
function itemKey(item: object): string | null {
  if ('id' in item) {
    const value = item.id
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value)
    }
  }
  if ('key' in item) {
    const value = item.key
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value)
    }
  }
  return null
}

/** Resolve a count-aware accessible label (string or formatter). */
function resolveOverflowAriaLabel(
  overflowAriaLabel: string | ((count: number) => string) | undefined,
  count: number
): string | undefined {
  return typeof overflowAriaLabel === 'function'
    ? overflowAriaLabel(count)
    : overflowAriaLabel
}

/** Resolve a count-aware visible overflow label; defaults to `+{count}`. */
function resolveOverflowLabel(
  overflowLabel: ReactNode | ((count: number) => ReactNode) | undefined,
  count: number
): ReactNode {
  if (typeof overflowLabel === 'function') {
    return overflowLabel(count)
  }
  return overflowLabel ?? `+${count}`
}

/** Reserved collection key for the synthetic "+N" overflow tag. */
const OVERFLOW_ITEM_KEY = '__basicTagGroupOverflow'

/** Synthetic collection entry rendered as the arrow-navigable "+N" tag. */
interface OverflowItem {
  id: string
  overflowCount: number
}

/** Narrows a collection entry to the overflow marker (no assertions). */
function isOverflowItem(item: object): item is OverflowItem {
  return 'overflowCount' in item
}

function renderStaticTagGroupChildren<T extends object>({
  items,
  children,
  renderEmptyState: _renderEmptyState
}: Pick<BasicTagGroupProps<T>, 'items' | 'children' | 'renderEmptyState'>) {
  if (typeof children !== 'function') {
    return children
  }

  if (!items) {
    return null
  }

  const staticItems = Array.from(items)

  if (staticItems.length === 0) {
    return null
  }

  return staticItems.map(item => children(item))
}

function BasicTagGroup<T extends object>({
  label,
  description,
  className,
  errorMessage,
  items,
  children,
  renderEmptyState,
  allowsRemoving,
  onRemove,
  isDisabled,
  isInteractive = true,
  tagListClassName,
  labelLayout = 'above',
  getTooltip,
  maxVisible,
  overflowAriaLabel,
  overflowLabel,
  renderOverflowTooltip,
  overflowTestId,
  overflowTestIdKey,
  overflowTagSize = 'micro',
  overflowTagShape = 'tag',
  testId,
  testIdKey,
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: BasicTagGroupProps<T>) {
  // When the group has isDisabled defined, override individual tag disabled state
  // and prevent interactions at the group level
  const groupProps = {
    ...props,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    onRemove: isDisabled || !allowsRemoving ? undefined : onRemove,
    'data-disabled': isDisabled || undefined
  }

  const contextValue = React.useMemo(
    () => ({
      isDisabled,
      isInteractive
    }),
    [isDisabled, isInteractive]
  )

  // Create a modified children function that ensures tags inherit the disabled state
  const modifiedChildren = React.useMemo(() => {
    if (
      !children ||
      isDisabled === undefined ||
      typeof children !== 'function'
    ) {
      return children
    }

    const disabledProps = { isDisabled: true }
    return (item: T) => {
      const child = children(item)

      // If the group is disabled, clone the child with the disabled prop.
      // cloneElement already merges existing props, so no spread is needed.
      if (React.isValidElement(child) && isDisabled) {
        return React.cloneElement(child, disabledProps)
      }

      return child
    }
  }, [children, isDisabled])

  const supportsExtras = typeof children === 'function' && items != null
  const itemArray = items != null ? Array.from(items) : []
  const usesTooltips =
    isInteractive && supportsExtras && typeof getTooltip === 'function'

  // Map tags by key so the delegated tooltip can resolve content for the
  // focused/hovered tag. Keyed across all items (cheap) so the lookup is stable
  // regardless of how many are currently visible. The shared tooltip hook stays
  // unconditional (cheap when idle); its handlers are only attached to the
  // wrapper when getTooltip is set.
  const tagByKey = new Map<string, T>()
  for (const item of itemArray) {
    const key = itemKey(item)
    if (key !== null) {
      tagByKey.set(key, item)
    }
  }
  // Hidden items backing the "+N" tag's tooltip. Held in a ref because the
  // overflow count depends on the auto-overflow hook below (resolved after this
  // call); `getContent` reads the latest value lazily when the tooltip opens.
  const overflowItemsRef = React.useRef<T[]>([])
  const tooltips = useTagGroupTooltips({
    getContent: key => {
      if (key === OVERFLOW_ITEM_KEY) {
        const hidden = overflowItemsRef.current
        if (hidden.length === 0) {
          return null
        }
        if (typeof renderOverflowTooltip === 'function') {
          return renderOverflowTooltip(hidden)
        }
        if (typeof children !== 'function') {
          return null
        }
        return (
          <div className="max-h-64 max-w-xs overflow-y-auto">
            <BasicTagGroup
              isInteractive={false}
              items={hidden}
              getTooltip={getTooltip}
              aria-label={resolveOverflowAriaLabel(
                overflowAriaLabel,
                hidden.length
              )}
            >
              {children}
            </BasicTagGroup>
          </div>
        )
      }
      const item = tagByKey.get(key)
      return item != null && typeof getTooltip === 'function'
        ? getTooltip(item)
        : null
    }
  })

  // The static layout shows descriptions inline as a tag|description grid when
  // any are present; that grid never truncates (it *is* the overflow content).
  const staticInlineRows =
    !isInteractive &&
    typeof getTooltip === 'function' &&
    typeof children === 'function' &&
    itemArray.some(item => getTooltip(item) != null)

  // Resolve `maxVisible` to a concrete cut-off. `'auto'` measures the available
  // width (reserving the "+N" pill) and is `undefined` until first measured,
  // during which every tag renders so each can be measured. Works in both the
  // interactive collection and the static wrap layout.
  const isAuto = maxVisible === 'auto'
  const autoActive =
    isAuto &&
    supportsExtras &&
    (isInteractive ? true : !staticInlineRows && typeof children === 'function')
  const overflowMeasureRef = React.useRef<HTMLDivElement>(null)
  const staticRootRef = React.useRef<HTMLDivElement>(null)
  const autoMaxVisible = useAutoOverflow({
    enabled: autoActive,
    itemKeys: itemArray.map(itemKey),
    containerRef: isInteractive ? tooltips.groupRef : staticRootRef,
    overflowRef: overflowMeasureRef
  })
  const numericMaxVisible = isAuto
    ? autoMaxVisible
    : typeof maxVisible === 'number'
      ? maxVisible
      : undefined
  const hasOverflow =
    isInteractive &&
    supportsExtras &&
    numericMaxVisible != null &&
    itemArray.length > numericMaxVisible
  const visibleItems = hasOverflow
    ? itemArray.slice(0, numericMaxVisible)
    : itemArray
  const overflowItems = hasOverflow ? itemArray.slice(numericMaxVisible) : []
  overflowItemsRef.current = overflowItems

  function renderChrome(content: ReactNode) {
    return (
      <>
        {label && (
          <Label
            data-testid={TagSelectors.group.label}
            data-testid-key={testIdKey}
          >
            {label}
          </Label>
        )}
        {content}
        {description && (
          <Text
            data-testid={TagSelectors.group.description}
            className="text-sm text-muted-foreground"
            slot="description"
          >
            {description}
          </Text>
        )}
        {errorMessage && (
          <Text
            data-testid={TagSelectors.group.errorMessage}
            className="text-sm text-destructive"
            slot="errorMessage"
          >
            {errorMessage}
          </Text>
        )}
      </>
    )
  }

  // ---- Non-interactive ----
  if (!isInteractive) {
    const staticItems = supportsExtras ? itemArray : []
    const tooltipFor = typeof getTooltip === 'function' ? getTooltip : undefined
    const inlineRows = staticInlineRows

    // Static overflow: `maxVisible` (numeric or measured 'auto') truncates the
    // wrap layout to the first N tags plus a non-focusable "+N" pill (no tooltip
    // of its own — hosts like data-grid cells provide their own). The inline
    // tag|description grid always shows everything, since it *is* the overflow
    // content.
    const staticHasOverflow =
      !inlineRows &&
      typeof children === 'function' &&
      numericMaxVisible != null &&
      staticItems.length > numericMaxVisible
    const staticVisibleItems = staticHasOverflow
      ? staticItems.slice(0, numericMaxVisible)
      : staticItems
    const staticOverflowCount = staticItems.length - staticVisibleItems.length
    const staticOverflowLabel = resolveOverflowLabel(
      overflowLabel,
      staticOverflowCount
    )

    return (
      <BasicTagRenderContext.Provider value={contextValue}>
        <div
          ref={staticRootRef}
          data-testid={testId ?? TagSelectors.group.container}
          data-testid-key={testIdKey}
          data-disabled={isDisabled || undefined}
          id={id}
          className={cn(
            'group flex gap-2',
            {
              'flex-col': labelLayout === 'above',
              'flex-row items-center': labelLayout === 'before'
            },
            className
          )}
        >
          {renderChrome(
            inlineRows && typeof children === 'function' ? (
              <div
                className={cn(
                  'grid grid-cols-[max-content_1fr] items-start gap-x-3 gap-y-1',
                  tagListClassName
                )}
              >
                {staticItems.map(item => (
                  <Fragment key={itemKey(item) ?? undefined}>
                    <div className="flex items-start">{children(item)}</div>
                    <div className="flex items-start text-sm text-muted-foreground">
                      {tooltipFor?.(item)}
                    </div>
                  </Fragment>
                ))}
              </div>
            ) : (
              <div
                data-overflow-list
                className={cn(
                  'flex flex-wrap items-center gap-2',
                  // 'auto' never wraps: between a resize (or the initial
                  // measure-all pass) and the recompute, overflowing tags clip
                  // off the edge instead of flashing onto a second line.
                  autoActive && 'flex-nowrap',
                  tagListClassName
                )}
              >
                {typeof children === 'function' && supportsExtras
                  ? // Keyed wrapper spans so `maxVisible="auto"` can measure each
                    // tag by `data-key`, mirroring the interactive rows.
                    staticVisibleItems.map(item => (
                      <span
                        key={itemKey(item) ?? undefined}
                        data-overflow-item
                        data-key={itemKey(item) ?? undefined}
                        className={cn(
                          'inline-flex min-w-0',
                          autoActive && 'shrink-0'
                        )}
                      >
                        {children(item)}
                      </span>
                    ))
                  : renderStaticTagGroupChildren({
                      items,
                      children,
                      renderEmptyState
                    })}
                {staticHasOverflow && (
                  <BasicTag
                    isInteractive={false}
                    variant="muted"
                    size={overflowTagSize}
                    shape={overflowTagShape}
                    textValue={
                      typeof staticOverflowLabel === 'string'
                        ? staticOverflowLabel
                        : `+${staticOverflowCount}`
                    }
                    testId={overflowTestId}
                    testIdKey={overflowTestIdKey}
                    className={autoActive ? 'shrink-0' : undefined}
                  >
                    {staticOverflowLabel}
                  </BasicTag>
                )}
                {autoActive && (
                  // Off-layout copy of the "+N" pill, measured so auto-overflow
                  // can reserve its width (uses the worst-case digit count).
                  <div
                    ref={overflowMeasureRef}
                    aria-hidden
                    className="pointer-events-none invisible absolute"
                  >
                    <BasicTag
                      isInteractive={false}
                      variant="muted"
                      size={overflowTagSize}
                      shape={overflowTagShape}
                      textValue={`+${itemArray.length}`}
                    >
                      +{itemArray.length}
                    </BasicTag>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </BasicTagRenderContext.Provider>
    )
  }

  // ---- Interactive ----
  // `isRoot` controls whether the TagGroup is the outermost element (and so owns
  // the root testId/testIdKey). In the extras path the delegation wrapper is the
  // root instead, so the TagGroup drops the testId to avoid duplication.
  const tagGroupShell = (
    tagList: ReactNode,
    { isRoot }: { isRoot: boolean }
  ) => (
    <TagGroup
      data-testid={
        isRoot ? (testId ?? TagSelectors.group.container) : undefined
      }
      data-testid-key={isRoot ? testIdKey : undefined}
      className={cn(
        'group flex gap-2',
        {
          'flex-col': labelLayout === 'above',
          'flex-row items-center': labelLayout === 'before'
        },
        className
      )}
      {...groupProps}
    >
      {renderChrome(tagList)}
    </TagGroup>
  )

  // Plain interactive group — byte-identical to the original render. `'auto'`
  // always takes the wrapper path so it has a container to measure.
  if (!usesTooltips && !hasOverflow && !autoActive) {
    return (
      <BasicTagRenderContext.Provider value={contextValue}>
        {tagGroupShell(
          <TagList
            items={items}
            renderEmptyState={renderEmptyState}
            className={cn('items-center', tagListClassName)}
          >
            {modifiedChildren}
          </TagList>,
          { isRoot: true }
        )}
      </BasicTagRenderContext.Provider>
    )
  }

  // Extras path: the "+N" overflow is a real, arrow-navigable collection tag
  // whose hidden-items tooltip is served by the same group delegation as the
  // per-tag tooltips — so it needs no separate Button/TooltipTrigger.
  const collectionItems: Array<T | OverflowItem> = hasOverflow
    ? [
        ...visibleItems,
        { id: OVERFLOW_ITEM_KEY, overflowCount: overflowItems.length }
      ]
    : visibleItems

  const renderCollectionItem = (item: T | OverflowItem): ReactNode => {
    if (isOverflowItem(item)) {
      const count = item.overflowCount
      const visibleLabel = resolveOverflowLabel(overflowLabel, count)
      const overflowAria = resolveOverflowAriaLabel(overflowAriaLabel, count)
      const textValue =
        typeof visibleLabel === 'string' ? visibleLabel : `+${count}`
      return (
        <BasicTag
          id={OVERFLOW_ITEM_KEY}
          variant="muted"
          size={overflowTagSize}
          shape={overflowTagShape}
          textValue={textValue}
          aria-label={overflowAria}
          testId={overflowTestId}
          testIdKey={overflowTestIdKey}
          className={cn('cursor-help', autoActive && 'shrink-0')}
        >
          {visibleLabel}
        </BasicTag>
      )
    }

    const child =
      typeof modifiedChildren === 'function' ? modifiedChildren(item) : null

    // Tags that will surface a tooltip get the help cursor so mouse users have
    // an affordance; under 'auto' every tag keeps its natural width (shrink-0)
    // so measurements stay accurate in the nowrap list. cloneElement replaces
    // className outright, so merge the child's own value first (BasicTag
    // cn-merges whatever arrives).
    const hasTooltipContent =
      usesTooltips &&
      typeof getTooltip === 'function' &&
      getTooltip(item) != null
    const addedClassName = cn(
      autoActive && 'shrink-0',
      hasTooltipContent && 'cursor-help'
    )
    if (addedClassName !== '' && React.isValidElement(child)) {
      let childClassName: string | undefined
      const childProps: unknown = child.props
      if (
        childProps !== null &&
        typeof childProps === 'object' &&
        'className' in childProps &&
        typeof childProps.className === 'string'
      ) {
        childClassName = childProps.className
      }
      const mergedProps = { className: cn(childClassName, addedClassName) }
      return React.cloneElement(child, mergedProps)
    }

    return child
  }

  // The shared delegation + tooltip cover both per-tag tooltips and the overflow
  // tag's hidden-items tooltip, so it is active whenever either is present.
  const usesDelegation = usesTooltips || hasOverflow

  return (
    <BasicTagRenderContext.Provider value={contextValue}>
      <div
        ref={tooltips.groupRef}
        data-testid={testId ?? TagSelectors.group.container}
        data-testid-key={testIdKey}
        className="flex flex-wrap items-center gap-1"
        {...(usesDelegation ? tooltips.delegationProps : {})}
      >
        {tagGroupShell(
          <TagList
            items={collectionItems}
            renderEmptyState={renderEmptyState}
            className={cn(
              'items-center',
              // 'auto' never wraps: between a resize (or the initial
              // measure-all pass) and the recompute, overflowing tags clip off
              // the edge instead of flashing onto a second line.
              autoActive && 'flex-nowrap',
              tagListClassName
            )}
          >
            {renderCollectionItem}
          </TagList>,
          { isRoot: false }
        )}
        {autoActive && (
          // Off-layout copy of the "+N" pill, measured so auto-overflow can
          // reserve its width (uses the worst-case digit count).
          <div
            ref={overflowMeasureRef}
            aria-hidden
            className="pointer-events-none invisible absolute"
          >
            <BasicTag
              isInteractive={false}
              variant="muted"
              size={overflowTagSize}
              shape={overflowTagShape}
              textValue={`+${itemArray.length}`}
            >
              +{itemArray.length}
            </BasicTag>
          </div>
        )}
        {usesDelegation && tooltips.tooltip}
      </div>
    </BasicTagRenderContext.Provider>
  )
}

export * from '@/service-design-system/components/ui/tag-group'
export { BasicTagGroup, type BasicTagGroupProps }
