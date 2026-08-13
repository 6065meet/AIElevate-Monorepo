import type { VariantProps } from 'class-variance-authority'
import {
  Link as AriaLink,
  type LinkProps as AriaLinkProps,
  composeRenderProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { LinkSelectors } from '@/service-design-system/selectors/components/Link'
import { buttonVariants } from './button'

interface LinkProps
  extends AriaLinkProps,
    VariantProps<typeof buttonVariants> {}

const Link = ({ className, variant, size, ...props }: LinkProps) => {
  return (
    <AriaLink
      data-testid={LinkSelectors.container}
      className={composeRenderProps(className, className =>
        cn(
          variant &&
            buttonVariants({
              variant,
              size,
              className
            })
        )
      )}
      {...props}
    />
  )
}

export { Link }
export type { LinkProps }
