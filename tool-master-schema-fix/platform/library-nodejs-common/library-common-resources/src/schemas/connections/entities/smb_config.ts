/**
 * Generated Zod validator for connections/entities/smb_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const smbConfig = z
  .object({
    type: z.literal('smb').describe('SMB config discriminator.').default('smb'),
    host: z.string().describe('Hostname or IP address of the SMB server.'),
    port: z
      .number()
      .int()
      .gte(1)
      .lte(65535)
      .describe('Port number for the SMB server.')
      .default(445),
    share: z.string().describe('Name of the SMB share.'),
    user: z.string().describe('Username for SMB authentication.'),
    password: z.string().describe('Password for SMB authentication.'),
    domain: z
      .union([
        z
          .string()
          .describe(
            'Optional Windows or Active Directory domain for NTLM authentication.'
          ),
        z
          .null()
          .describe(
            'Optional Windows or Active Directory domain for NTLM authentication.'
          )
      ])
      .describe(
        'Optional Windows or Active Directory domain for NTLM authentication.'
      )
      .optional(),
    database: z
      .union([
        z
          .string()
          .describe(
            'Legacy compatibility field. SMB connections use share for the file share name.'
          ),
        z
          .null()
          .describe(
            'Legacy compatibility field. SMB connections use share for the file share name.'
          )
      ])
      .describe(
        'Legacy compatibility field. SMB connections use share for the file share name.'
      )
      .optional()
  })
  .describe('Configuration parameters for an SMB file share connection.')
