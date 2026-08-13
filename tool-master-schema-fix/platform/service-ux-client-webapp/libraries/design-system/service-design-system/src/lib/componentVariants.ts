import type { ButtonSubVariantType } from '@/service-design-system/components/current/buttons/Button/Button'

export interface VariantStyles {
  backgroundColorClass: string
  textColorClass: string
  borderColorClass: string
  outlineRingClass: string
}

/**
 * Marks an element as a *surface* — the element that owns the background
 * color behind its content. Link-styled descendants of a surface take the
 * color it publishes in `--link-on-surface` instead of the global link
 * color, and are underlined so the affordance does not depend on color.
 *
 * Alert and Toast apply this themselves. Reach for it when a consumer paints
 * its own status-family fill and renders links on top: add this class plus a
 * Tailwind arbitrary-property class setting `--link-on-surface` to the
 * family's text token, alongside the fill — see the Alert variants for the
 * exact shape. Write that class as a literal, since Tailwind scans source
 * text and would never generate a computed class name.
 *
 * @see the `.ailevate-tinted-surface` rules in tailwind.css
 */
export const TINTED_SURFACE_CLASS = 'ailevate-tinted-surface'

const DISABLED_TEXT_BUTTON_TEXT_CLASS =
  'data-[disabled]:text-[var(--tokens-button-primary-light-primary-disabled-text)]'

function getTextOnlyVariantTextClass(
  subVariant?: ButtonSubVariantType,
  defaultTextClass = ''
) {
  const baseTextClass = (() => {
    switch (subVariant) {
      case 'text':
        return 'text-button-link'
      case 'primary':
        return 'text-primary'
      case 'secondary':
        return 'text-secondary'
      case 'destructive':
        return 'text-destructive'
      case 'normal':
        return 'text-[var(--tokens-base-text)] font-normal'
      default:
        return defaultTextClass
    }
  })()

  return [baseTextClass, DISABLED_TEXT_BUTTON_TEXT_CLASS]
    .filter(Boolean)
    .join(' ')
}

/**
 * Centralized function to determine styling classes based on variant and subvariant
 * This ensures consistent styling across Button, Link, and ExternalLink components
 */
export function getVariantStyles(
  variant?: string | null,
  subVariant?: ButtonSubVariantType
): VariantStyles {
  let backgroundColorClass = ''
  let textColorClass = ''
  let borderColorClass = ''
  let outlineRingClass = ''

  switch (variant) {
    case 'default':
    case undefined:
      outlineRingClass = 'data-[focus-visible]:ring-2'
      break
    case 'secondary':
      outlineRingClass = 'data-[focus-visible]:ring-2'
      break
    case 'destructive':
      outlineRingClass = 'data-[focus-visible]:ring-2'
      break
    case 'link':
      textColorClass = getTextOnlyVariantTextClass(
        subVariant,
        'text-button-link'
      )
      break
    case 'inline-link':
      textColorClass = getTextOnlyVariantTextClass(subVariant, 'text-primary')
      break
    case 'ghost':
      textColorClass = getTextOnlyVariantTextClass(subVariant)
      break
    case 'unstyled':
      // No styles applied — consumer is fully responsible for visual presentation.
      break
    case 'control':
    case 'outline':
      outlineRingClass = 'data-[focus-visible]:ring-2'
      backgroundColorClass = ''

      textColorClass = ''
      borderColorClass = ''
      switch (subVariant) {
        case 'text':
          textColorClass =
            'text-button-link data-[hovered]:text-button-link data-[disabled]:text-outline-disabled-foreground'
          borderColorClass =
            'border-outline data-[hovered]:border-outline data-[disabled]:border-outline-disabled-foreground'
          backgroundColorClass =
            'bg-transparent data-[hovered]:bg-outline-hover data-[disabled]:bg-transparent'
          break
        case 'primary':
          textColorClass =
            'text-primary data-[hovered]:text-primary-outline-hover-foreground data-[disabled]:text-outline-disabled-foreground'
          borderColorClass = 'border-primary data-[hovered]:border-primary'
          backgroundColorClass =
            'bg-transparent data-[hovered]:bg-primary-outline-hover'
          break
        case 'secondary':
          textColorClass =
            'text-secondary data-[hovered]:text-secondary-outline-hover-foreground data-[disabled]:text-outline-disabled-foreground'
          borderColorClass = 'border-secondary data-[hovered]:border-secondary'
          backgroundColorClass =
            'bg-transparent data-[hovered]:bg-secondary-outline-hover'
          break
        case 'destructive':
          textColorClass =
            'text-destructive data-[hovered]:text-destructive-outline-hover-foreground data-[disabled]:text-outline-disabled-foreground'
          borderColorClass =
            'border-destructive data-[hovered]:border-destructive'
          backgroundColorClass =
            'bg-transparent data-[hovered]:bg-destructive-outline-hover'
          break
        default:
          if (variant === 'control') {
            textColorClass =
              'text-control-text data-[disabled]:text-control-disabled-text data-[hovered]:text-control-button-hover-text'
            borderColorClass =
              'border border-control-border data-[disabled]:border-control-disabled-border data-[readonly]:border-control-read-only-border'
            backgroundColorClass =
              'bg-control-bg data-[disabled]:opacity-100 data-[disabled]:bg-control-disabled-bg data-[readonly]:bg-control-read-only-bg data-[hovered]:bg-control-button-hover-bg'
          } else {
            textColorClass =
              'text-outline-foreground data-[hovered]:text-outline-hover-foreground data-[disabled]:text-outline-disabled-foreground'
            borderColorClass =
              'border-outline data-[hovered]:border-outline data-[disabled]:border-outline-disabled-foreground'
            backgroundColorClass =
              'bg-transparent data-[hovered]:bg-outline-hover data-[disabled]:bg-transparent'
          }
          break
      }
      break
  }

  return {
    backgroundColorClass,
    textColorClass,
    borderColorClass,
    outlineRingClass
  }
}
