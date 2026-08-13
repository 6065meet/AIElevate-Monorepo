import type { InferZodSchemas } from '../../utils/zod'
import {
  GeneratePdfRequestSchema,
  GeneratePdfResponseSchema
} from './GeneratePdfGet'
import {
  PdfBulkDownloadRequestSchema,
  PdfBulkDownloadResponseSchema
} from './PdfBulkDownload'
import { PdfRequestSchema, PdfResponseSchema } from './PdfGet'

const reportDomainValidators = {
  /** PDF Generation */
  GeneratePdfRequestSchema,
  GeneratePdfResponseSchema,

  /** PDF Retrieval */
  PdfBulkDownloadRequestSchema,
  PdfBulkDownloadResponseSchema,
  PdfRequestSchema,
  PdfResponseSchema
}

export namespace ReportDomain {
  export const validators = reportDomainValidators

  type Validators = InferZodSchemas<typeof reportDomainValidators>

  /** PDF Generation Types */
  export type GeneratePdfRequest = Validators['GeneratePdfRequestSchema']
  export type GeneratePdfResponse = Validators['GeneratePdfResponseSchema']

  /** PDF Retrieval Types */
  export type PdfBulkDownloadRequest =
    Validators['PdfBulkDownloadRequestSchema']
  export type PdfBulkDownloadResponse =
    Validators['PdfBulkDownloadResponseSchema']
  export type PdfRequest = Validators['PdfRequestSchema']
  export type PdfResponse = Validators['PdfResponseSchema']
}
