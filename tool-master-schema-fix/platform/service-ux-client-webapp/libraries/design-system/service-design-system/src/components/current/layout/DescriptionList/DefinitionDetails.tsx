import type React from 'react'
import {
  getSemanticToneBackgroundClasses,
  type SemanticTone,
  type SemanticToneIntensity
} from '@/service-design-system/lib/themeVariants'
import { cn } from '@/service-design-system/lib/utils'
import { DescriptionListSelectors } from '@/service-design-system/selectors/components/DescriptionList'
import { type TextSemanticVariant, textVariants } from '../../typography/Text'
import {
  DEFINITION_TEXT_SIZE_CLASS,
  type DefinitionTextSize
} from './descriptionListSizing'

export interface DefinitionDetailsProps
  extends React.HTMLAttributes<HTMLElement> {
  /**
   * Optional semantic text variant for the details value.
   */
  variant?: TextSemanticVariant

  /**
   * Overrides the font-size independently of `variant`, so a variant only
   * changes colour/weight. When omitted, the variant (or the `0.875rem`
   * fallback) decides the size.
   */
  size?: DefinitionTextSize

  /**
   * Sets data-testid-key for granular test targeting
   */
  testIdKey?: string
  /**
   * Applies a semantic surface treatment to the details cell.
   */
  surfaceTone?: SemanticTone
  /**
   * Controls the intensity of the semantic surface treatment.
   * @default 'light'
   */
  surfaceToneIntensity?: SemanticToneIntensity
  /**
   * Ref to the dd element
   */
  ref?: React.Ref<HTMLElement>
}

/**
 * A semantic definition details component that renders a `<dd>` element.
 * Used to display the value/details in a description list.
 */
function DefinitionDetails({
  className,
  variant,
  size,
  testIdKey,
  surfaceTone,
  surfaceToneIntensity = 'light',
  ref,
  ...props
}: DefinitionDetailsProps) {
  return (
    <dd
      ref={ref}
      data-testid={DescriptionListSelectors.item.details}
      data-testid-key={testIdKey}
      className={cn(
        variant
          ? textVariants({ variant })
          : cn(
              'text-[var(--tokens-base-text)] font-medium leading-[150%]',
              // Only emit a fallback font-size when `size` won't provide one;
              // the two use different tailwind-merge groups and would not dedupe.
              !size && 'text-[0.875rem]'
            ),
        // Appended after the variant so it overrides the variant's font-size.
        size && DEFINITION_TEXT_SIZE_CLASS[size],
        className,
        surfaceTone &&
          getSemanticToneBackgroundClasses(surfaceTone, surfaceToneIntensity)
      )}
      {...props}
    />
  )
}

export { DefinitionDetails }
