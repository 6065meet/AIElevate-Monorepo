import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Status } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default observer(
  ({
    isEnabled = false,
    protocol,
    showStatus = true,
    testId,
    testIdKey
  }: {
    isEnabled: boolean
    protocol?: ReactNode
    showStatus?: boolean
    testId?: string
    testIdKey?: string
  }) => {
    const { t } = useTypedI18n()
    if (!showStatus && !protocol) {
      return null
    }
    return (
      <div
        className="flex gap-8"
        data-testid={
          testId ?? TestSelectors.webapp.StatusAndProtocolSelectors.container
        }
        data-testid-key={testIdKey}
      >
        {showStatus && (
          <div
            className="flex flex-col gap-1"
            data-testid={
              TestSelectors.webapp.StatusAndProtocolSelectors.status.section
            }
            data-testid-key={testIdKey}
          >
            <strong
              className="font-semibold leading-[130%]"
              data-testid={
                TestSelectors.webapp.StatusAndProtocolSelectors.status.label
              }
              data-testid-key={testIdKey}
            >
              {t('common.status.title')}
            </strong>
            <div
              className="flex items-center gap-2"
              data-testid={
                TestSelectors.webapp.StatusAndProtocolSelectors.status.value
              }
              data-testid-key={testIdKey}
            >
              <Status
                isEnabled={isEnabled}
                rightLabel={
                  isEnabled
                    ? t('common.status.enabled')
                    : t('common.status.disabled')
                }
                testIdKey={testIdKey}
              />
            </div>
          </div>
        )}
        {protocol && (
          <div
            className="flex flex-col gap-1"
            data-testid={
              TestSelectors.webapp.StatusAndProtocolSelectors.protocol.section
            }
            data-testid-key={testIdKey}
          >
            <strong
              className="font-semibold leading-[130%]"
              data-testid={
                TestSelectors.webapp.StatusAndProtocolSelectors.protocol.label
              }
              data-testid-key={testIdKey}
            >
              {t('common.labels.protocol')}
            </strong>
            <span
              className="text-[#7e7e7e] dark:text-[#7e7e7e] text-sm font-medium leading-[150%]"
              data-testid={
                TestSelectors.webapp.StatusAndProtocolSelectors.protocol.value
              }
              data-testid-key={testIdKey}
            >
              {protocol}
            </span>
          </div>
        )}
      </div>
    )
  }
)
