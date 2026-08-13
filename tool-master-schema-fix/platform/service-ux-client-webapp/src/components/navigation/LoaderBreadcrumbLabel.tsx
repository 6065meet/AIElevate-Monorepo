import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { Loader } from '@/src/components/ui/Loader'
import { isNotFoundError } from '@/src/libs/helpers/isNotFoundError'
import type { LoaderStore } from '@/src/stores/LoaderStore'

export interface BreadcrumbLabelStore {
  loader: LoaderStore
  breadcrumbDisplayId?: string
}

export function canRenderLoaderBreadcrumbItem(
  store: Pick<BreadcrumbLabelStore, 'loader'>
): boolean {
  if (!store.loader.isError) {
    return true
  }

  return Boolean(store.loader.error && isNotFoundError(store.loader.error))
}

interface LoaderBreadcrumbLabelProps {
  store: BreadcrumbLabelStore
  displayId?: string
  renderResolvedLabel: (displayId: string) => ReactNode
  renderLoadingLabel: () => ReactNode
  fallbackLabel?: ReactNode
  minLoadTime?: number
}

export const LoaderBreadcrumbLabel = observer(function LoaderBreadcrumbLabel({
  store,
  displayId,
  renderResolvedLabel,
  renderLoadingLabel,
  fallbackLabel,
  minLoadTime
}: LoaderBreadcrumbLabelProps) {
  const resolvedDisplayId = displayId ?? store.breadcrumbDisplayId

  return (
    <Loader stores={store.loader} minLoadTime={minLoadTime}>
      {({ isLoading, isError, error }) => {
        if (isLoading) {
          return renderLoadingLabel()
        }

        if (isError) {
          if (error && fallbackLabel && isNotFoundError(error)) {
            return fallbackLabel
          }

          return null
        }

        if (resolvedDisplayId) {
          return renderResolvedLabel(resolvedDisplayId)
        }

        return fallbackLabel ?? null
      }}
    </Loader>
  )
})
