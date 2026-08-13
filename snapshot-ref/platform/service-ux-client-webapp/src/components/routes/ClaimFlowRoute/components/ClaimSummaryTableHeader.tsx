import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { BasicMenu, MenuItem } from '@/service-design-system'
import PageHeader from '@/src/components/ui/PageHeader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { FileItemType } from '@/src/entities/types'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimSummaryTableHeaderProps {
  onExport: (type: FileItemType) => void
}

export const ClaimSummaryTableHeader = ({
  onExport
}: ClaimSummaryTableHeaderProps) => {
  const { t } = useTypedI18n()
  const iconClassName = 'w-[1.25rem] h-[1.25rem]'

  return (
    <div
      className="flex justify-between"
      data-testid={ClaimFlowRouteSelectors.header}
      data-testid-key="main"
    >
      {/* Header */}
      <PageHeader
        title={t('routes.claimFlow.title')}
        instructions={t('routes.claimFlow.description')}
      />
      <div className="flex gap-2 print:hidden">
        <BasicMenu
          data-testid={ClaimFlowRouteSelectors.universalMenu}
          data-testid-key="export"
          variant="ghost"
        >
          <MenuItem
            onAction={() => onExport('CSV')}
            data-testid={ClaimFlowRouteSelectors.menuItem}
            data-testid-key="export-csv"
          >
            <StandardIcon type="download" className={iconClassName} />
            {t('common.labels.exportCsv')}
          </MenuItem>
        </BasicMenu>
      </div>
    </div>
  )
}
