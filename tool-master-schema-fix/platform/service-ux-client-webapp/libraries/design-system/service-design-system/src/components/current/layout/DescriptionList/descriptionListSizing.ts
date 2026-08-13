/**
 * Font-size scale for description-list term and details text.
 *
 * Decoupled from the semantic `variant` (which owns colour and weight) so that a
 * variant can never change the size — see {@link DefinitionItem}. The classes use
 * the arbitrary font-size property form (see DEFINITION_TEXT_SIZE_CLASS below)
 * deliberately: it shares a `tailwind-merge` group with the font-size emitted by
 * `textVariants`, so appending a size class reliably overrides the variant's size
 * (last wins).
 */
export type DefinitionTextSize = 'xxs' | 'xs' | 'sm'

export const DEFINITION_TEXT_SIZE_CLASS: Record<DefinitionTextSize, string> = {
  xxs: '[font-size:var(--font-size-xxs)]',
  xs: '[font-size:var(--font-size-xs)]',
  sm: '[font-size:var(--font-size-sm)]'
}
