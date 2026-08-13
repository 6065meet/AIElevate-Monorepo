import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize
} from '@ailevate/design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface OnPremTagProps {
  /**
   * Additional CSS classes to apply to the tag group
   */
  className?: string
  /**
   * Size variant for the tag
   * @default "micro"
   */
  size?: BasicTagSize
  /**
   * Whether to show the tag inline or as a block element
   * @default true
   */
  inline?: boolean
}

/**
 * Reusable on-premise tag component that displays the "On Prem" label
 * with consistent styling across the application.
 */
const OnPremTag = ({
  className = 'inline-flex ml-2',
  size = 'micro',
  inline = true
}: OnPremTagProps) => {
  const { t } = useTypedI18n()

  const baseClassName = inline ? 'inline-flex' : 'flex'
  const finalClassName = className
    ? `${baseClassName} ${className}`
    : baseClassName

  return (
    <BasicTagGroup
      className={finalClassName}
      aria-label={t('common.labels.onPrem')}
    >
      <BasicTag variant="active" size={size} shape="tag">
        {t('common.labels.onPrem')}
      </BasicTag>
    </BasicTagGroup>
  )
}

export default OnPremTag
