import type React from 'react'
import type {
  SemanticTone,
  SemanticToneIntensity
} from '@/service-design-system/lib/themeVariants'
import { cn } from '@/service-design-system/lib/utils'
import { DescriptionListSelectors } from '@/service-design-system/selectors/components/DescriptionList'
import type { TextSemanticVariant } from '../../typography/Text'
import { DefinitionDetails } from './DefinitionDetails'
import { DefinitionTerm, type DefinitionTermSurface } from './DefinitionTerm'
import { useDescriptionListLayoutContext } from './DescriptionList'
import type { DefinitionTextSize } from './descriptionListSizing'

export type DefinitionItemDetailsAlign = 'start' | 'center' | 'end'

export interface DefinitionItemProps
  extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * The term/label to display
   */
  term: React.ReactNode
  /**
   * The details/value to display
   */
  details: React.ReactNode
  /**
   * Additional className for the term element
   */
  termClassName?: string
  /**
   * Additional className for the details element
   */
  detailsClassName?: string
  /**
   * Horizontal alignment for details content.
   * `end` right-aligns text and pushes content to the right edge.
   * @default 'start'
   */
  detailsAlign?: DefinitionItemDetailsAlign
  /**
   * Semantic text variant for the term label.
   */
  termVariant?: TextSemanticVariant
  /**
   * Applies a neutral surface tint to the term cell (e.g. a tinted label
   * column in a vertical, table-style list).
   */
  termSurface?: DefinitionTermSurface
  /**
   * Semantic text variant for the details value.
   */
  detailsVariant?: TextSemanticVariant
  /**
   * Font-size for both term and details, applied independently of the semantic
   * variants (which only set colour/weight). Overrides the `DescriptionList`
   * default; `termSize`/`detailsSize` override this per column.
   */
  size?: DefinitionTextSize
  /**
   * Font-size for the term, overriding `size` and the list default.
   */
  termSize?: DefinitionTextSize
  /**
   * Font-size for the details value, overriding `size` and the list default.
   */
  detailsSize?: DefinitionTextSize
  /**
   * Applies a semantic surface treatment to the details cell.
   */
  detailsSurfaceTone?: SemanticTone
  /**
   * Controls the intensity of the semantic details surface treatment.
   * @default 'light'
   */
  detailsSurfaceToneIntensity?: SemanticToneIntensity
  /**
   * Adds a visual separator before this definition item.
   */
  isSeparated?: boolean
  /**
   * Controls the trailing border in horizontal layout.
   * @default true
   */
  showTrailingBorder?: boolean
  /**
   * Sets data-testid-key on the container, term, and details elements for granular test targeting
   */
  testIdKey?: string
  /**
   * Ref to the div element
   */
  ref?: React.Ref<HTMLDivElement>
}

/**
 * A convenience component that combines DefinitionTerm and DefinitionDetails.
 * Wraps both in a div with appropriate spacing.
 */
