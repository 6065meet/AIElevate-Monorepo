import type { DeniedClaims } from './deniedClaimsTypes'
import type { PlatformPerformance } from './platformPerformance'
import type { RevenueKpis } from './revenueKpi'

export type DailyDigest = {
  revenue_kpis: RevenueKpis
  claim_statistics: DeniedClaims
  platform_performance: PlatformPerformance
}
