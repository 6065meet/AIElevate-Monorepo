import { z } from 'zod'
import { ClaimGetRequestSchema } from '../Claim/ClaimGet'
import { ClaimsV2ClaimFileTypeSchema } from './ClaimsV2FileTypes'

const ClaimsV2ClaimFileCanonicalSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: ClaimsV2ClaimFileTypeSchema,
  url: z.string(),
  dateUploaded: z.string(),
  content: z.string().optional()
})

const ClaimsV2ClaimFileLegacySchema = z.object({
  id: z.string(),
  filename: z.string(),
  type: ClaimsV2ClaimFileTypeSchema,
  uploadedAt: z.string(),
  url: z.string().optional(),
  content: z.string().optional()
})

export const ClaimsV2ClaimFileSchema = z
  .union([ClaimsV2ClaimFileCanonicalSchema, ClaimsV2ClaimFileLegacySchema])
  .transform(file => {
    const name = 'name' in file ? file.name : file.filename
    const dateUploaded =
      'dateUploaded' in file ? file.dateUploaded : file.uploadedAt
    const url = file.url ?? ''

    return {
      ...file,
      name,
      filename: name,
      dateUploaded,
      uploadedAt: dateUploaded,
      url
    }
  })
  .describe('ClaimsV2ClaimFileSchema')

export const ClaimsV2ClaimFilesGetRequestSchema = ClaimGetRequestSchema

export const ClaimsV2ClaimFilesGetResponseSchema = z.array(
  ClaimsV2ClaimFileSchema
)

export const ClaimsV2ClaimFileDownloadRequestSchema =
  ClaimGetRequestSchema.extend({
    fileId: z.string()
  })

/**
 * Binary file response. Filename and mime type are conveyed via headers.
 */
export const ClaimsV2ClaimFileDownloadResponseSchema = z.instanceof(Uint8Array)
