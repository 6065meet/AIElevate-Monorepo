import type { FC, ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { PlatformLogo } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

export interface PrintHeaderProps {
  dateRange: string
}

export interface PrintFooterProps {
  createdDate: string
  generatedBy: string
  pageNumber?: number
  totalPages?: number
  suppressPageNumbers?: boolean
}

export interface PrintTitleProps {
  title: string
  className?: string
}
export const PrintTitle: FC<PrintTitleProps> = ({ title, className = '' }) => (
  <h2 className={`text-2xl font-bold mb-4 ${className}`}>{title}</h2>
)

export interface PrintDescriptionProps {
  description: string
  className?: string
}
export const PrintDescription: FC<PrintDescriptionProps> = ({
  description,
  className = ''
}) => (
  <div className="mb-4">
    <p className={`text-sm ${className}`}>{description}</p>
  </div>
)

/**
 * Standard header component for printed pages
 */
export const PrintHeader: FC<PrintHeaderProps> = ({ dateRange }) => {
  return (
    <div
      className="flex justify-between items-center px-[4rem] py-[1rem]"
      data-testid={
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.header
          .container
      }
    >
      <div className="flex items-center min-h-[5rem]">
        <PlatformLogo
          dark={false}
          width="12.0625rem"
          data-testid={
            TestSelectors.pages.DashboardPrintRouteSelectors.printPage.header
              .logo
          }
        />
      </div>
      <div
        className="text-[1rem] text-[#7E7E7E] font-bold"
        data-testid={
          TestSelectors.pages.DashboardPrintRouteSelectors.printPage.header
            .dateRange
        }
      >
        {dateRange}
      </div>
    </div>
  )
}

/**
 * Standard footer component for printed pages
 */
export const PrintFooter: FC<PrintFooterProps> = ({
  generatedBy,
  createdDate,
  pageNumber,
  totalPages,
  suppressPageNumbers
}) => {
  const { t } = useTypedI18n()
  return (
    <div
      className="flex justify-between items-center text-[#FFFFFF] text-[1rem] font-bold px-[2.5rem] bg-[#312e5e] h-[5rem]"
      data-testid={
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.footer
          .container
      }
      style={{
        backgroundImage: 'url(/print-footer-bg.png)',
        backgroundPosition: 'bottom right',
        backgroundRepeat: 'no-repeat',
        backgroundSize: 'cover'
      }}
    >
      <span
        data-testid={
          TestSelectors.pages.DashboardPrintRouteSelectors.printPage.footer.info
        }
      >
        {t('routes.dashboardPrint.footer.info', { generatedBy, createdDate })}
      </span>
      {!suppressPageNumbers &&
        pageNumber !== undefined &&
        totalPages !== undefined &&
        totalPages > 0 &&
        pageNumber > 0 && (
          <span
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.printPage.footer
                .pageNumber
            }
          >
            {t('routes.dashboardPrint.footer.pager', {
              pageNumber,
              totalPages
            })}
          </span>
        )}
    </div>
  )
}

export interface PrintPageProps {
  id?: string
  /**
   * Custom header content (overrides the default header)
   */
  header?: ReactNode
  /**
   * Custom footer content (overrides the default footer)
   */
  footer?: ReactNode
  /**
   * Main content that will be printed (flows across pages as needed)
   */
  children: ReactNode
  /**
   * Optional additional class names for the print container
   */
  className?: string
  /**
   * Current page number for page numbering
   */
  pageNumber?: number
  /**
   * Total number of pages for page numbering
   */
  totalPages?: number
  /**
   * Whether to suppress page numbers in footer. By default if pageNumber and totalPages are supplied and greater than 0, page numbers will show
   */
  suppressPageNumbers?: boolean
  /**
   * Whether to suppress the header completely
   */
  suppressHeader?: boolean
  /**
   * Whether to suppress the footer completely
   */
  suppressFooter?: boolean
  /**
   * Whether to remove default padding from content area, allowing the page to control its own padding
   */
  fullBleedContent?: boolean
  dateRange: string
  generatedBy: string
  createdDate: string
}

/**
 * PrintPage component with internalized header and footer
 * Uses PrintContext for dateRange and generatedBy values
 */
export const PrintPage: FC<PrintPageProps> = ({
  id,
  header,
  footer,
  children,
  className = '',
  pageNumber,
  totalPages,
  suppressPageNumbers,
  suppressHeader,
  suppressFooter,
  fullBleedContent,
  dateRange,
  generatedBy,
  createdDate
}) => {
  // Generate default header and footer
  const defaultHeader = <PrintHeader dateRange={dateRange} />
  const defaultFooter = (
    <PrintFooter
      createdDate={createdDate}
      generatedBy={generatedBy}
      pageNumber={pageNumber}
      totalPages={totalPages}
      suppressPageNumbers={suppressPageNumbers}
    />
  )

  // Determine what to render for header and footer based on suppress flags
  const headerContent = suppressHeader ? null : header || defaultHeader
  const footerContent = suppressFooter ? null : footer || defaultFooter
  /*

  .print-container {
    margin: 0 auto;
    outline: none;
    box-shadow: none;
  }
    */
  return (
    <>
      <div
        className={cn(
          'w-[8.5in] h-[11in] overflow-hidden my-4 mx-auto outline outline-1 outline-[#ccc] shadow-2xl bg-white relative flex flex-col',
          'print:my-0 print:outline-none print:outline-0 print:shadow-none print:bg-transparent',
          className
        )}
        id={id}
        data-testid={
          TestSelectors.pages.DashboardPrintRouteSelectors.printPage.container
        }
        data-testid-key={id}
      >
        {/* Use custom header if provided, otherwise use default header, unless suppressed */}
        {headerContent && <div className="print-header">{headerContent}</div>}

        {/* Main content area that flows across pages */}
        <div
          className={cn('flex-1 px-[4rem]', { 'p-0': fullBleedContent })}
          data-testid={
            TestSelectors.pages.DashboardPrintRouteSelectors.printPage.content
          }
        >
          {children}
        </div>

        {/* Use custom footer if provided, otherwise use default footer, unless suppressed */}
        {footerContent && <div className="print-footer">{footerContent}</div>}
      </div>
      <PageBreak />
    </>
  )
}

/**
 * Helper component to avoid page breaks inside a section
 */
export const PrintSection: FC<{ children: ReactNode; className?: string }> = ({
  children,
  className = ''
}) => (
  <section className={`print-section mt-4 ${className}`}>{children}</section>
)

/**
 * Helper component to force a page break after an element
 */
export const PageBreak: FC = () => <div className="print:break-after-all" />
