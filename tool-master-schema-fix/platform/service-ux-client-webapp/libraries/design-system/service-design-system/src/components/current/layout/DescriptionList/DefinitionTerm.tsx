import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { DescriptionListSelectors } from '@/service-design-system/selectors/components/DescriptionList'
import { type TextSemanticVariant, textVariants } from '../../typography/Text'
import {
  DEFINITION_TEXT_SIZE_CLASS,
  type DefinitionTextSize
} from './descriptionListSizing'

export type DefinitionTermSurface = 'muted'

export interface DefinitionTermProps extends React.HTMLAttributes<HTMLElement> {
  /**
   * Optional semantic text variant for the term label.
   */
  variant?: TextSemanticVariant

  /**
   * Overrides the font-size independently of `variant`, so a variant only
   * changes colour/weight. When omitted, the variant (or the `0.75rem` fallback)
   * decides the size.
   */
  size?: DefinitionTextSize

  /**
   * Sets data-testid-key for granular test targeting
   */
  testIdKey?: string
  /**
   * Applies a neutral surface tint to the term cell — e.g. a tinted label
   * column in a vertical, table-style description list. (The semantic-tone
   * surface lives on `DefinitionDetails` as `surfaceTone`.)
   */
  surface?: DefinitionTermSurface
  /**
   * Ref to the dt element
   */
  ref?: React.Ref<HTMLElement>
}

/**
 * A semantic definition term component that renders a `<dt>` element.
 * Used to display the label/term in a description list.
 */
function DefinitionTerm({
  className,
  variant,
  size,
  testIdKey,
  surface,
  ref,
  ...props
}: DefinitionTermProps) {
  return (
    <dt
      ref={ref}
      data-testid={DescriptionListSelectors.item.term}
      data-testid-key={testIdKey}
      className={cn(
        variant
          ? textVariants({ variant })
          : cn(
              'text-[var(--tokens-nav-text-sub)] leading-[150%]',
              // Only emit a fallback font-size when `size` won't provide one;
              // the two use different tailwind-merge groups and would not dedupe.
              !size && 'text-[0.75rem]'
            ),
        // Appended after the variant so it overrides the variant's font-size.
        size && DEFINITION_TEXT_SIZE_CLASS[size],
        className,
        surface === 'muted' && 'bg-muted/50'
      )}
      {...props}
    />
  )
}

export { DefinitionTerm }
