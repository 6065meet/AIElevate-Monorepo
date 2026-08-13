import { Heading, type HeadingProps } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'

interface PageContentRowTitleProps extends HeadingProps {
  children: React.ReactNode
}
export default observer(
  ({
    children,
    level = 3,
    variant = 'h6',
    ...props
  }: PageContentRowTitleProps) => {
    return (
      <Heading level={level} variant={variant} {...props}>
        {children}
      </Heading>
    )
  }
)
