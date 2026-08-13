import { BasicMenu, MenuItem, PageTitle } from '@ailevate/design-system'
import { DownloadIcon } from 'lucide-react'
import PageInstructions from '@/src/components/ui/PageInstructions'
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
    <div className="flex justify-between">
      {/* Header */}
      <div>
        <PageTitle className="mb-2">{t('routes.claimFlow.title')}</PageTitle>
        <PageInstructions>{t('routes.claimFlow.description')}</PageInstructions>
      </div>
      <div className="flex gap-2 print:hidden">
        <BasicMenu data-testid="claimflow-universal-menu" variant="ghost">
          <MenuItem onAction={() => onExport('CSV')}>
            <DownloadIcon className={iconClassName} />
            {t('common.labels.exportCsv')}
          </MenuItem>
        </BasicMenu>
      </div>
    </div>
  )
}
