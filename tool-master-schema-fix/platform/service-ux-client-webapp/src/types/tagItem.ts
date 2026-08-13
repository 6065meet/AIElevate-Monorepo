import type { ReactNode } from 'react'
import type {
  BasicTagShape,
  BasicTagSize,
  BasicTagVariant
} from '@/service-design-system'

/**
 * Convenience item shape that lets DataGridMultiTagCell render BasicTags with
 * zero boilerplate. When your items conform to this interface you don't need to
 * supply `renderTag` or `getItemLabel` — the component derives both from the
 * item fields.
 *
 * Any extra fields your item carries are simply ignored by the default renderer.
 */
export interface TagItem {
  /** Displayed as the tag's text content and used as the accessible label. */
  label: string
  variant?: BasicTagVariant
  /** @default 'micro' */
  size?: BasicTagSize
  /** @default 'pill' */
  shape?: BasicTagShape
  isInteractive?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  /**
   * Override `maxWidth` only inside the tooltip. Useful when you want
   * full-width text in the tooltip while keeping the inline tag truncated.
   * Defaults to the BasicTag default (`'20em'`).
   */
  tooltipMaxWidth?: string | number | null
}
