/**
 * Generated Zod validator for connections/entities/api_auth.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { apiAuthApiKey } from './api_auth_api_key'
import { apiAuthBasic } from './api_auth_basic'
import { apiAuthBearer } from './api_auth_bearer'
import { apiAuthNone } from './api_auth_none'
import { apiAuthOauth2ClientCredentials } from './api_auth_oauth2_client_credentials'

export const apiAuth = z
  .union([
    apiAuthNone,
    apiAuthBearer,
    apiAuthBasic,
    apiAuthApiKey,
    apiAuthOauth2ClientCredentials
  ])
  .describe('Strict API authentication configuration union.')
