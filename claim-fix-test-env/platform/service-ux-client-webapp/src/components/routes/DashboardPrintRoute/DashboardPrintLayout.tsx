import { useNavigate } from '@tanstack/react-router'
import { ArrowLeftIcon, PrinterIcon } from 'lucide-react'
import type React from 'react'
import { useEffect, useState } from 'react'
import { Button, LoadingAnimation } from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'

interface DashboardPrintLayoutProps {
  children: React.ReactNode
  'data-testid'?: string
}
/**
 * A minimal layout component for the dashboard print route.
 * This ensures the route can be viewed without headers, footers, navigation, etc.
 * Optimized for printing with proper page breaks, headers and footers.
 */
export function DashboardPrintLayout({
  children,
  'data-testid': dataTestId
}: DashboardPrintLayoutProps) {
  const { t } = useTypedI18n()
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const { log } = useDebugLog()
  const RECHECK_INTERVAL_MS = 100 // milliseconds
  // Check if autoPrint is enabled in the URL
  const [autoPrint, setAutoPrint] = useState(false)
  const getNumberOfLoadingAnimations = () => {
    const loadingAnimations = document.querySelectorAll('.animate-pulse').length
    return loadingAnimations
  }
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    if (isLoading) {
      if (timer) {
        clearInterval(timer)
      }
      timer = setInterval(() => {
        const loadingAnimations = getNumberOfLoadingAnimations()
        if (loadingAnimations === 0) {
          log(
            'DashboardPrintLayout: No more loading animations found, setting isLoading to false'
          )
          setIsLoading(false) // Set loading state to false when no loading animations are found
          if (timer) clearInterval(timer) // Clear the timer to stop checking
        }
      }, RECHECK_INTERVAL_MS)
    }
    return () => {
      if (timer) clearInterval(timer) // Cleanup timer on unmount
    }
  }, [isLoading])

  useEffect(() => {
    // detect autoPrint parameter in the URL and remove it from the URL after using it to initialize state

    const searchParams = new URLSearchParams(window.location.search)
    if (searchParams.has('autoPrint')) {
      setAutoPrint(searchParams.get('autoPrint') === 'true')
      searchParams.delete('autoPrint')
      // Update the URL without reloading the page, don't use navigate here to avoid triggering the route change logic
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}?${searchParams.toString()}`
      )
    }
    setIsLoading(true) // Set loading state to true when the component mounts
  }, [])
  // Function to trigger print dialog
  const handlePrint = () => {
    window.print()
  }
  const gotoDashboard = () => {
    navigate({
      to: ROUTES.DASHBOARD
    })
  }

  // Add escape key listener
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (autoPrint && isLoading) {
          // if autoPrint is enabled and it's still loading, disable autoPrint
          event.preventDefault()
          event.stopPropagation()
          setAutoPrint(false)
        } else {
          // Otherwise, navigate back to the dashboard
          event.preventDefault()
          event.stopPropagation()
          gotoDashboard()
        }
      }
    }

    // Add event listener
    window.addEventListener('keydown', handleEscKey)

    // Cleanup
    return () => {
      window.removeEventListener('keydown', handleEscKey)
    }
  }, [autoPrint, isLoading])

  // Auto-trigger print when ready and autoPrint is enabled
  useEffect(() => {
    if (autoPrint && !isLoading) handlePrint()
  }, [autoPrint, isLoading])
  const buttonTransform = 'scale(1.5)'
  return (
    <div
      className="light bg-white min-h-screen print:bg-white text-black"
      data-testid={dataTestId}
    >
      {/* Return to Dashboard button at the top left */}
      <div className="fixed top-4 left-4 print:hidden z-10">
        <Button
          variant="default"
          onClick={() => {
            gotoDashboard()
          }}
          style={{ transform: buttonTransform, transformOrigin: 'top left' }}
          iconBefore={<ArrowLeftIcon className="w-4 h-4" />}
        >
          {t('common.labels.returnToDashboard')}
        </Button>
      </div>
      {isLoading && autoPrint && (
        <div className="fixed w-[8.5in] mx-auto inset-0 bg-white text-black bg-opacity-80 flex flex-col items-center justify-center z-50 print:hidden">
          <div className="bg-white p-8 rounded-lg shadow-lg flex gap-8 items-center">
            <LoadingAnimation width="4rem" />
            <p className="text-[2rem] font-medium text-black">
              {t('common.labels.loadingPrintView')}
            </p>
          </div>
        </div>
      )}

      {children}
      {isLoading && !autoPrint && (
        <div className="fixed top-0 right-0">
          <LoadingAnimation />
        </div>
      )}
      {/* Add print button in screen view */}
      <div className="fixed bottom-4 right-4 print:hidden z-10">
        <Button
          variant="default"
          onClick={handlePrint}
          iconBefore={<PrinterIcon className="w-4 h-4" />}
          isDisabled={isLoading}
          style={{
            transform: buttonTransform,
            transformOrigin: 'bottom right'
          }}
          aria-label={
            isLoading ? t('common.loading') : t('common.labels.print')
          }
        >
          {isLoading ? (
            <LoadingAnimation width="1.5rem" />
          ) : (
            t('common.labels.print')
          )}
        </Button>
      </div>
    </div>
  )
}
