import type { FC } from 'react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Minimal interface for page item in Table of Contents
 */
interface TocPageItem {
  id: string
  title: string
  pageNumber: number
}

/**
 * Props for TocPage component
 */
interface TocPageProps {
  pages: TocPageItem[]
}

/**
 * Table of Contents component for printed reports
 * Displays a list of sections with page numbers based on provided pages
 */
export const TocPage: FC<TocPageProps> = ({ pages }) => {
  const { t } = useTypedI18n()
  return (
    <div className="flex flex-col items-center justify-center h-full text-[#252525]">
      <div className="flex flex-col w-[40rem] gap-[5rem]">
        <h2 className="text-[3rem] font-semibold leading-[130%] -tracking-[0.0225rem]">
          {t('common.toc.title')}
        </h2>

        <div className="flex flex-col gap-[0.625rem]">
          {pages.map(page => {
            // Get page title based on ID
            const pageId = page.id
            const pageNumber = page.pageNumber
            const pageTitle = page.title

            return (
              <a
                href={`#${pageId}`}
                key={`toc-item-${pageId}-${pageNumber}`}
                className="flex items-center no-underline hover:underline text-[1.125rem] leading-[150%] border-b border-b-[#CACACA] pb-2"
              >
                <span className="flex justify-between w-full">
                  <span>{pageTitle}</span>
                  <span className="self-end w-4">{pageNumber}</span>
                </span>
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
