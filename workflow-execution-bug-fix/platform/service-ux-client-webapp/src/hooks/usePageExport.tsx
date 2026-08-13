import { LoadingAnimation } from '@ailevate/design-system'
import { useEffect, useRef, useState } from 'react'
import { sanitize } from 'sanitize-filename-ts'
import { useEnvironment } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { downloadBlob } from '../libs/utils'
import { useDebugLog } from './useDebugLog'
import { type Toast, useToast } from './useToast'

export enum ExportType {
  PDF = 'pdf'
  // Future types can be added here
  // CSV = 'csv',
  // PNG = 'png',
  // XLSX = 'xlsx'
}

// Define a type that matches the toast function parameters

export interface ExportToastOverrides {
  /**
   * Override properties for the progress toast shown during export
   * Default shows a loading spinner with "Exporting {TYPE}..." message
   */
  progressToast?: Partial<Toast>
  /**
   * Override properties for the success toast shown after successful export
   * Default shows "{TYPE} successfully exported!" title with file download message
   */
  successToast?: Partial<Toast>
  /**
   * Override properties for the error toast shown when export fails
   * Default shows "{TYPE} export failed" title with retry instruction
   */
  errorToast?: Partial<Toast>
}

export interface ExportOptions {
  /**
   * The URL of the page to export
   */
  url: string
  /**
   * The type of export to perform (defaults to PDF)
   */
  type?: ExportType
  /**
   * Optional filename for the exported file (without extension)
   * If not provided, a default name will be generated
   */
  fileName?: string
  /**
   * Optional additional parameters to send to the export service.
   * @example
   * ```typescript
   * additionalParams: {
   *   foo: 'bar',
   *   baz: 'qux',
   * }
   * ```
   */
  additionalParams?: Record<string, unknown>
  /**
   * Optional toast message overrides
   */
  toastOverrides?: ExportToastOverrides
}

export interface UsePageExportReturn {
  /**
   * Function to trigger an export
   */
  exportPage: (options: ExportOptions) => Promise<void>
  /**
   * Whether an export is currently in progress
   */
  isExporting: boolean
  /**
   * Whether a specific export type is currently in progress
   */
  isExportingType: (type: ExportType) => boolean
}

/**
 * Hook for exporting pages to various formats
 * Currently supports PDF export with extensibility for future formats
 *
 * This hook uses a single toast that gets updated through its lifecycle stages
 * (progress -> success/error) to eliminate timing gaps that could occur when
 * dismissing and creating new toasts sequentially.
 *
 * @example
 * ```typescript
 * const { exportPage, isExporting, isExportingType } = usePageExport()
 *
 * // Basic usage with default toast messages
 * await exportPage({
 *   url: 'https://example.com/page',
 *   type: ExportType.PDF,
 *   fileName: 'my-report'
 * })
 *
 * // Usage with custom toast messages
 * await exportPage({
 *   url: 'https://example.com/page',
 *   type: ExportType.PDF,
 *   fileName: 'my-report',
 *   toastOverrides: {
 *     progressToast: {
 *       description: 'Generating your custom report...'
 *     },
 *     successToast: {
 *       title: 'Report Ready!',
 *       description: 'Your custom report has been downloaded successfully.'
 *     },
 *     errorToast: {
 *       title: 'Export Failed',
 *       description: 'Unable to generate the report. Please try again.',
 *       action: <button>Retry</button>
 *     }
 *   }
 * })
 *
 * ```
 */
