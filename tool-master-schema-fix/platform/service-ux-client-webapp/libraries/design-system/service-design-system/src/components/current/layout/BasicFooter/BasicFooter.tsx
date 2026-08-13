import { getComponentClassName } from '@/service-design-system/lib/namespacing'
import { LayoutSelectors } from '@/service-design-system/selectors/components'
import './BasicFooter.css'

const COMPONENT_NAME = 'BasicFooter'
const CLASS_NAME = getComponentClassName(COMPONENT_NAME)
const DEFAULT_CLASSES = `${CLASS_NAME} p-4 border-t border-basic-footer-border text-basic-footer-foreground font-medium font-sans text-md`
const DEFAULT_CONTENT_WRAPPER_CLASSES = 'flex justify-between flex-wrap gap-4'
const DEFAULT_CONTENT_CLASSES = 'flex flex-wrap gap-6 content-center'

export interface BasicFooterProps {
  left?: React.ReactNode | string
  center?: React.ReactNode | string
  right?: React.ReactNode | string
  isBackgroundTransparent?: boolean
  [key: string]: any
}

export const BasicFooter = ({
  left,
  right,
  center,
  isBackgroundTransparent = false,
  ...props
}: BasicFooterProps) => {
  if (!left && !right && !center) return null

  //combine default classes with any additional classes passed in
  if (!props) props = {}

  let defaultClasses = `${DEFAULT_CLASSES}`

  if (!isBackgroundTransparent) defaultClasses += ' bg-basic-footer'

  props.className = props.className
    ? `${defaultClasses} ${props.className}`
    : defaultClasses

  return (
    <footer data-testid={LayoutSelectors.footer.container} {...props}>
      <div
        className={DEFAULT_CONTENT_WRAPPER_CLASSES}
        data-testid={LayoutSelectors.footer.contentWrapper}
      >
        <div
          className={DEFAULT_CONTENT_CLASSES}
          data-testid={LayoutSelectors.footer.leftContent}
        >
          {left}
        </div>
        <div
          className={DEFAULT_CONTENT_CLASSES}
          data-testid={LayoutSelectors.footer.centerContent}
        >
          {center}
        </div>
        <div
          className={DEFAULT_CONTENT_CLASSES}
          data-testid={LayoutSelectors.footer.rightContent}
        >
          {right}
        </div>
      </div>
    </footer>
  )
}
