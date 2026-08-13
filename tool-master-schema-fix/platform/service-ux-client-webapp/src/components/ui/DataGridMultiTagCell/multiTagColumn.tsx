import type {
  ColDef,
  ICellRendererParams,
  ITooltipParams
} from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import type {
  BasicTagShape,
  BasicTagSize,
  BasicTagVariant
} from '@/service-design-system'
import type { TagItem } from '@/src/types/tagItem'
import { DataGridMultiTagCell } from './DataGridMultiTagCell'
import { DataGridMultiTagTooltip } from './DataGridMultiTagTooltip'
import {
  type GetItemLabelProp,
  type RenderTagProp,
  resolveRenderers
} from './multiTagShared'

export type MultiTagColumnConfig<TData, TItem> = {
  /** Column field. Also the default sort/identity key. */
  field: ColDef<TData>['field']
  /**
   * Derive the row's tags. A plain function — capture `t`, stores, etc. from the
   * surrounding column-definition scope. Used by the cell, the tooltip, and the
   * tooltip's accessible text alike, so the tag logic lives in exactly one place.
   */
  getItems: (data: TData) => readonly TItem[]
  /** Forwarded to the cell. Defaults to `'auto'` (width-based overflow). */
  maxVisible?: number | 'auto'
  /** Forwarded to the cell + tooltip for the tag group's accessible label. */
  ariaLabel?: string
  /** Tooltip-only tag renderer; defaults to `renderTag`, then the TagItem default. */
  renderTooltipTag?: (item: TItem) => ReactNode
  /** Extra column-definition props merged last (headerName, minWidth, flex, pinned, …). */
  colDef?: Partial<ColDef<TData>>
} & GetItemLabelProp<TItem> &
  RenderTagProp<TItem>

/**
 * Builds a complete ag-grid column definition for a multi-tag cell with a
 * standardized, accessible, scrollable native tooltip — the only supported way
 * to render `DataGridMultiTagCell`.
 *
 * One `getItems(data)` feeds three things so there is no duplicated tag logic:
 *  - the cell ({@link DataGridMultiTagCell}) — width-based "+n" overflow,
 *  - the tooltip component ({@link DataGridMultiTagTooltip}) — the full list,
 *  - `tooltipValueGetter` — the joined labels ag-grid uses as the trigger value
 *    and accessible text (and the keyboard-focus tooltip, see DataGridFocusTooltip).
 *
 * The grid enables `tooltipInteraction`, so long lists scroll on hover.
 *
 * For columns whose value is a delimited string, prefer {@link stringTagColumn},
 * which builds the `TagItem`s for you.
 *
 * @example
 * ```tsx
 * multiTagColumn<ClaimRow, ClaimTagItem>({
 *   field: 'tags',
 *   getItems: data => data.tags.map(tag => createTagItem(t, tag)),
 *   colDef: { minWidth: 220 }
 * })
 * ```
 */
export function multiTagColumn<TData, TItem>(
  config: MultiTagColumnConfig<TData, TItem>
): ColDef<TData> {
  const {
    field,
    getItems,
    maxVisible,
    ariaLabel,
    renderTag,
    getItemLabel,
    renderTooltipTag,
    colDef
  } = config

  // Resolve once to concrete functions. Concrete renderers satisfy the cell's and
  // tooltip's conditional `renderTag`/`getItemLabel` props for any TItem, and the
  // concrete label fn powers the plain-text tooltip value getter.
  const renderers = resolveRenderers<TItem>({
    renderTag,
    getItemLabel,
    renderTooltipTag
  })

  const CellRenderer = observer((params: ICellRendererParams<TData>) =>
    params.data == null ? null : (
      <DataGridMultiTagCell
        items={getItems(params.data)}
        renderTag={renderers.renderTag}
        getItemLabel={renderers.getItemLabel}
        maxVisible={maxVisible}
        ariaLabel={ariaLabel}
      />
    )
  )

  // A plain function component (NOT observer): DataGridFocusTooltip renders the
  // keyboard-focus tooltip only when `typeof tooltipComponent === 'function'`,
  // and observer()/memo would make it an object — falling back to plain text.
  // The tooltip is recreated each time it opens, so it reads the latest store
  // state on render without needing to be reactive.
  const TooltipComponent = (params: ITooltipParams<TData>) =>
    params.data == null ? null : (
      <DataGridMultiTagTooltip
        items={getItems(params.data)}
        renderTag={renderers.renderTag}
        renderTooltipTag={renderers.renderTooltipTag}
        getItemLabel={renderers.getItemLabel}
        ariaLabel={ariaLabel}
      />
    )

  return {
    field,
    cellRenderer: CellRenderer,
    tooltipValueGetter: (params: ITooltipParams<TData>) =>
      params.data == null
        ? ''
        : getItems(params.data).map(renderers.getItemLabel).join(', '),
    tooltipComponent: TooltipComponent,
    ...colDef
  }
}

/** Default appearance applied to the tags `stringTagColumn` generates. */
export interface StringTagProps {
  variant?: BasicTagVariant
  shape?: BasicTagShape
  size?: BasicTagSize
}

export type StringTagColumnConfig<TData> = {
  field: ColDef<TData>['field']
  /**
   * The row's tag values — either an already-split array or a single string the
   * helper splits on `separator` (trimming and dropping blanks). `null`/`undefined`
   * yields an empty cell. Lets columns whose value is a delimited string skip the
   * per-cell `string -> TagItem` mapping.
   */
  getValues: (data: TData) => string | readonly string[] | null | undefined
  /**
   * Default appearance for every generated tag. `variant` defaults to `'muted'`;
   * override any field as needed.
   */
  tag?: StringTagProps
  /** Separator for splitting a single string. Defaults to ",". */
  separator?: string | RegExp
  maxVisible?: number | 'auto'
  ariaLabel?: string
  colDef?: Partial<ColDef<TData>>
}

function toStringTagItems(
  value: string | readonly string[] | null | undefined,
  tag: StringTagProps,
  separator: string | RegExp
): TagItem[] {
  if (value == null) {
    return []
  }
  const parts = Array.isArray(value) ? value : String(value).split(separator)
  return parts
    .map(part => part.trim())
    .filter(part => part.length > 0)
    .map(label => ({ variant: 'muted', ...tag, label }))
}

/**
 * {@link multiTagColumn} for columns whose value is a delimited string (or a
 * string array): each value becomes a `TagItem` with the given default tag props,
 * so the cell, tooltip, and value getter all come for free with no per-cell
 * `string -> TagItem` mapping.
 *
 * @example
 * ```tsx
 * stringTagColumn<UserRow>({
 *   field: 'authType',
 *   getValues: data => data.authType   // "Microsoft, Google" -> muted tags
 * })
 * ```
 */
export function stringTagColumn<TData>({
  getValues,
  tag = {},
  separator = ',',
  ...rest
}: StringTagColumnConfig<TData>): ColDef<TData> {
  return multiTagColumn<TData, TagItem>({
    ...rest,
    getItems: data => toStringTagItems(getValues(data), tag, separator)
  })
}
