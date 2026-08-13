/**
 * Context definition for the OrganizationDrawer.
 *
 * Intentionally isolated in its own file so that `createContext()` is only
 * called once per JS runtime. If this were defined inside OrganizationDrawerLayout.tsx,
 * Vite HMR would re-evaluate that module when any file in the import chain changes,
 * producing a *new* context object. Consumers that were NOT re-evaluated in the same
 * HMR pass would then hold a reference to the old context and get `null` from
 * `useContext()` — making them appear to be outside any provider.
 */
import { createContext, useContext } from 'react'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'
import type { EditOrganizationStore } from '@/src/stores/EhrConnectionStore/EditOrganizationStore'

export interface OrganizationDrawerContextValue {
  organization: EhrConnectionRowData | undefined
  editOrganizationStore: EditOrganizationStore
  /**
   * True for the brief window between editing ending and React Aria's
   * focus-restoration setTimeout firing. Used to disable the kabob trigger
   * so `.focus()` on it becomes a no-op and focus stays on the Edit button.
   */
  isEditTransitioning: boolean
  setEditTransitioning: (val: boolean) => void
}

export const OrganizationDrawerContext =
  createContext<OrganizationDrawerContextValue | null>(null)

/**
 * Get the drawer context.
 * Returns null if not within OrganizationDrawerLayout (e.g., during hot reload).
 * Components should handle null gracefully.
 */
export function useOrganizationDrawerContext() {
  return useContext(OrganizationDrawerContext)
}
