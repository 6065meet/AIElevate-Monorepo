import type { ReactNode } from 'react'
import {
  BasicTag,
  type BasicTagShape,
  type BasicTagSize,
  type BasicTagVariant
} from '@/service-design-system/components/current/tags/BasicTag/BasicTag'
import { BasicTagGroup } from '@/service-design-system/components/current/tags/BasicTagGroup/BasicTagGroup'
import { BasicTagLink } from '@/service-design-system/components/current/tags/BasicTagLink/BasicTagLink'
import { useDenialCodesTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { DenialCodesSelectors } from '@/service-design-system/selectors/components'

export interface DenialCodeItem {
  /** Bare denial code string, e.g. "CO16". Used as the tag label and drives the tag colour. */
  code: string
  /** Occurrences across services; rendered as "(n)" when greater than 1. */
  count?: number
  /** Human-readable description. Shown in a tooltip (interactive) or inline (static). */
  description?: string | null
  /** Stable collection key. Defaults to `code`. */
  id?: string
}

export interface DenialCodesProps {
  /** Denial codes to render. Always rendered as a group, even for a single code. */
  items: readonly DenialCodeItem[]
  /**
   * Interactive (default): an arrow-navigable group whose tags expose their
   * description through an accessible tooltip on hover and keyboard focus.
   * Non-interactive: static tags for embedding inside a tooltip, button, or other
   * already-interactive element — descriptions render inline instead.
   */
  isInteractive?: boolean
  /**
   * When set and exceeded, the first N tags render plus a "+M" overflow tooltip.
   * `'auto'` sizes the visible tags to the available width (reserving room for the
   * "+M" tag).
   */
  maxVisible?: number | 'auto'
  /**
   * Renders every code as a neutral `outline` tag instead of its code-derived
   * colour — for de-emphasised contexts (e.g. an expired claim row) where the
   * red/yellow coding would draw undue attention.
   */
  dimmed?: boolean
  /** Tag size. Defaults to 'micro'. */
  size?: BasicTagSize
  /** Accessible name for the tag group. */
  'aria-label'?: string
  className?: string
  /** Override the default data-testid for the group root. */
  testId?: string
  /** data-testid-key for the group root. */
  testIdKey?: string
}

type ResolvedDenialCodeItem = DenialCodeItem & { id: string }

const DEFAULT_SIZE: BasicTagSize = 'micro'
const DEFAULT_ARIA_LABEL = 'Denial codes'
const DENIAL_CODE_SHAPE: BasicTagShape = 'tag'

const DENIAL_CODE_ERROR_PATTERN = /^CO-?\d/
const DENIAL_CODE_WARNING_PATTERN = /^M-?\d/

const defaultOverflowAriaLabel = (count: number): string =>
  `Show ${count} more denial codes`

/** Normalise a code for colour matching: uppercase, whitespace stripped. */
function normalizeDenialCode(code: string): string {
  return code.toUpperCase().replace(/\s+/g, '')
}

/**
 * Map a denial code to its tag colour. CO-series codes are contractual
 * obligations (error/red), M-series are informational notices (warning/yellow);
 * everything else renders as a neutral outline.
 *
 * Exported as the single source of truth for denial-code colouring so callers
 * that render codes outside this component (e.g. the grid filter's selected
 * tags) stay consistent — do not duplicate the prefix rules elsewhere.
 */
export function denialCodeVariant(code: string): BasicTagVariant {
  const normalized = normalizeDenialCode(code)
  if (DENIAL_CODE_ERROR_PATTERN.test(normalized)) {
    return 'error'
  }
  if (DENIAL_CODE_WARNING_PATTERN.test(normalized)) {
    return 'yellow'
  }
  return 'outline'
}

function tagTextValue(item: DenialCodeItem): string {
  return item.count != null && item.count > 1
    ? `${item.code} (${item.count})`
    : item.code
}

function denialTooltip(item: DenialCodeItem): ReactNode {
  return item.description ? item.description : null
}

/**
 * Renders one or more denial codes as a single tag group.
 *
 * A thin mapper over `BasicTagGroup`: it owns the code → colour mapping and the
 * duplicate "(n)" label, and forwards the description as the per-tag tooltip and
 * overflow content. All interaction (arrow-key navigation, accessible tooltips,
 * "+N" overflow) lives in `BasicTagGroup`. Overflow wording comes from the
 * design-system translation context (`useDenialCodesTranslations`). Only the
 * plural component is exposed, so even a lone code arrives in a group.
 */
export function DenialCodes({
  items,
  isInteractive = true,
  maxVisible,
  size = DEFAULT_SIZE,
  dimmed = false,
  'aria-label': ariaLabel = DEFAULT_ARIA_LABEL,
  className,
  testId,
  testIdKey
}: DenialCodesProps) {
  const { translations } = useDenialCodesTranslations()

  if (items.length === 0) {
    return null
  }

  const tagItems: ResolvedDenialCodeItem[] = items.map(item => ({
    ...item,
    id: item.id ?? item.code
  }))

  return (
    <BasicTagGroup
      items={tagItems}
      isInteractive={isInteractive}
      maxVisible={maxVisible}
      getTooltip={denialTooltip}
      aria-label={ariaLabel}
      className={className}
      testId={testId ?? DenialCodesSelectors.container}
      testIdKey={testIdKey}
      overflowLabel={translations.overflowLabel}
      overflowAriaLabel={
        translations.overflowAriaLabel ?? defaultOverflowAriaLabel
      }
      renderOverflowTooltip={hiddenItems => (
        <DenialCodesTooltipContent items={hiddenItems} />
      )}
      overflowTagSize={size}
      overflowTagShape={DENIAL_CODE_SHAPE}
    >
      {item => (
        <BasicTag
          id={item.id}
          variant={dimmed ? 'outline' : denialCodeVariant(item.code)}
          size={size}
          shape={DENIAL_CODE_SHAPE}
          textValue={tagTextValue(item)}
          testIdKey={item.id}
        >
          {item.code}
          {item.count != null && item.count > 1 && (
            <span className="font-normal"> ({item.count})</span>
          )}
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}

export interface DenialCodeLinkProps {
  /** The denial code, e.g. "N115". Drives the tag colour. */
  code: string
  /** Destination URL the code links to. */
  href: string
  /**
   * External link: opens in a new tab and renders a trailing external-link icon
   * inside the tag. When false (default), renders the in-app `Link`.
   */
  isExternal?: boolean
  /** Tag size. Defaults to 'micro'. */
  size?: BasicTagSize
  /** Accessible name for the link. Defaults to the bare code. */
  'aria-label'?: string
}

/**
 * A single denial code rendered as a link: the whole tag is clickable, with the
 * external-link icon placed *inside* the tag (via the tag's trailing slot).
 *
 * A thin specialisation of `BasicTagLink`: it just supplies the denial-code
 * colour (via the shared code → variant mapping) and tag shape. `BasicTagLink`
 * does the heavy lifting — wrapping the static tag in `ExternalLink`/`Link`,
 * placing the external-link icon inside the tag, and the pointer/hover affordances.
 */
export function DenialCodeLink({
  code,
  href,
  isExternal = false,
  size = DEFAULT_SIZE,
  'aria-label': ariaLabel
}: DenialCodeLinkProps) {
  return (
    <BasicTagLink
      href={href}
      isExternal={isExternal}
      variant={denialCodeVariant(code)}
      shape={DENIAL_CODE_SHAPE}
      size={size}
      aria-label={ariaLabel ?? code}
    >
      {code}
    </BasicTagLink>
  )
}

export interface DenialCodesTooltipContentProps {
  /** Denial codes to list, e.g. a group's hidden overflow or a grid row's full set. */
  items: readonly DenialCodeItem[]
  /** Accessible name for the listed group. */
  'aria-label'?: string
  className?: string
}

/**
 * The content of a denial-codes tooltip: every item as a static tag, aligned
 * with its description when one is present. This is exactly what the "+N"
 * overflow tooltip shows — exported so external tooltip hosts (e.g. a
 * data-grid's `tooltipComponent`) can present any set of codes identically.
 * Pair with `TooltipSurface` when the host doesn't provide the tooltip chrome.
 */
export function DenialCodesTooltipContent({
  items,
  'aria-label': ariaLabel = DEFAULT_ARIA_LABEL,
  className
}: DenialCodesTooltipContentProps) {
  return (
    <div className={cn('max-h-64 max-w-xs overflow-y-auto', className)}>
      <DenialCodes isInteractive={false} items={items} aria-label={ariaLabel} />
    </div>
  )
}
