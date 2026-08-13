import { ExternalLinkIcon } from 'lucide-react'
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
import { ExternalLinkSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export enum LinkTarget {
  BLANK = '_blank',
  SELF = '_self',
  PARENT = '_parent',
  TOP = '_top'
}

export const EXTERNAL_LINK_COMPONENT_DEFAULTS = {
  nofollow: true,
  noopener: true,
  noreferrer: true,
  target: '_blank' as LinkTarget,
  variant: 'link' as ButtonVariant,
  className: `${getComponentClassName('ExternalLink')} font-bold gap-2`,
  iconBefore: undefined,
  iconAfter: <ExternalLinkIcon width="1em" />,
  useHrefAsLabelIfNotSupplied: true
}

const ANCHOR_ONLY_BUTTON_PROP_KEYS = [
  'download',
  'ping',
  'referrerPolicy',
  'hrefLang',
  'media',
  'type'
] as const

export interface ExternalLinkProps
  extends Omit<JollyLinkProps, 'rel' | 'target' | 'href'> {
  href?: string
  label?: string
  children?: React.ReactNode
  nofollow?: boolean
  noopener?: boolean
  noreferrer?: boolean
  target?: LinkTarget | string
  iconBefore?: string | React.ReactNode
  iconAfter?: string | React.ReactNode
  useHrefAsLabelIfNotSupplied?: boolean
  subVariant?: ButtonSubVariantType
  isDisabled?: boolean
  testId?: string
  testIdKey?: string
}

export const ExternalLink = ({
  href,
  nofollow = EXTERNAL_LINK_COMPONENT_DEFAULTS.nofollow,
  noopener = EXTERNAL_LINK_COMPONENT_DEFAULTS.noopener,
  noreferrer = EXTERNAL_LINK_COMPONENT_DEFAULTS.noreferrer,
  target = EXTERNAL_LINK_COMPONENT_DEFAULTS.target,
  variant = EXTERNAL_LINK_COMPONENT_DEFAULTS.variant,
  iconBefore = EXTERNAL_LINK_COMPONENT_DEFAULTS.iconBefore,
  iconAfter,
  label,
  children,
  className,
  useHrefAsLabelIfNotSupplied = EXTERNAL_LINK_COMPONENT_DEFAULTS.useHrefAsLabelIfNotSupplied,
  subVariant,
  isDisabled = false,
  testId,
  testIdKey,
  ...props
}: ExternalLinkProps) => {
  // The default trailing external-link icon is a semantic affordance (not link
  // styling), so it applies across variants — including `unstyled`. Consumers
  // that provide their own icon (or none) override `iconAfter` explicitly, e.g.
  // `iconAfter={null}`.
  const resolvedIconAfter = isDisabled
    ? iconAfter
    : iconAfter === undefined
      ? EXTERNAL_LINK_COMPONENT_DEFAULTS.iconAfter
      : iconAfter
  const shouldWrapInlineLinkLabel =
    variant === 'inline-link' &&
    !iconBefore &&
    !resolvedIconAfter &&
    props.size !== 'icon'

  const disabledClassName: CurrentButtonProps['className'] =
    typeof className === 'function'
      ? renderProps =>
          cn(
            EXTERNAL_LINK_COMPONENT_DEFAULTS.className,
            className({
              ...renderProps,
              isCurrent: false
            })
          )
      : cn(EXTERNAL_LINK_COMPONENT_DEFAULTS.className, className)

  const rel = [
    nofollow && 'nofollow',
    noopener && 'noopener',
    noreferrer && 'noreferrer'
  ]
    .filter(Boolean)
    .join(' ')

  let resolvedChildren = children
  if (label) {
    if (children) {
      console.warn(
        'Cannot provide both a label and children to ExternalLink. ignoring children in favor of label'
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
        testId={testId ?? ExternalLinkSelectors.container}
        testIdKey={testIdKey}
        className={disabledClassName}
        variant={variant}
        subVariant={subVariant}
        isDisabled
        iconBefore={
          iconBefore ? (
            <span data-testid={ExternalLinkSelectors.icon}>{iconBefore}</span>
          ) : undefined
        }
        iconAfter={
          resolvedIconAfter ? (
            <span data-testid={ExternalLinkSelectors.icon}>
              {resolvedIconAfter}
            </span>
          ) : undefined
        }
      >
        {resolvedChildren}
      </Button>
    )
  }

  if (!href?.length) {
    console.warn('ExternalLink requires an href')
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
      {iconBefore && (
        <span data-testid={ExternalLinkSelectors.icon}>{iconBefore}</span>
      )}
      {resolvedChildren && typeof resolvedChildren !== 'function' && (
        <span
          data-testid={ExternalLinkSelectors.label}
          className={labelClassName}
        >
          {resolvedChildren}
        </span>
      )}
      {resolvedIconAfter && (
        <span data-testid={ExternalLinkSelectors.icon}>
          {resolvedIconAfter}
        </span>
      )}
    </>
  )
  const resolvedTestIdKey = getTestIdKey(testIdKey, props)

  return (
    <JollyLink
      data-testid={testId ?? ExternalLinkSelectors.container}
      data-testid-key={resolvedTestIdKey}
      href={href}
      rel={rel}
      target={target}
      className={composeRenderProps(className, className =>
        cn(
          variant !== 'unstyled' && EXTERNAL_LINK_COMPONENT_DEFAULTS.className,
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
