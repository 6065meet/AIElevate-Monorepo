import type React from 'react'
import { composeRenderProps } from 'react-aria-components'
import {
  Button as JollyButton,
  type ButtonProps as JollyButtonProps
} from '@/service-design-system/components/ui/button'
import {
  type ComponentSize,
  LEGACY_BUTTON_SIZES,
  normalizeSize,
  toButtonSize
} from '@/service-design-system/lib/componentSizes'
import { getVariantStyles } from '@/service-design-system/lib/componentVariants'
import { cn } from '@/service-design-system/lib/utils'
import { ButtonSelectors } from '@/service-design-system/selectors/components'

export const BUTTON_VARIANTS = [
  undefined,
  'default',
  'secondary',
  'outline',
  'link',
  'destructive',
  'ghost',
  'inline-link',
  'unstyled',
  'control'
] as const

export const BUTTON_SUBVARIANTS = [
  undefined,
  'primary',
  'secondary',
  'destructive',
  'text',
  'normal'
] as const

// Maintain backwards compatibility with legacy button sizes
export const BUTTON_SIZES = LEGACY_BUTTON_SIZES

export enum ButtonVariant {
  DEFAULT = 'default',
  SECONDARY = 'secondary',
  OUTLINE = 'outline',
  LINK = 'link',
  DESTRUCTIVE = 'destructive',
  GHOST = 'ghost',
  INLINE_LINK = 'inline-link',
  UNSTYLED = 'unstyled',
  CONTROL = 'control'
}
// subvariant can be used to define some additional styles for the button
// for example, an outline button can have a primary, secondary, or destructive subvariant which determines the color of the text and border
export enum ButtonSubVariant {
  PRIMARY = 'primary',
  SECONDARY = 'secondary',
  DESTRUCTIVE = 'destructive',
  TEXT = 'text',
  /** Uses base text color and normal font weight; intended for inline-link that should not draw attention as a navigation element */
  NORMAL = 'normal'
}

export type ButtonSubVariantType = `${ButtonSubVariant}`

// Modern size type for new implementations
export type ButtonSize = ComponentSize | 'default' | undefined

export interface ButtonProps extends JollyButtonProps {
  iconBefore?: React.ReactNode
  iconAfter?: React.ReactNode
  ref?: React.Ref<HTMLButtonElement>
  subVariant?: ButtonSubVariantType
}

const buttonClass = 'ailevate-button font-bold gap-2'

export const Button = ({
  iconBefore,
  iconAfter,
  children,
  onClick,
  onPress,
  className,
  ref,
  subVariant,
  testId,
  testIdKey,
  ...props
}: ButtonProps) => {
  const {
    backgroundColorClass,
    textColorClass,
    borderColorClass,
    outlineRingClass
  } = getVariantStyles(props.variant, subVariant)

  // Normalize size to standardized system while maintaining backwards compatibility
  const normalizedSize = normalizeSize(props.size)
  const buttonSize = toButtonSize(normalizedSize)
  const shouldWrapInlineLinkLabel =
    props.variant === 'inline-link' &&
    !iconBefore &&
    !iconAfter &&
    props.size !== 'icon'
  const labelClassName = cn(
    props.size === 'icon' ? 'sr-only' : 'ailevate-button-label',
    props.size === 'icon'
      ? undefined
      : shouldWrapInlineLinkLabel
        ? `inline whitespace-normal ${textColorClass}`
        : `overflow-hidden text-ellipsis ${textColorClass}`
  )

  return (
    <JollyButton
      {...props}
      testId={testId}
      testIdKey={testIdKey}
      size={buttonSize}
      data-size={props.size}
      data-variant={props.variant}
      data-subvariant={subVariant}
      className={composeRenderProps(className, (className, renderProps) =>
        cn(
          props.variant !== 'unstyled' && buttonClass,
          backgroundColorClass,
          textColorClass,
          borderColorClass,
          outlineRingClass,
          shouldWrapInlineLinkLabel && 'inline whitespace-normal',
          className
        )
      )}
      onClick={onClick}
      onPress={onPress}
    >
      {composeRenderProps(children, (children, renderProps) => (
        <>
          {iconBefore && (
            <span data-testid={ButtonSelectors.iconBefore}>{iconBefore}</span>
          )}
          {children && typeof children !== 'function' && (
            <span
              data-disabled={props.isDisabled ? true : undefined}
              data-hovered={renderProps.isHovered ? true : undefined}
              data-testid={ButtonSelectors.label}
              className={labelClassName}
            >
              {children}
            </span>
          )}
          {iconAfter && (
            <span data-testid={ButtonSelectors.iconAfter}>{iconAfter}</span>
          )}
        </>
      ))}
    </JollyButton>
  )
}
