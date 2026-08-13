import { BasicMenu, MenuItem, TextField } from '@ailevate/design-system'
import { DownloadIcon, LinkIcon } from 'lucide-react'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { Ability, usePermissions } from '@/src/hooks/usePermissions'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { DashboardDateRangePicker } from './DashboardDateRangePicker'

export function DashboardTools({
  className,
  ...props
}: {
  className?: string
  [x: string]: any
}) {
  const exportTypes = [ExportType.PDF]
  const { toast } = useToast()
  const { t, i18nFormatters } = useTypedI18n()
  const { dashboardStore, organizationFilterStore } = useStores()
  const { currentUserCan } = usePermissions()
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
    // copy the URL to the clipboard
    const urlToShare = getDashboardLink()
    navigator.clipboard
      .writeText(urlToShare)
      .then(() => {
        toast({
          title: t('routes.dashboard.tools.shareReport.successToast.title'),
          variant: 'success'
        })
      })
      .catch(err => {
        // show a toast message
        toast({
          title: t('routes.dashboard.tools.shareReport.errorToast.title'),
          description: (
            <>
              <p>
                {t('routes.dashboard.tools.shareReport.errorToast.description')}
              </p>
              <TextField
                onFocus={e => {
                  e.target.select()
                  // Copy the text to the clipboard
                  navigator.clipboard.writeText(urlToShare)
                }}
                value={urlToShare}
                autoFocus
                aria-label={t(
                  'routes.dashboard.tools.shareReport.errorToast.textfield.label'
                )}
              />
            </>
          ),
          variant: 'destructive'
        })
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
    exportTypes.length && currentUserCan(Ability.EXPORT_DASHBOARD_PDF)
      ? exportTypes.map(type => (
          <MenuItem
            key={type}
            onAction={() => handleExport(type)}
            isDisabled={isBusy}
          >
            <DownloadIcon className={iconClassName} />
            {t('routes.dashboard.tools.export.button', { type })}
          </MenuItem>
        ))
      : undefined

  return (
    <div
      data-testid="dashboard-tools"
      className={cn('flex items-center justify-end gap-4 relative', className)}
      {...props}
    >
      <div>
        <DashboardDateRangePicker />
      </div>
      <div>
        <BasicMenu
          data-testid="dashboard-universal-menu"
          variant="ghost"
          size="icon"
        >
          {exportMenu}
          <MenuItem onAction={handleShareReport}>
            <LinkIcon className={iconClassName} />
            {t('routes.dashboard.tools.shareReport.button')}
          </MenuItem>
        </BasicMenu>
      </div>
    </div>
  )
}
