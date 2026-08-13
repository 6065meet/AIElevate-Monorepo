import { observer } from 'mobx-react-lite'
import { Heading, type HeadingProps } from '@/service-design-system'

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
