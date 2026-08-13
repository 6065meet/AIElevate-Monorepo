import { observer } from 'mobx-react-lite'
import type { PropsWithChildren } from 'react'
import { useEffect, useState } from 'react'
import { LoadingSpinner, Paragraph } from '@/service-design-system'
import type { FlagsStore } from '@/src-onboarding/stores/FlagsStore'

/**
 * Keeps the loader on screen long enough to absorb brief state transitions
 * and prevent content flashes between loading → success → loading cycles.
 */
const MIN_SHOW_MS = 250

/**
 * Keeps the loader visible a bit longer after loading ends to smooth the
 * transition to content.
 */
const EXIT_DELAY_MS = 500

/**
 * Props for loader container that renders loading and error states.
 */
export interface LoaderContainerProps extends PropsWithChildren {
  /** Label used to identify the loader */
  name: string
  /** Array of flags to determine loading and error states */
  flags?: FlagsStore[]
  /** Force loading state, overrides flags */
  isLoading?: boolean
  /** When `true` the loader only reacts to the `pending` state — ignores `loading`.
   *  Use for top‑level spinners that must never re‑appear after the first fetch. */
  onlyPending?: boolean
  /** Minimum time (ms) the loader stays visible once shown (default 250). */
  minShowMs?: number
  /** Extra delay (ms) after loading ends before hiding (default 500). */
  exitDelayMs?: number
  /** When `true` renders each flag's state below the loader / error panel. */
  debug?: boolean
  /** Optional min-height class for the loading state container. */
  loadingMinHeightClassName?: string
}

/**
 * Loader container for centralized handling of loading and error states.
 *
 * Once loading starts the loader stays visible for at least {@link MIN_SHOW_MS}
 * to prevent content flashes when flags cycle through loading→success→loading
 * in quick succession.
 */
export const LoaderContainer = observer((props: LoaderContainerProps) => {
  const {
    flags = [],
    isLoading: forceLoading = false,
    onlyPending = false,
    minShowMs = MIN_SHOW_MS,
    exitDelayMs = EXIT_DELAY_MS,
    name,
    debug = false,
    loadingMinHeightClassName = 'min-h-[350px]',
    children
  } = props

  const isLoading = onlyPending
    ? flags.some(f => f.isPending)
    : forceLoading || flags.some(f => f.isLoading || f.isPending)
  const isError = flags.some(f => f.isError)
  const errorMessage =
    flags.find(f => f.errorMessage != null)?.errorMessage ?? null

  if (debug) {
    console.log(`[LoaderContainer:${name}]`, {
      isLoading,
      isError,
      errorMessage,
      flags: flags.map(f => ({
        isPending: f.isPending,
        isLoading: f.isLoading,
        isError: f.isError,
        isSuccess: f.isSuccess,
        errorMessage: f.errorMessage
      }))
    })
  }

  /**
   * Rendered loading state with a minimum display duration to prevent blinks.
   */
  const [showLoading, setShowLoading] = useState(isLoading)

  /**
   * Timestamp when the current loading interval began.
   */
  const [loadSince, setLoadSince] = useState<number | null>(
    isLoading ? Date.now() : null
  )

  /**
   * Enter loading immediately.
   * On exit, enforce {@link MIN_SHOW_MS} minimum display then
   * {@link EXIT_DELAY_MS} soft fade-out.
   */
  useEffect(() => {
    if (isLoading) {
      setShowLoading(true)
      if (loadSince === null) setLoadSince(Date.now())
      return
    }

    // Not loading — decide when it is safe to hide.
    const elapsed = loadSince !== null ? Date.now() - loadSince : Infinity
    const delay = elapsed < minShowMs ? minShowMs - elapsed : exitDelayMs

    const id = window.setTimeout(() => {
      setLoadSince(null)
      setShowLoading(false)
    }, delay)

    return () => window.clearTimeout(id)
  }, [isLoading, loadSince])

  if (showLoading) {
    return (
      <div
        data-attr-name={props.name}
        className={`flex w-full items-center justify-center py-8 ${loadingMinHeightClassName}`}
      >
        <LoadingSpinner width="2rem" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex min-h-[350px] w-full items-center justify-center px-6 py-8 text-center">
        <Paragraph variant="body" tone="error">
          {errorMessage ?? 'An unexpected error occurred.'}
        </Paragraph>
      </div>
    )
  }

  return <>{children}</>
})
