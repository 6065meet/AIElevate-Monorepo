import { getComponentClassName } from '@/service-design-system/lib/namespacing'
import { cn } from '@/service-design-system/lib/utils'
import { LayoutSelectors } from '@/service-design-system/selectors/components'

const COMPONENT_NAME = 'BasicHeader'
const CLASS_NAME = getComponentClassName(COMPONENT_NAME)
const DEFAULT_CLASSES = `${CLASS_NAME} py-4 px-6 border-b border-basic-header-border text-basic-header-foreground font-medium font-sans text-md`
const DEFAULT_CONTENT_WRAPPER_CLASSES = 'flex justify-between gap-4'
// min-w-0: without it each slot is a flex item floored at its content's
// min-content width, so slot content that doesn't fit widens the whole
// header past the viewport (body horizontal scrollbar) instead of being
// constrained — which also breaks any width-aware content inside (e.g.
// CollapsibleBreadcrumbs or a consumer's fit detection) that relies on
// actually receiving the squeeze.
const DEFAULT_CONTENT_CLASSES = 'flex flex-wrap gap-6 content-center min-w-0'

export interface BasicHeaderProps {
  left?: React.ReactNode | string
  center?: React.ReactNode | string
  right?: React.ReactNode | string
  isBackgroundTransparent?: boolean
  grow?: 'left' | 'center' | 'right'
  wrap?: boolean
  [key: string]: any
}

export const BasicHeader = ({
  left,
  right,
  center,
  grow = 'left',
  wrap = false,
  isBackgroundTransparent = false,
  ...props
}: BasicHeaderProps) => {
  if (!left && !right && !center) return null

  //combine default classes with any additional classes passed in
  if (!props) props = {}

  let defaultClasses = `${DEFAULT_CLASSES}`

  if (!isBackgroundTransparent) defaultClasses += ' bg-basic-header'

  props.className = props.className
    ? `${defaultClasses} ${props.className}`
    : defaultClasses

  // Empty slots are omitted so they don't contribute phantom flex gaps
  // (e.g. left-only content used to sit 32px short of the right padding).
  // When `center` is used, all three slots render so justify-between keeps
  // it centered.
  const showEmptySlots = Boolean(center)

  return (
    <header data-testid={LayoutSelectors.header.container} {...props}>
      <div
        className={cn(DEFAULT_CONTENT_WRAPPER_CLASSES, wrap ? 'flex-wrap' : '')}
        data-testid={LayoutSelectors.header.contentWrapper}
      >
        {(left || showEmptySlots) && (
          <div
            className={cn(
              DEFAULT_CONTENT_CLASSES,
              grow === 'left' ? 'flex-grow' : ''
            )}
            data-testid={LayoutSelectors.header.leftContent}
          >
            {left}
          </div>
        )}
        {(center || showEmptySlots) && (
          <div
            className={cn(
              DEFAULT_CONTENT_CLASSES,
              grow === 'center' ? 'flex-grow' : ''
            )}
            data-testid={LayoutSelectors.header.centerContent}
          >
            {center}
          </div>
        )}
        {(right || showEmptySlots) && (
          <div
            className={cn(
              DEFAULT_CONTENT_CLASSES,
              grow === 'right' ? 'flex-grow' : ''
            )}
            data-testid={LayoutSelectors.header.rightContent}
          >
            {right}
          </div>
        )}
      </div>
    </header>
  )
}
