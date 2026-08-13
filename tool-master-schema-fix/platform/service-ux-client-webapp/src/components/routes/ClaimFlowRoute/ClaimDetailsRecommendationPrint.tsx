import { useNavigate } from '@tanstack/react-router'
import { ArrowLeftIcon, PrinterIcon } from 'lucide-react'
import { Button, Divider } from '@/service-design-system'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { urlWithAllOrganizations } from '@/src/utils/organizationIdsSearchParam'
import PrintPageLogger from '../../common/PrintPageLogger'
import PageContent from '../../ui/PageContent'
import { ModalHeader } from './ClaimDetailsModal'
import { ServiceRecommendationList } from './ClaimDetailsRecommendation'
import styles from './ClaimDetailsRecommendationPrint.module.css'

const TRANS_BASE = 'routes.claimFlow.1.claim.recommendation' as const

export enum PrintTabEnum {
  RECOMMENDATION = 'recommendation'
}

export default function ClaimDetailsRecommendationPrint({
  claimEntity,
  printTab
}: {
  claimEntity: ClaimEntity
  printTab: PrintTabEnum
}) {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { exportPage } = usePageExport()

  const exportPdf = async () => {
    await exportPage({
      // A single claim is addressed by id — request all organizations so the headless
      // renderer never filters this claim out via an inherited/preference org scope.
      url: urlWithAllOrganizations(window.location.href),
      type: ExportType.PDF,
      fileName: t(`${TRANS_BASE}.downloadFilename`, {
        id: claimEntity.id
      })
    })
  }

  return (
    <PrintPageLogger>
      <title>
        {t(`${TRANS_BASE}.downloadFilename`, {
          id: claimEntity.id
        })}
      </title>

      <PageContent className="gap-4" fullHeight>
        {/* Main report to export/print */}
        <div className="overflow-x-hidden">
          <ModalHeader
            selectedTab="none"
            claimEntity={claimEntity}
            printTab={printTab}
          />

          <Divider />

          <div
            className="prose max-w-none list-decimal list-inside space-y-6 pt-4 mx-4"
            style={{ fontSize: '13px' }}
          >
            <ServiceRecommendationList
              services={claimEntity.services}
              claimEntity={claimEntity}
            />
          </div>
        </div>

        {/* Print-only header/footer example usage */}
        <div
          className={styles['ClaimDetailsRecommendationPrint__print-header']}
        >
          {/* Print header content here if needed */}
        </div>
        <div
          className={styles['ClaimDetailsRecommendationPrint__print-footer']}
        >
          {/* Print footer content here if needed */}
        </div>

        {/* Add print button in screen view */}
        <div className="fixed flex gap-4 bottom-4 right-4 print:hidden z-10">
          <Button
            variant="default"
            onClick={() => {
              navigate({
                to: '/claim-flow/1/$id/$tab',
                params: { id: claimEntity.uniqueId, tab: 'recommendation' }
              })
            }}
            iconBefore={<ArrowLeftIcon className="w-4 h-4" />}
            aria-label={t('common.labels.goBack')}
          >
            {t('common.labels.goBack')}
          </Button>
          <Button
            variant="default"
            onClick={exportPdf}
            iconBefore={<PrinterIcon className="w-4 h-4" />}
            aria-label={t('common.labels.print')}
          >
            {t('common.labels.print')}
          </Button>
        </div>
      </PageContent>
    </PrintPageLogger>
  )
}
