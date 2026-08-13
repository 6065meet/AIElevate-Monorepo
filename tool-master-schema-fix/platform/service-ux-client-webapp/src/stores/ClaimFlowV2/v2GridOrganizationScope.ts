import type { RootStore } from '@/src/stores/RootStore'
import type { Stores } from '@/src/stores/types'

/**
 * The global organization picker selection to send on a Claim Flow v2 list request.
 *
 * `undefined` (no selection, i.e. "all organizations") is intentional: the server still
 * scopes results to the organizations the user can access — excluding orphan records — it
 * just does not narrow to a subset. A concrete selection narrows to those organizations.
 */
export function v2ListOrganizationIds(
  rootStore: RootStore
): string[] | undefined {
  return rootStore.stores.organizationsStore.ids ?? undefined
}

/**
 * Refreshes every top-level Claim Flow v2 grid so its list re-runs against the new
 * organization scope whenever the global organization picker selection changes.
 *
 * This is a push from OrganizationsStore (mirroring how v1 notifies
 * `claimFlowStore.onOrganizationFilterChange()`) rather than a per-grid MobX reaction:
 * the v2 grid stores are constructed in `RootStore._instantiateStores()` *before*
 * `organizationsStore` exists, so a reaction created in their constructors cannot observe
 * the picker selection. Pushing from the picker, which only fires at runtime once all
 * stores are initialized, avoids that ordering hazard entirely.
 *
 * The per-route encounter-claims sub-grid is intentionally excluded — it is scoped to a
 * single encounter (one organization) and must not be narrowed by the picker.
 */
export function refreshV2GridsForOrganizationChange(stores: Stores): void {
  stores.claimFlowClaimsV2Store.refreshGrid()
  stores.claimFlowEncountersV2Store.refreshGrid()
  stores.claimFlowServicesV2Store.refreshGrid()
}
