import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { shareLink } from '@/src/utils/shareLink'
import { StandardIcon } from '../../ui/StandardIcon'
import { DashboardDateRangePicker } from './DashboardDateRangePicker'

export function DashboardTools({
  className,
  ...props
}: {
  className?: string
}) {
  const exportTypes = [ExportType.PDF]
  const { toast } = useToast()
  const { t, i18nFormatters } = useTypedI18n()
  const { dashboardStore, organizationFilterStore, rbacStore } = useStores()
  const { exportPage, isExportingType } = usePageExport()

  const getDashboardLink = (print = false) => {
    const currentUrl = window.location.href
    // get the current dashboard filter values
    const href = new URL(currentUrl)
    const params = new URLSearchParams(href.search)
    dashboardStore.saveStateAsURLParam(params)
    organizationFilterStore.saveStateAsURLParam(params)
    if (print) {
      params.set('print', 'true') // Add a parameter to indicate this is a print/export request
    }
    return `${href.origin + href.pathname}?${params.toString()}`
  }

  const handleShareReport = () => {
    const urlToShare = getDashboardLink()
    shareLink({
      url: urlToShare,
      toast,
      successTitle: t('routes.dashboard.tools.shareReport.successToast.title'),
      errorTitle: t('routes.dashboard.tools.shareReport.errorToast.title'),
      errorDescription: t(
        'routes.dashboard.tools.shareReport.errorToast.description'
      ),
      errorTextFieldLabel: t(
        'routes.dashboard.tools.shareReport.errorToast.textfield.label'
      )
    })
  }
  const getFileExtension = (type: ExportType) => {
    return `${type.toLowerCase()}`
  }
  const handleExport = async (type: ExportType) => {
    const ext = getFileExtension(type)
    const urlToExport = getDashboardLink(true)
    const range = dashboardStore.nativeDateRange
    const fileName = t('routes.dashboard.tools.export.filename', {
      ext: ext,
      start: i18nFormatters.DATE_SHORT(range.start),
      end: i18nFormatters.DATE_SHORT(range.end)
    })

    await exportPage({
      url: urlToExport,
      type: type,
      fileName: fileName.replace(`.${ext}`, '') // Remove extension since hook adds it
    })
  }
  const iconClassName = 'w-[1.25rem] h-[1.25rem]'
  const isBusy = isExportingType(ExportType.PDF) // add more conditions if needed

  const exportMenu =
    exportTypes.length && rbacStore.userCan('EXPORT_DASHBOARD_PDF')
      ? exportTypes.map(type => (
          <MenuItem
            key={type}
            onAction={() => handleExport(type)}
            isDisabled={isBusy}
            id={TestSelectors.webapp.DashboardToolsSelectors.menu.export.pdf}
          >
            <StandardIcon
              type="download"
              className={iconClassName}
              testId={
                TestSelectors.webapp.DashboardToolsSelectors.menu.export.pdfIcon
              }
            />
            <span
              data-testid={
                TestSelectors.webapp.DashboardToolsSelectors.menu.export
                  .pdfLabel
              }
            >
              {t('routes.dashboard.tools.export.button', { type })}
            </span>
          </MenuItem>
        ))
      : undefined

  return (
    <div
      data-testid={TestSelectors.webapp.DashboardToolsSelectors.container}
      className={cn('flex items-center justify-end gap-4 relative', className)}
      {...props}
    >
      <div
        data-testid={
          TestSelectors.webapp.DashboardToolsSelectors.dateRangePicker
        }
      >
        <DashboardDateRangePicker />
      </div>
      <div
        data-testid={
          TestSelectors.webapp.DashboardToolsSelectors.menu.container
        }
      >
        <BasicMenu variant="ghost" size="icon">
          {exportMenu}
          <MenuItem
            onAction={handleShareReport}
            id={
              TestSelectors.webapp.DashboardToolsSelectors.menu.shareReport.item
            }
          >
            <StandardIcon
              type="link"
              className={iconClassName}
              testId={
                TestSelectors.webapp.DashboardToolsSelectors.menu.shareReport
                  .icon
              }
            />
            <span
              data-testid={
                TestSelectors.webapp.DashboardToolsSelectors.menu.shareReport
                  .label
              }
            >
              {t('routes.dashboard.tools.shareReport.button')}
            </span>
          </MenuItem>
        </BasicMenu>
      </div>
    </div>
  )
}