export function usePageExport(): UsePageExportReturn {
  const environment = useEnvironment()

  const [exportingTypes, setExportingTypes] = useState<Set<ExportType>>(
    new Set()
  )
  const { toast } = useToast()
  const { t, i18n } = useTypedI18n()
  const debugLogger = useDebugLog()
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const isExporting = exportingTypes.size > 0

  const isExportingType = (type: ExportType): boolean => {
    return exportingTypes.has(type)
  }

  const sanitizeFileName = (name: string): string => {
    return sanitize(name, {
      replacement: '-'
    })
  }

  const setExportingType = (type: ExportType, isExporting: boolean) => {
    setExportingTypes(prev => {
      const newSet = new Set(prev)
      if (isExporting) {
        newSet.add(type)
      } else {
        newSet.delete(type)
      }
      return newSet
    })
  }

  const exportPdf = async (options: ExportOptions): Promise<void> => {
    const exportType = options.type ?? ExportType.PDF
    const typeDisplayName = exportType.toUpperCase()

    // Create default toast content using the generic translation keys
    const defaultProgressDescription = (
      <span className="flex gap-4 items-center">
        <span className="sr-only">
          {t('common.pageExport.progressToast.ariaLabel', {
            type: typeDisplayName
          })}
        </span>
        <span className="-mt-[9px]">
          <LoadingAnimation />
        </span>
        {t('common.pageExport.progressToast.description')}
      </span>
    )

    // Merge default and override options for progress toast
    const progressToastOptions: Toast = {
      description: defaultProgressDescription,
      variant: 'default' as const,
      duration: Number.POSITIVE_INFINITY, // Keep the toast open until manually dismissed or completed
      isDismissable: false,
      ...options.toastOverrides?.progressToast
    }

    // Create a single toast that we'll update throughout the process
    const exportToast = toast(progressToastOptions)

    try {
      // Prepare the request data
      const requestData: Record<string, string> = {
        url: options.url
      }

      // Add any additional parameters
      if (
        typeof options.additionalParams === 'object' &&
        options.additionalParams !== null
      ) {
        Object.entries(options.additionalParams).forEach(([key, value]) => {
          if (typeof value === 'string') {
            requestData[key] = value
          } else {
            requestData[key] = JSON.stringify(value)
          }
        })
      }

      debugLogger.debug('Exporting PDF with options:', options)

      // Call the PDF export service
      const blob = await environment.restService.postPdfExport(
        requestData,
        debugLogger
      )

      // Generate filename if not provided, then sanitize it
      const rawFileName = options.fileName
        ? `${options.fileName}.${exportType}`
        : `export-${new Date().toISOString().split('T')[0]}.${exportType}`

      const fileName = sanitizeFileName(rawFileName)

      debugLogger.debug('Generated fileName:', fileName)

      // Download the blob
      downloadBlob(blob, fileName)

      // Update the same toast to show success - no gaps, no timeouts needed
      const successToastDuration = 5000 // Auto-dismiss success toast after 5 seconds
      const successToastOptions = {
        id: exportToast.id,
        variant: 'success' as const,
        duration: successToastDuration,
        description: undefined, // Clear the loading description
        isDismissable: true,
        ...options.toastOverrides?.successToast
      }

      // Add title if the translation key exists
      if (i18n.exists('common.pageExport.successToast.title')) {
        successToastOptions.title = t('common.pageExport.successToast.title', {
          type: typeDisplayName
        })
      }

      // Update the existing toast instead of creating a new one
      exportToast.update(successToastOptions)

      // manually dismiss the toast since updating the duration seems to have no effect
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      timeoutRef.current = setTimeout(() => {
        exportToast.dismiss()
      }, successToastDuration)
    } catch (error: unknown) {
      debugLogger.error('Error exporting PDF:', error)

      // Update the same toast to show error - no gaps, no timeouts needed
      const errorToastOptions = {
        variant: 'destructive' as const,
        id: exportToast.id,
        duration: Number.POSITIVE_INFINITY, // Keep error toast indefinitely for user to read
        description: undefined, // Clear the loading description
        isDismissable: true,
        ...options.toastOverrides?.errorToast
      }

      // Add title if the translation key exists
      if (i18n.exists('common.pageExport.errorToast.title')) {
        errorToastOptions.title = t('common.pageExport.errorToast.title', {
          type: typeDisplayName
        })
      }

      // Add description if the translation key exists, otherwise keep it undefined to clear loading
      if (i18n.exists('common.pageExport.errorToast.description')) {
        errorToastOptions.description = t(
          'common.pageExport.errorToast.description',
          { type: typeDisplayName }
        )
      }

      // Update the existing toast instead of creating a new one
      exportToast.update(errorToastOptions)
    }
  }

  const exportPage = async (options: ExportOptions): Promise<void> => {
    // Default the export type to PDF if not specified
    const exportType = options.type ?? ExportType.PDF

    if (isExportingType(exportType)) {
      debugLogger.warn(`Export of type ${exportType} is already in progress`)
      return
    }

    setExportingType(exportType, true)

    try {
      switch (exportType) {
        case ExportType.PDF:
          await exportPdf(options)
          break
        default:
          throw new Error(`Unsupported export type: ${exportType}`)
      }
    } finally {
      setExportingType(exportType, false)
    }
  }

  return {
    exportPage,
    isExporting,
    isExportingType
  }
}