function DefinitionItem({
  className,
  term,
  details,
  termClassName,
  detailsClassName,
  detailsAlign = 'start',
  termVariant,
  termSurface,
  detailsVariant,
  detailsSurfaceTone,
  detailsSurfaceToneIntensity = 'light',
  size,
  termSize,
  detailsSize,
  isSeparated,
  showTrailingBorder = true,
  testIdKey,
  ref,
  ...props
}: DefinitionItemProps) {
  const {
    variant,
    horizontalOverflowBehavior,
    horizontalResponsiveMode,
    overflowResponsiveLayout,
    fixedRowHeight,
    termSize: contextTermSize,
    detailsSize: contextDetailsSize
  } = useDescriptionListLayoutContext()

  // Size is resolved independently of the variant so a variant only changes
  // colour/weight. Precedence: explicit term/details > combined `size` > list.
  const resolvedTermSize = termSize ?? size ?? contextTermSize
  const resolvedDetailsSize = detailsSize ?? size ?? contextDetailsSize

  // Font-size now comes solely from the resolved size class, so these defaults
  // carry only colour/weight/line-height.
  const defaultHorizontalVerticalTermTypographyClass =
    !termVariant && variant !== 'default'
      ? 'font-normal leading-[150%] text-[var(--tokens-nav-head)]'
      : undefined

  const defaultHorizontalVerticalDetailsTypographyClass =
    !detailsVariant && variant !== 'default'
      ? 'text-[var(--tokens-base-text)] font-normal leading-[150%]'
      : undefined

  const detailsTextAlignClass = {
    start: 'text-left',
    center: 'text-center',
    end: 'text-right'
  }[detailsAlign]

  const detailsJustifyClass = {
    start: 'justify-start',
    center: 'justify-center',
    end: 'justify-end'
  }[detailsAlign]

  if (variant === 'vertical') {
    return (
      <>
        <DefinitionTerm
          className={cn(
            'flex items-center gap-2 border-b border-[var(--tokens-base-border)] p-2',
            isSeparated && 'border-t border-[var(--tokens-base-border)]',
            defaultHorizontalVerticalTermTypographyClass,
            fixedRowHeight && 'h-small',
            className,
            termClassName
          )}
          variant={termVariant}
          size={resolvedTermSize}
          surface={termSurface}
          testIdKey={testIdKey}
          {...props}
        >
          {term}
        </DefinitionTerm>
        <DefinitionDetails
          className={cn(
            // `min-w-0` lets this grid/flex item shrink below its intrinsic
            // content width so wide values (e.g. tag groups) stay inside the
            // column and collapse/overflow instead of widening the row.
            'flex min-w-0 items-center gap-2 border-b border-[var(--tokens-base-border)] p-2',
            defaultHorizontalVerticalDetailsTypographyClass,
            detailsJustifyClass,
            detailsTextAlignClass,
            fixedRowHeight && 'h-small',
            className,
            detailsClassName
          )}
          variant={detailsVariant}
          size={resolvedDetailsSize}
          surfaceTone={detailsSurfaceTone}
          surfaceToneIntensity={detailsSurfaceToneIntensity}
          testIdKey={testIdKey}
        >
          {details}
        </DefinitionDetails>
      </>
    )
  }

  if (variant === 'horizontal') {
    const isOverflowResponsiveStackActive =
      horizontalResponsiveMode === 'on-overflow' &&
      overflowResponsiveLayout === 'stacked'

    const isOverflowResponsiveVerticalActive =
      horizontalResponsiveMode === 'on-overflow' &&
      overflowResponsiveLayout === 'vertical'

    return (
      <div
        ref={ref}
        data-testid={DescriptionListSelectors.item.container}
        data-testid-key={testIdKey}
        className={cn(
          'flex min-w-[10rem] flex-col items-start gap-1 self-stretch px-4 py-2',
          showTrailingBorder
            ? 'border-r border-[var(--tokens-base-border)]'
            : 'border-r-0',
          horizontalOverflowBehavior === 'scroll' && 'shrink-0',
          horizontalOverflowBehavior === 'stack' &&
            horizontalResponsiveMode === 'on-overflow' &&
            overflowResponsiveLayout === 'base' &&
            'shrink-0',
          horizontalOverflowBehavior === 'vertical-then-stack' &&
            horizontalResponsiveMode === 'on-overflow' &&
            overflowResponsiveLayout === 'base' &&
            'shrink-0',
          isOverflowResponsiveStackActive && 'min-w-0 border-b border-r-0',
          isOverflowResponsiveVerticalActive &&
            'grid min-w-0 w-full grid-cols-2 gap-2 border-b border-r-0 px-2 py-2',
          horizontalOverflowBehavior === 'stack' &&
            horizontalResponsiveMode === 'viewport' &&
            (showTrailingBorder
              ? 'min-w-0 border-b md:min-w-[10rem] md:border-b-0 md:border-r md:shrink-0'
              : 'min-w-0 border-b md:min-w-[10rem] md:border-b-0 md:border-r-0 md:shrink-0'),
          horizontalOverflowBehavior === 'vertical-then-stack' &&
            horizontalResponsiveMode === 'viewport' &&
            (showTrailingBorder
              ? 'min-w-0 w-full border-b border-r-0 md:grid md:grid-cols-2 md:gap-2 md:px-2 md:py-2 xl:flex xl:min-w-[10rem] xl:w-auto xl:flex-col xl:items-start xl:gap-1 xl:self-stretch xl:border-b-0 xl:border-r xl:px-4 xl:py-2 xl:shrink-0'
              : 'min-w-0 w-full border-b border-r-0 md:grid md:grid-cols-2 md:gap-2 md:px-2 md:py-2 xl:flex xl:min-w-[10rem] xl:w-auto xl:flex-col xl:items-start xl:gap-1 xl:self-stretch xl:border-b-0 xl:border-r-0 xl:px-4 xl:py-2 xl:shrink-0'),
          isSeparated &&
            'ml-2 border-l border-[var(--tokens-base-border)] pl-6',
          className
        )}
        {...props}
      >
        <DefinitionTerm
          className={cn(
            defaultHorizontalVerticalTermTypographyClass,
            horizontalResponsiveMode === 'viewport' &&
              (horizontalOverflowBehavior === 'vertical-then-stack'
                ? 'xl:text-right'
                : 'md:text-right'),
            horizontalResponsiveMode === 'on-overflow' &&
              overflowResponsiveLayout === 'base' &&
              'text-right',
            termClassName
          )}
          variant={termVariant}
          size={resolvedTermSize}
          surface={termSurface}
          testIdKey={testIdKey}
        >
          {term}
        </DefinitionTerm>
        <DefinitionDetails
          className={cn(
            'flex w-full items-center',
            defaultHorizontalVerticalDetailsTypographyClass,
            detailsJustifyClass,
            detailsTextAlignClass,
            detailsClassName
          )}
          variant={detailsVariant}
          size={resolvedDetailsSize}
          surfaceTone={detailsSurfaceTone}
          surfaceToneIntensity={detailsSurfaceToneIntensity}
          testIdKey={testIdKey}
        >
          {details}
        </DefinitionDetails>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      data-testid={DescriptionListSelectors.item.container}
      data-testid-key={testIdKey}
      className={cn(
        'space-y-1',
        isSeparated && 'mt-2 border-t border-[var(--tokens-base-border)] pt-2',
        className
      )}
      {...props}
    >
      <DefinitionTerm
        className={termClassName}
        variant={termVariant}
        size={resolvedTermSize}
        surface={termSurface}
        testIdKey={testIdKey}
      >
        {term}
      </DefinitionTerm>
      <DefinitionDetails
        className={cn(
          'flex w-full items-center',
          detailsJustifyClass,
          detailsTextAlignClass,
          detailsClassName
        )}
        variant={detailsVariant}
        size={resolvedDetailsSize}
        surfaceTone={detailsSurfaceTone}
        surfaceToneIntensity={detailsSurfaceToneIntensity}
        testIdKey={testIdKey}
      >
        {details}
      </DefinitionDetails>
    </div>
  )
}

export { DefinitionItem }
