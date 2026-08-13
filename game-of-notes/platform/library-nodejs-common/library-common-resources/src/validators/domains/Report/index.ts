import type { InferZodSchemas } from '../../utils/zod'
import {
  BaseReportConfigSchema,
  DayOfWeekSchema,
  FrequencySchema,
  ReportConfigSchema,
  TimeFormatSchema,
  ValidEmailSchema,
  ValidUrlSchema
} from './entities'
import {
  GeneratePdfRequestSchema,
  GeneratePdfResponseSchema
} from './GeneratePdfGet'
import { PdfRequestSchema, PdfResponseSchema } from './PdfGet'
import {
  ReportCreateRequestSchema,
  ReportCreateResponseSchema,
  ReportCreateSuccessResponseSchema
} from './ReportCreate'
import {
  ReportDeleteResponseSchema,
  ReportGetRequestSchema,
  ReportGetResponseSchema,
  ReportListGetRequestSchema,
  ReportListGetResponseSchema
} from './ReportGet'
import {
  ReportParamsSchema,
  ReportUpdateRequestSchema,
  ReportUpdateResponseSchema,
  ReportUpdateSuccessResponseSchema
} from './ReportUpdate'

const reportDomainValidators = {
  /** Report CRUD Operations */

  ReportCreateRequestSchema,
  ReportCreateResponseSchema,
  ReportCreateSuccessResponseSchema,

  ReportGetRequestSchema,
  ReportGetResponseSchema,

  ReportListGetRequestSchema,
  ReportListGetResponseSchema,

  ReportUpdateRequestSchema,
  ReportUpdateResponseSchema,
  ReportUpdateSuccessResponseSchema,

  ReportDeleteResponseSchema,

  /** Parameters */

  ReportParamsSchema,

  /** Entities */

  ReportConfigSchema,
  BaseReportConfigSchema,
  TimeFormatSchema,
  ValidEmailSchema,
  ValidUrlSchema,
  FrequencySchema,
  DayOfWeekSchema,

  /** PDF Generation */
  GeneratePdfRequestSchema,
  GeneratePdfResponseSchema,

  /** PDF Retrieval */
  PdfRequestSchema,
  PdfResponseSchema
}

export namespace ReportDomain {
  export const validators = reportDomainValidators

  type Validators = InferZodSchemas<typeof reportDomainValidators>

  /** Report CRUD Types */

  export type ReportCreateRequest = Validators['ReportCreateRequestSchema']
  export type ReportCreateResponse = Validators['ReportCreateResponseSchema']
  export type ReportCreateSuccessResponse =
    Validators['ReportCreateSuccessResponseSchema']

  export type ReportGetRequest = Validators['ReportGetRequestSchema']
  export type ReportGetResponse = Validators['ReportGetResponseSchema']

  export type ReportListGetRequest = Validators['ReportListGetRequestSchema']
  export type ReportListGetResponse = Validators['ReportListGetResponseSchema']

  export type ReportUpdateRequest = Validators['ReportUpdateRequestSchema']
  export type ReportUpdateResponse = Validators['ReportUpdateResponseSchema']
  export type ReportUpdateSuccessResponse =
    Validators['ReportUpdateSuccessResponseSchema']

  export type ReportDeleteResponse = Validators['ReportDeleteResponseSchema']

  /** Parameter Types */

  export type ReportParams = Validators['ReportParamsSchema']

  /** Entity Types */

  export type ReportConfig = Validators['ReportConfigSchema']
  export type BaseReportConfig = Validators['BaseReportConfigSchema']
  export type TimeFormat = Validators['TimeFormatSchema']
  export type ValidEmail = Validators['ValidEmailSchema']
  export type ValidUrl = Validators['ValidUrlSchema']
  export type Frequency = Validators['FrequencySchema']
  export type DayOfWeek = Validators['DayOfWeekSchema']

  /** PDF Generation Types */
  export type GeneratePdfRequest = Validators['GeneratePdfRequestSchema']
  export type GeneratePdfResponse = Validators['GeneratePdfResponseSchema']

  /** PDF Retrieval Types */
  export type PdfRequest = Validators['PdfRequestSchema']
  export type PdfResponse = Validators['PdfResponseSchema']
}
