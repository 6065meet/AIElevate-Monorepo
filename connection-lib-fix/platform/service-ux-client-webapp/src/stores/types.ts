import type { Environment } from '@/src/environment/createEnvironment'
import type { SecuritySettingsStore } from '@/src/stores/SecuritySettingsStore'
import type { AccountsStore } from './AccountsStore'
import type { AuthMethodStatusStore } from './AuthMethodStatusStore'
import type { ClaimDetailsStore } from './ClaimDetailsStore'
import type { ClaimFlowStore } from './ClaimFlowStore'
import type { ContractPayersStore } from './ContractPayersStore'
import type { ContractsCreateStore } from './ContractsCreateStore'
import type { ContractsStore } from './ContractsStore'
import type { DashboardStore } from './DashboardStore'
import type { DataPollerStore } from './DataPollerStore'
import type { DatastoreConnectionStore } from './DatastoreConnectionStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import type { InviteUsersStore } from './InviteUsersStore'
import type { MagicLinkSettingsStore } from './MagicLinkSettingsStore'
import type { MicrosoftAuthStore } from './MicrosoftAuthStore'
import type { OnboardingStore } from './OnboardingStore'
import type { OrganizationFilterStore } from './OrganizationFilterStore'
import type { RootStore } from './RootStore'
import type { SidebarStore } from './SidebarStore'
import type { ToolsStore } from './ToolsStore'
import type { UserStore } from './UserStore'

/**
 * Top-level stores, exposed by rootStore.stores.
 */
export type Stores<TEnvironment extends Environment = Environment> = {
  rootStore: RootStore<TEnvironment>
  accountsStore: AccountsStore
  authMethodStatusStore: AuthMethodStatusStore
  claimDetailsStore: ClaimDetailsStore
  claimFlowStore: ClaimFlowStore
  contractPayersStore: ContractPayersStore
  contractsCreateStore: ContractsCreateStore
  contractsStore: ContractsStore
  dashboardStore: DashboardStore
  dataPollerStore: DataPollerStore
  datastoreConnectionStore: DatastoreConnectionStore
  inviteUsersStore: InviteUsersStore
  onboardingStore: OnboardingStore
  organizationFilterStore: OrganizationFilterStore
  ehrConnectionStore: EhrConnectionStore
  magicLinkSettingsStore: MagicLinkSettingsStore
  microsoftAuthStore: MicrosoftAuthStore
  securitySettingsStore: SecuritySettingsStore
  sidebarStore: SidebarStore
  toolsStore: ToolsStore
  userStore: UserStore
}
