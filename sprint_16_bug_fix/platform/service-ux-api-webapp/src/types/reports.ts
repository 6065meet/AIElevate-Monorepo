import type { ParamsDictionary } from 'express-serve-static-core'

// Helper types for validation
type Hour = `${0 | 1}${number}` | `2${0 | 1 | 2 | 3}`
type Minute = `${0 | 1 | 2 | 3 | 4 | 5}${number}`
type TimeFormat = `${Hour}:${Minute}`

type ValidEmail = `${string}@${string}.${string}`
type ValidUrl = `${'http' | 'https'}://${string}`

export interface ReportConfig {
  report_id: string
  report_name: string
  url: ValidUrl
  recipients: ValidEmail[]
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'bi-weekly'
  day_of_week?:
    | 'Monday'
    | 'Tuesday'
    | 'Wednesday'
    | 'Thursday'
    | 'Friday'
    | 'Saturday'
    | 'Sunday'
  time: TimeFormat
  time_zone: string
  secret_token: string
  retention_days: number
  created_at: string
  updated_at: string
  report_url: ValidUrl
}

export interface CreateReportConfigRequest
  extends Omit<
    ReportConfig,
    'report_id' | 'created_at' | 'updated_at' | 'report_url' | 'secret_token'
  > {}
export interface UpdateReportConfigRequest
  extends Partial<CreateReportConfigRequest> {}

export interface ReportConfigParams extends ParamsDictionary {
  report_id: string
}
