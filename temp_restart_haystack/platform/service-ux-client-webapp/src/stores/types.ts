import type { Environment } from '@/src/environment/createEnvironment'
import type { RbacStore } from '@/src/stores/RbacStore'
import type { SecuritySettingsStore } from '@/src/stores/SecuritySettingsStore'
import type { AccountsStore } from './AccountsStore'
import type { AllStandardChargesStore } from './AllStandardChargesStore'
import type { AuthMethodStatusStore } from './AuthMethodStatusStore'
import type { BreadcrumbStore } from './BreadcrumbStore'
import type { ClaimDetailsStore } from './ClaimDetailsStore'
import type { ClaimFlowStore } from './ClaimFlowStore'
import type { ClaimFlowStoreV2 } from './ClaimFlowStoreV2'
import type { ContractsCreateStore } from './ContractsCreateStore'
import type { ContractsStore } from './ContractsStore'
import type { DashboardStore } from './DashboardStore'
import type { DataPollerStore } from './DataPollerStore'
import type { DatastoreConnectionStore } from './DatastoreConnectionStore'
import type { DebugStore } from './DebugStore'
import type { DeleteConfirmationStore } from './DeleteConfirmationStore'
import type { DrawerStore } from './DrawerStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import type { EhrConnectionStoreLegacy } from './EhrConnectionStoreLegacy'
import type { EhrLegacyModeStore } from './EhrLegacyModeStore'
import type { EmailDigestStore } from './EmailDigestStore'
import type { InviteUsersStore } from './InviteUsersStore'
import type { MagicLinkSettingsStore } from './MagicLinkSettingsStore'
import type { MicrosoftAuthStore } from './MicrosoftAuthStore'
import type { OnboardingStore } from './OnboardingStore'
import type { OrganizationsStore } from './OrganizationsStore'
import type { PayersStore } from './PayersStore'
import type { RootStore } from './RootStore'
import type { SidebarStore } from './SidebarStore'
import type { TopClaimsStore } from './TopClaimsStore'
import type { UserStore } from './UserStore'

/**
 * Top-level stores, exposed by rootStore.stores.
 */
export type Stores<TEnvironment extends Environment = Environment> = {
  rootStore: RootStore<TEnvironment>
  accountsStore: AccountsStore
  allStandardChargesStore: AllStandardChargesStore
  authMethodStatusStore: AuthMethodStatusStore
  breadcrumbStore: BreadcrumbStore
  claimDetailsStore: ClaimDetailsStore
  claimFlowStore: ClaimFlowStore
  claimFlowStoreV2: ClaimFlowStoreV2
  contractsCreateStore: ContractsCreateStore
  contractsStore: ContractsStore
  dashboardStore: DashboardStore
  dataPollerStore: DataPollerStore
  datastoreConnectionStore: DatastoreConnectionStore
  debugStore: DebugStore
  deleteConfirmationStore: DeleteConfirmationStore
  drawerStore: DrawerStore
  ehrConnectionStore: EhrConnectionStore
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy
  ehrLegacyModeStore: EhrLegacyModeStore
  emailDigestStore: EmailDigestStore
  inviteUsersStore: InviteUsersStore
  magicLinkSettingsStore: MagicLinkSettingsStore
  microsoftAuthStore: MicrosoftAuthStore
  onboardingStore: OnboardingStore
  organizationsStore: OrganizationsStore
  payersStore: PayersStore
  rbacStore: RbacStore
  securitySettingsStore: SecuritySettingsStore
  sidebarStore: SidebarStore
  topClaimsStore: TopClaimsStore
  userStore: UserStore
}
