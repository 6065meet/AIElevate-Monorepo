import type { DeniedClaims } from './deniedClaimsTypes'
import type { RevenueKpis } from './revenueKpi'
import type { PlatformPerformance } from './platformPerformance'

export type DailyDigest = {
  revenue_kpis: RevenueKpis
  claim_statistics: DeniedClaims
  platform_performance: PlatformPerformance
}
