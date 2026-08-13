/**
 * Generated Zod validator for connections/entities/config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { apiConfig } from './api_config'
import { elasticsearchConfig } from './elasticsearch_config'
import { mongodbConfig } from './mongodb_config'
import { smbConfig } from './smb_config'
import { sqlConfig } from './sql_config'

export const config = z
  .union([sqlConfig, smbConfig, apiConfig, elasticsearchConfig, mongodbConfig])
  .describe(
    'Strict connection-specific configuration union. The config type discriminator must match the top-level connection type.'
  )
