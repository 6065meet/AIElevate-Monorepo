import { action } from 'mobx'
import type { MutableRefObject } from 'react'
import type { DeniedClaimsExpandedWidgetStore } from '@/src/stores/DashboardStore/DeniedClaimsExpandedWidgetStore'

/**
 * Triggers a load (or debounced reload) when the widget's dependencies change.
 * Uses debouncedLoad on subsequent calls to avoid hammering the API during rapid
 * filter changes (e.g. date range slider drag).
 */
export const onWidgetDependenciesChanged = (
  widgetStore: DeniedClaimsExpandedWidgetStore,
  hasInitialLoadRef: MutableRefObject<boolean>
) =>
  action(() => {
    if (hasInitialLoadRef.current) {
      widgetStore.debouncedLoad()
    } else {
      widgetStore.load()
      hasInitialLoadRef.current = true
    }
  })
