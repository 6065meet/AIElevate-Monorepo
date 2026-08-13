import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DashboardRouteConfigStore } from '@/src/stores/DashboardStore/DashboardRouteConfigStore.ts'
import PrintPageLogger from '../../common/PrintPageLogger/index.tsx'
import { DashboardWidget } from '../../ui/Dashboard/DashboardWidget.tsx'
import { CoverPage } from './CoverPage.tsx'
import { DashboardPrintLayout } from './DashboardPrintLayout.tsx'
import { PrintPage } from './PrintPage.tsx'
import { TocPage } from './TocPage.tsx'

/**
 * Type guard to check if a widget has a getPrintTitle method
 */
function hasPrintTitle(
  widget: unknown
): widget is { getPrintTitle: () => string } {
  return (
    typeof widget === 'object' &&
    widget !== null &&
    'getPrintTitle' in widget &&
    typeof widget.getPrintTitle === 'function'
  )
}

/**
 * Interface defining the configuration for each page in the dashboard print
 */
interface PageConfig {
  id: string
  /** Title of the page, used for TOC */
  title: string
  /** The content of the page */
  content: ReactNode
  /** Whether to suppress page numbers in footer. By default if pageNumber and totalPages are supplied, page numbers will show */
  suppressPageNumbers?: boolean
  /** Whether to suppress the default header */
  suppressHeader?: boolean
  /** Whether to suppress the default footer */
  suppressFooter?: boolean
  /** Custom header to use instead of the default */
  header?: ReactNode
  /** Custom footer to use instead of the default */
  footer?: ReactNode
  /** Whether to remove default padding from content area, allowing the page to control its own padding */
  fullBleedContent?: boolean
  /** If true, this page will not be included in the Table of Contents */
  suppressTOC?: boolean
  /** Optional page number for this page, used for pagination */
  pageNumber?: number
  /** Optional total pages for this page, used for pagination */
  totalPages?: number
}

export default observer(function DashboardPrintRoute({
  route: dashboardRouteConfigStore
}: {
  route?: DashboardRouteConfigStore
}) {
  const stores = useStores()
  const { t, i18nFormatters } = useTypedI18n()

  if (!dashboardRouteConfigStore) {
    dashboardRouteConfigStore = stores.dashboardStore.getRouteConfig()
  }

  /**
   * Get print areas and widgets directly from the store.
   * Note: We intentionally don't use useMemo here because this is a MobX observer component.
   * Memoizing MobX observables breaks reactivity, preventing the component from re-rendering
   * when the underlying observable values change.
   */
  const printAreas = dashboardRouteConfigStore.getAreasForPrint()
  const widgets = printAreas.flatMap(area => area.widgets)

  // Set the page title for the dashboard print
  const reportRange = stores.dashboardStore.nativeDateRange
  const reportTitle = t('routes.dashboard.tools.export.title', {
    start: i18nFormatters.DATE_SHORT(reportRange.start),
    end: i18nFormatters.DATE_SHORT(reportRange.end)
  })

  const linkRef = new URL('./PrintPageWysiwyg.css', import.meta.url).href
  const dateRange = stores.dashboardStore.getDateRangeForDisplay(true)
  const generatedBy = t('routes.dashboardPrint.generatedByValue', {
    name: stores.userStore.userEmail
  })
  const createdDate = t('routes.dashboardPrint.createdDateValue', {
    date: i18nFormatters.DATE_MEDIUM(new Date())
  })

  // Get organization names for display on cover page
  const organizationIds = stores.organizationsStore.ids || undefined

  const organizationNames = stores.organizationsStore.allOrganizations
    ?.filter(
      org => !organizationIds?.length || organizationIds.includes(org.id)
    )
    .map(org => org.name)

  // Typed as PageConfig so `content` (filled in after the TOC entries are
  // collected below) accepts a ReactNode without an assertion.
  const tocDef: PageConfig = {
    id: 'toc',
    title: t('common.toc.title'),
    content: null,
    suppressHeader: true,
    suppressTOC: true,
    fullBleedContent: true
  }

  // Define pages with their configurations
  const pages: PageConfig[] = [
    {
      id: 'cover',
      title: t('routes.dashboardPrint.cover.title'),
      content: (
        <CoverPage
          title={t('routes.dashboardPrint.cover.title')}
          websiteUrl={t('routes.dashboardPrint.cover.websiteUrl')}
          createdDate={createdDate}
          dateRange={dateRange}
          generatedBy={generatedBy}
          organizationNames={organizationNames}
          isLoadingOrganizationNames={stores.organizationsStore.isLoading}
          organizationNamesError={
            stores.organizationsStore.organizationsDataError
          }
        />
      ),
      suppressHeader: true,
      suppressFooter: true,
      fullBleedContent: true,
      suppressTOC: true
    },
    tocDef
  ]

  /**
   * Add widget pages to the document.
   * Note: We intentionally include all widgets, even those with errors or no data.
   * The DashboardWidget component handles these states by displaying appropriate error/no-data cards.
   * This ensures the PDF export shows all configured widgets with their current state, rather than
   * silently omitting widgets that failed to load or have no data.
   */
  pages.push(
    ...widgets.map(widget => ({
      id: widget.id,
      title: hasPrintTitle(widget) ? widget.getPrintTitle() : widget.getTitle(),
      content: (
        <DashboardWidget
          key={widget.id}
          widgetStore={widget}
          isPrinting={true}
        />
      )
    }))
  )

  // Add page numbers to all pages
  pages.forEach((page, index) => {
    page.pageNumber = index + 1
    page.totalPages = pages.length
  })

  const toc = pages.filter(page => !page.suppressTOC)

  // Populate TOC content now that we have page numbers
  tocDef.content = (
    <TocPage
      pages={toc.map(page => ({
        id: page.id,
        pageNumber: page.pageNumber || 0,
        title: page.title
      }))}
    />
  )

  return (
    <PrintPageLogger>
      <title>{reportTitle}</title>

      <DashboardPrintLayout
        data-testid={TestSelectors.pages.DashboardPrintRouteSelectors.container}
      >
        <link rel="stylesheet" href={linkRef} />
        {pages.map(page => (
          <PrintPage
            key={page.id}
            id={page.id}
            pageNumber={page.pageNumber}
            totalPages={page.totalPages}
            suppressPageNumbers={page.suppressPageNumbers}
            suppressHeader={page.suppressHeader}
            suppressFooter={page.suppressFooter}
            header={page.header}
            footer={page.footer}
            fullBleedContent={page.fullBleedContent}
            dateRange={dateRange}
            generatedBy={generatedBy}
            createdDate={createdDate}
          >
            {page.content}
          </PrintPage>
        ))}
      </DashboardPrintLayout>
    </PrintPageLogger>
  )
})
