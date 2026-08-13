import { Status } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default observer(
  ({
    isEnabled = false,
    protocol,
    showStatus = true
  }: {
    isEnabled: boolean
    protocol?: ReactNode
    showStatus?: boolean
  }) => {
    const { t } = useTypedI18n()
    if (!showStatus && !protocol) {
      return null
    }
    return (
      <div className="flex gap-8">
        {showStatus && (
          <div className="flex flex-col gap-1">
            <strong className="font-semibold leading-[130%]">
              {t('common.status.title')}
            </strong>
            <div className="flex items-center gap-2">
              <Status
                isEnabled={isEnabled}
                rightLabel={
                  isEnabled
                    ? t('common.status.enabled')
                    : t('common.status.disabled')
                }
              />
            </div>
          </div>
        )}
        {protocol && (
          <div className="flex flex-col gap-1">
            <strong className="font-semibold leading-[130%]">
              {t('common.labels.protocol')}
            </strong>
            <span className="text-[#7e7e7e] dark:text-[#7e7e7e] text-sm font-medium leading-[150%]">
              {protocol}
            </span>
          </div>
        )}
      </div>
    )
  }
)
