import { composeRenderProps } from 'react-aria-components'
import {
  Button,
  type ButtonSubVariantType,
  type ButtonVariant,
  type ButtonProps as CurrentButtonProps
} from '@/service-design-system/components/current/buttons/Button/Button'
import {
  Link as JollyLink,
  type LinkProps as JollyLinkProps
} from '@/service-design-system/components/ui/link'
import { getVariantStyles } from '@/service-design-system/lib/componentVariants'
import { getComponentClassName } from '@/service-design-system/lib/namespacing'
import { cn } from '@/service-design-system/lib/utils'
import { LinkSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export const LINK_COMPONENT_DEFAULTS = {
  variant: 'link' as ButtonVariant,
  className: `${getComponentClassName('Link')} font-bold gap-2`,
  iconBefore: undefined,
  iconAfter: undefined,
  useHrefAsLabelIfNotSupplied: false
}

const ANCHOR_ONLY_BUTTON_PROP_KEYS = [
  'download',
  'ping',
  'referrerPolicy',
  'hrefLang',
  'media',
  'type'
] as const

export interface LinkProps
  extends Omit<JollyLinkProps, 'rel' | 'target' | 'href'> {
  href?: string
  label?: string
  children?: React.ReactNode
  iconBefore?: string | React.ReactNode
  iconAfter?: string | React.ReactNode
  useHrefAsLabelIfNotSupplied?: boolean
  subVariant?: ButtonSubVariantType
  isDisabled?: boolean
  testId?: string
  testIdKey?: string
}

export const Link = ({
  href,
  variant = LINK_COMPONENT_DEFAULTS.variant,
  iconBefore = LINK_COMPONENT_DEFAULTS.iconBefore,
  iconAfter = LINK_COMPONENT_DEFAULTS.iconAfter,
  label,
  children,
  className,
  useHrefAsLabelIfNotSupplied = LINK_COMPONENT_DEFAULTS.useHrefAsLabelIfNotSupplied,
  subVariant,
  isDisabled = false,
  testId,
  testIdKey,
  ...props
}: LinkProps) => {
  const shouldWrapInlineLinkLabel =
    variant === 'inline-link' &&
    !iconBefore &&
    !iconAfter &&
    props.size !== 'icon'

  const disabledClassName: CurrentButtonProps['className'] =
    typeof className === 'function'
      ? renderProps =>
          cn(
            LINK_COMPONENT_DEFAULTS.className,
            className({
              ...renderProps,
              isCurrent: false
            })
          )
      : cn(LINK_COMPONENT_DEFAULTS.className, className)

  let resolvedChildren = children

  if (label) {
    if (children) {
      console.warn(
        'Cannot provide both a label and children to Link. ignoring children in favor of label'
      )
    }
    resolvedChildren = label
  } else resolvedChildren = children

  if (useHrefAsLabelIfNotSupplied && !resolvedChildren) {
    resolvedChildren = href
  }

  if (isDisabled) {
    const buttonProps = {
      ...props
    } as Omit<
      CurrentButtonProps,
      | 'children'
      | 'iconBefore'
      | 'iconAfter'
      | 'subVariant'
      | 'testId'
      | 'testIdKey'
    > &
      Record<string, unknown>

    for (const propKey of ANCHOR_ONLY_BUTTON_PROP_KEYS) {
      delete buttonProps[propKey]
    }

    return (
      <Button
        {...buttonProps}
        testId={testId ?? LinkSelectors.container}
        testIdKey={testIdKey}
        className={disabledClassName}
        variant={variant}
        subVariant={subVariant}
        isDisabled
        iconBefore={
          iconBefore ? (
            <span data-testid={LinkSelectors.icon}>{iconBefore}</span>
          ) : undefined
        }
        iconAfter={
          iconAfter ? (
            <span data-testid={LinkSelectors.icon}>{iconAfter}</span>
          ) : undefined
        }
      >
        {resolvedChildren}
      </Button>
    )
  }

  if (!href?.length) {
    console.warn('Link requires an href')
    return null
  }

  const {
    backgroundColorClass,
    textColorClass,
    borderColorClass,
    outlineRingClass
  } = getVariantStyles(variant, subVariant)

  const labelClassName =
    props.size === 'icon'
      ? 'sr-only'
      : cn(
          'ailevate-button-label',
          shouldWrapInlineLinkLabel && 'inline whitespace-normal'
        )

  const finalChildren = (
    <>
      {iconBefore && <span data-testid={LinkSelectors.icon}>{iconBefore}</span>}
      {resolvedChildren && typeof resolvedChildren !== 'function' && (
        <span data-testid={LinkSelectors.label} className={labelClassName}>
          {resolvedChildren}
        </span>
      )}
      {iconAfter && <span data-testid={LinkSelectors.icon}>{iconAfter}</span>}
    </>
  )
  const resolvedTestIdKey = getTestIdKey(testIdKey, props)

  return (
    <JollyLink
      data-testid={testId ?? LinkSelectors.container}
      data-testid-key={resolvedTestIdKey}
      href={href}
      className={composeRenderProps(className, className =>
        cn(
          variant !== 'unstyled' && LINK_COMPONENT_DEFAULTS.className,
          backgroundColorClass,
          textColorClass,
          borderColorClass,
          outlineRingClass,
          shouldWrapInlineLinkLabel && 'inline whitespace-normal',
          className
        )
      )}
      variant={variant}
      data-variant={variant}
      data-subvariant={subVariant}
      {...props}
    >
      {finalChildren}
    </JollyLink>
  )
}
