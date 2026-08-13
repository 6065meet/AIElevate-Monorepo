import { observer } from 'mobx-react-lite'
import { Eyebrow } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import {
  EMAIL_DIGEST_REPORT_TRANS_BASE,
  EmailDigestReportRouteSelectors
} from './EmailDigestReportRoute.constants'
import { OrgTagList } from './OrgTagList'

/**
 * Organizations summary section for the public report.
 */
export const EmailDigestReportRouteOrganizationsSection = observer(
  function EmailDigestReportRouteOrganizationsSection() {
    const { emailDigestStore, rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    if (emailDigestStore.reportOrganizationNames.length === 0) {
      return null
    }

    return (
      <section
        data-testid={EmailDigestReportRouteSelectors.organizations.container}
        className="bg-white px-8 py-8 print:break-inside-avoid"
      >
        <Eyebrow
          testId={EmailDigestReportRouteSelectors.organizations.titleKey}
          className="mb-8 [font-size:var(--font-size-xs)] font-bold [color:var(--tokens-base-text)]"
        >
          {t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.organizations.title`, {
            count: emailDigestStore.reportOrganizationNames.length
          })}
        </Eyebrow>

        <OrgTagList
          names={emailDigestStore.reportOrganizationNames}
          tagGroupTestIdKey={
            EmailDigestReportRouteSelectors.organizations.orgTags
          }
          ariaLabel={t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.header.orgTagsLabel`)}
          tagClassName="!bg-gray-100 !text-gray-900 !font-normal"
          showTooltip
        />
      </section>
    )
  }
)
