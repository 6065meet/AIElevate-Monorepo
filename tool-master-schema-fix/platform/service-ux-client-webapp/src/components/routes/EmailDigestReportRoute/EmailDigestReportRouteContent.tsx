import { observer } from 'mobx-react-lite'
import { Heading } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { ActionItemsWidget } from './ActionItemsWidget'
import { AtAGlanceWidget } from './AtAGlanceWidget'
import { EmailDigestReportRouteSelectors } from './EmailDigestReportRoute.constants'
import { KeyUpdatesWidget } from './KeyUpdatesWidget'
import { UserActivityWidget } from './UserActivityWidget'

/**
 * Main content section for the email digest report widgets.
 */
export const EmailDigestReportRouteContent = observer(
  function EmailDigestReportRouteContent() {
    const { emailDigestStore } = useStores()

    return (
      <div
        data-testid={EmailDigestReportRouteSelectors.content.container}
        className="bg-gray-50 px-8"
      >
        <div className="-mx-8 bg-gray-100 px-8 py-6 print:break-inside-avoid">
          <div data-testid={EmailDigestReportRouteSelectors.greeting.container}>
            <Heading
              level={2}
              variant="h2"
              className="font-bold text-gray-900"
              testIdKey={EmailDigestReportRouteSelectors.greeting.textKey}
            >
              {emailDigestStore.greetingText}
            </Heading>
          </div>
        </div>

        <div className="email-digest-report-widget mt-8">
          <AtAGlanceWidget />
        </div>

        <div className="email-digest-report-widget mt-8">
          <ActionItemsWidget />
        </div>

        <div className="email-digest-report-widget mt-8">
          <UserActivityWidget />
        </div>

        <div className="email-digest-report-widget mt-8">
          <KeyUpdatesWidget />
        </div>
      </div>
    )
  }
)
