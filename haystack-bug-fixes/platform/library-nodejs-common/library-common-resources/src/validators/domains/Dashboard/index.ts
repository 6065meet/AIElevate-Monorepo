import type { InferZodSchemas } from '../../utils/zod'
import {
  DashboardKpiGetRequestSchema,
  DashboardKpiGetResponseSchema,
  DenialCodeRequestSchema,
  DenialCodeResponseSchema,
  DeniedClaimsExpandedRequestSchema,
  DeniedClaimsExpandedResponseSchema
} from './DashboardKpiGet'
import {
  DashboardOverviewGetRequestSchema,
  DashboardOverviewGetResponseSchema
} from './DashboardOverviewGet'
import {
  DashboardWelcomeKpiGetHighConfidenceClaimsSchema,
  DashboardWelcomeKpiGetHighestClaimSchema,
  DashboardWelcomeKpiGetHighestServiceSchema,
  DashboardWelcomeKpiGetNoEhrConnectionSchema,
  DashboardWelcomeKpiGetPotentialRevenueSchema,
  DashboardWelcomeKpiGetRequestSchema,
  DashboardWelcomeKpiGetResponseSchema,
  DashboardWelcomeKpiGetServicesDenialSchema
} from './DashboardWelcomeKpiGet'
import {
  ChartDataDeniedClaimsSchema,
  ChartDataGroupBySchema,
  ChartDataSchema,
  DashboardWelcomeKPIMessageTypeSchema,
  DataSetSchema,
  FormattedDataSetSchema,
  GroupBySchema,
  KPIChartDataSchema,
  KpiSchema,
  LabeledSeriesSchema,
  OperationSchema,
  UnitSchema,
  ValueSchema
} from './entities'

export const dashboardValidators = {
  KpiSchema,
  UnitSchema,
  ValueSchema,
  DataSetSchema,
  FormattedDataSetSchema,
  ChartDataSchema,
  LabeledSeriesSchema,
  ChartDataGroupBySchema,
  OperationSchema,
  GroupBySchema,
  KPIChartDataSchema,
  ChartDataDeniedClaimsSchema,

  DashboardOverviewGetRequestSchema,
  DashboardOverviewGetResponseSchema,

  DashboardKpiGetRequestSchema,
  DashboardKpiGetResponseSchema,
  DenialCodeRequestSchema,
  DenialCodeResponseSchema,
  DeniedClaimsExpandedRequestSchema,
  DeniedClaimsExpandedResponseSchema,

  /**
   * Welcome KPI
   */

  DashboardWelcomeKPIMessageTypeSchema,
  DashboardWelcomeKpiGetRequestSchema,
  DashboardWelcomeKpiGetResponseSchema,
  DashboardWelcomeKpiGetPotentialRevenueSchema,
  DashboardWelcomeKpiGetNoEhrConnectionSchema,
  DashboardWelcomeKpiGetHighestClaimSchema,
  DashboardWelcomeKpiGetServicesDenialSchema,
  DashboardWelcomeKpiGetHighestServiceSchema,
  DashboardWelcomeKpiGetHighConfidenceClaimsSchema
}

export namespace DashboardDomain {
  export const validators = dashboardValidators

  type Validators = InferZodSchemas<typeof dashboardValidators>

  export type Kpi = Validators['KpiSchema']
  export type Unit = Validators['UnitSchema']
  export type Value = Validators['ValueSchema']
  export type DataSet = Validators['DataSetSchema']
  export type FormattedDataSet = Validators['FormattedDataSetSchema']
  export type ChartData = Validators['ChartDataSchema']
  export type LabeledSeries = Validators['LabeledSeriesSchema']
  export type ChartDataGroupBy = Validators['ChartDataGroupBySchema']
  export type Operation = Validators['OperationSchema']
  export type GroupBy = Validators['GroupBySchema']
  export type KPIChartData = Validators['KPIChartDataSchema']
  export type ChartDataDeniedClaims = Validators['ChartDataDeniedClaimsSchema']

  export type DashboardOverviewGetRequest =
    Validators['DashboardOverviewGetRequestSchema']
  export type DashboardOverviewGetResponse =
    Validators['DashboardOverviewGetResponseSchema']

  export type DashboardKpiGetRequest =
    Validators['DashboardKpiGetRequestSchema']
  export type DashboardKpiGetResponse =
    Validators['DashboardKpiGetResponseSchema']
  export type DenialCodeRequest = Validators['DenialCodeRequestSchema']
  export type DenialCodeResponse = Validators['DenialCodeResponseSchema']
  export type DeniedClaimsExpandedRequest =
    Validators['DeniedClaimsExpandedRequestSchema']
  export type DeniedClaimsExpandedResponse =
    Validators['DeniedClaimsExpandedResponseSchema']

  export type DashboardWelcomeKPIMessageType =
    Validators['DashboardWelcomeKPIMessageTypeSchema']
  export type DashboardWelcomeKpiGetRequest =
    Validators['DashboardWelcomeKpiGetRequestSchema']
  export type DashboardWelcomeKpiGetResponse =
    Validators['DashboardWelcomeKpiGetResponseSchema']
  export type DashboardWelcomeKpiGetPotentialRevenue =
    Validators['DashboardWelcomeKpiGetPotentialRevenueSchema']
  export type DashboardWelcomeKpiGetNoEhrConnection =
    Validators['DashboardWelcomeKpiGetNoEhrConnectionSchema']
  export type DashboardWelcomeKpiGetHighestClaim =
    Validators['DashboardWelcomeKpiGetHighestClaimSchema']
  export type DashboardWelcomeKpiGetServicesDenial =
    Validators['DashboardWelcomeKpiGetServicesDenialSchema']
  export type DashboardWelcomeKpiGetHighestService =
    Validators['DashboardWelcomeKpiGetHighestServiceSchema']
  export type DashboardWelcomeKpiGetHighConfidenceClaims =
    Validators['DashboardWelcomeKpiGetHighConfidenceClaimsSchema']
}
