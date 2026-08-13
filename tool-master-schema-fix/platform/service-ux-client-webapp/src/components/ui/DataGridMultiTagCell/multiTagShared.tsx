import type { ReactNode } from 'react'
import { Fragment } from 'react'
import type { BasicTagShape, BasicTagSize } from '@/service-design-system'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { cn } from '@/src/libs/utils'
import type { TagItem } from '@/src/types/tagItem'

export type { TagItem } from '@/src/types/tagItem'

// ---------------------------------------------------------------------------
// Conditional render props: when TItem has a `label` field both helpers are
// optional (the defaults below derive everything from the item); otherwise the
// caller must supply them so opaque items still render and label sensibly.
// ---------------------------------------------------------------------------
type HasLabel = { label: string }
type MaybeHasLabel<T> = T extends HasLabel ? true : false

export type GetItemLabelProp<TItem> =
  MaybeHasLabel<TItem> extends true
    ? { getItemLabel?: (item: TItem) => string }
    : { getItemLabel: (item: TItem) => string }

export type RenderTagProp<TItem> =
  MaybeHasLabel<TItem> extends true
    ? { renderTag?: (item: TItem) => ReactNode }
    : { renderTag: (item: TItem) => ReactNode }

// ---------------------------------------------------------------------------
// Default renderers derived from TagItem fields
// ---------------------------------------------------------------------------
const TAG_ITEM_DEFAULT_SIZE: BasicTagSize = 'micro'
const TAG_ITEM_DEFAULT_SHAPE: BasicTagShape = 'pill'

// Narrows an opaque item to the TagItem-shaped contract the defaults rely on.
// The conditional prop types above guarantee this holds whenever the defaults
// are used, but TypeScript cannot carry that guarantee into resolveRenderers,
// so a runtime guard keeps the defaults honest without casting.
function hasLabel(item: unknown): item is HasLabel & Partial<TagItem> {
  return (
    typeof item === 'object' &&
    item !== null &&
    'label' in item &&
    typeof item.label === 'string'
  )
}

/**
 * Renders a BasicTag from a TagItem-shaped object. When rendering for the
 * tooltip variant, applies `tooltipMaxWidth` from the item.
 */
function defaultRenderTagItem(
  tagItem: HasLabel & Partial<TagItem>,
  isTooltip: boolean
): ReactNode {
  return (
    <BasicTag
      textValue={tagItem.label}
      variant={tagItem.variant}
      size={tagItem.size ?? TAG_ITEM_DEFAULT_SIZE}
      shape={tagItem.shape ?? TAG_ITEM_DEFAULT_SHAPE}
      isInteractive={tagItem.isInteractive}
      leading={tagItem.leading}
      trailing={tagItem.trailing}
      maxWidth={isTooltip ? (tagItem.tooltipMaxWidth ?? undefined) : undefined}
    >
      {tagItem.label}
    </BasicTag>
  )
}

export interface ResolvedRenderers<TItem> {
  renderTag: (item: TItem) => ReactNode
  renderTooltipTag: (item: TItem) => ReactNode
  getItemLabel: (item: TItem) => string
}

/**
 * Resolves the optional render props to concrete functions, falling back to the
 * TagItem-derived defaults. `renderTooltipTag` defaults to `renderTag` when an
 * explicit `renderTag` is supplied (so a custom tag looks the same in both
 * places), otherwise to the tooltip-variant default.
 */
export function resolveRenderers<TItem>(props: {
  renderTag?: (item: TItem) => ReactNode
  renderTooltipTag?: (item: TItem) => ReactNode
  getItemLabel?: (item: TItem) => string
}): ResolvedRenderers<TItem> {
  const getItemLabel =
    props.getItemLabel ?? ((item: TItem) => (hasLabel(item) ? item.label : ''))

  const renderTag =
    props.renderTag ??
    ((item: TItem) =>
      hasLabel(item) ? defaultRenderTagItem(item, false) : null)

  const renderTooltipTag =
    props.renderTooltipTag ??
    (props.renderTag
      ? renderTag
      : (item: TItem) =>
          hasLabel(item) ? defaultRenderTagItem(item, true) : null)

  return { renderTag, renderTooltipTag, getItemLabel }
}

/**
 * Normalises `maxVisible`: `'auto'` is the default; non-finite or sub-1 numbers
 * fall back to `'auto'` too. A finite number ≥ 1 is floored to a fixed count.
 */
export function resolveMaxVisible(
  maxVisible: number | 'auto' | undefined
): number | 'auto' {
  if (maxVisible === undefined || maxVisible === 'auto') {
    return 'auto'
  }
  if (!Number.isFinite(maxVisible) || maxVisible < 1) {
    return 'auto'
  }
  return Math.floor(maxVisible)
}

// ---------------------------------------------------------------------------
// Tag-group rendering
// ---------------------------------------------------------------------------

// BasicTagGroup needs keyed, object-shaped collection items so `maxVisible`
// (auto or numeric) can render and — for `'auto'` — measure each tag. Wrapping
// every item with a synthetic index key makes this work uniformly whether the
// caller passes primitive strings or richer objects.
interface KeyedItem<TItem> {
  id: number
  item: TItem
}

export interface RenderTagGroupOptions<TItem> {
  items: readonly TItem[]
  renderTag: (item: TItem) => ReactNode
  ariaLabel: string
  className?: string
  tagListClassName?: string
  /** Omit (or pass `undefined`) to show every tag with no "+n" overflow. */
  maxVisible?: number | 'auto'
}

export function renderTagGroup<TItem>({
  items,
  renderTag,
  ariaLabel,
  className,
  tagListClassName,
  maxVisible
}: RenderTagGroupOptions<TItem>) {
  const keyedItems: KeyedItem<TItem>[] = items.map((item, index) => ({
    id: index,
    item
  }))
  return (
    <BasicTagGroup
      aria-label={ariaLabel}
      className={cn('pill-group min-w-0', className)}
      isInteractive={false}
      items={keyedItems}
      maxVisible={maxVisible}
      tagListClassName={tagListClassName}
    >
      {({ item }: KeyedItem<TItem>) => <Fragment>{renderTag(item)}</Fragment>}
    </BasicTagGroup>
  )
}
