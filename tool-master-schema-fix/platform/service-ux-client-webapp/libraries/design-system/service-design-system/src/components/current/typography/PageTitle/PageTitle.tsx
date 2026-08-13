import type { VariantProps } from 'class-variance-authority'
import { TypographySelectors } from '@/service-design-system/selectors/components'
import { Heading, type headingVariants } from '../Heading/Heading'

export interface PageTitleProps
  extends React.HTMLAttributes<HTMLHeadingElement>,
    VariantProps<typeof headingVariants> {}

export const PageTitle = (props: PageTitleProps) => {
  return (
    <Heading
      data-testid={TypographySelectors.pageTitle.root}
      level={1}
      variant="h4"
      {...props}
    >
      {props.children}
    </Heading>
  )
}
PageTitle.displayName = 'PageTitle'
