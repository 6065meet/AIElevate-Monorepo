import type React from 'react'
import type { ReactNode } from 'react'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export interface CarcCodeTagProps {
  /** The CARC code value to display */
  value: string | number | undefined
  /** Additional CSS classes */
  className?: string
  /**
   *
   */
  unknownTagDisplay?: ReactNode
}

/**
 * CarcCodeTag - Displays a CARC code in a red tag similar to MetricTag negative variant
 * Specifically designed for CARC codes in dashboard breakdowns
 */
const CarcCodeTag: React.FC<CarcCodeTagProps> = ({
  value,
  className,
  unknownTagDisplay,
  ...props
}) => {
  const { t } = useTypedI18n()
  if (!unknownTagDisplay) {
    unknownTagDisplay = t('common.labels.unknown')
  }
  return (
    <BasicTagGroup items={[{ id: value }]} className="inline-block">
      {item => (
        <BasicTag
          size="tiny"
          variant="error"
          shape="tag"
          key={item.id}
          textValue={isDefined(value) ? value.toString() : ''}
        >
          {value ? value.toString() : unknownTagDisplay}
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}

export default CarcCodeTag
