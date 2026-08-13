import type { Request as ExpressRequest } from 'express'
import type { IOIDCStrategyOptionWithRequest } from 'passport-azure-ad'
import 'express-session'

interface Doc {
  id: string
  [key: string]: any
}

declare module 'express-session' {
  interface SessionData {
    /** Result of the last Entra connection test, for the original tab to poll. */
    entraTestResult?: {
      status: 'pending' | 'success' | 'error'
      message?: string
      loginEmail?: string
      hasRequiredPermissions?: boolean
    }

    /** Pending SAML connection tests, shared by all replicas through the session store. */
    samlTestTransactions?: Record<
      string,
      {
        config: {
          entity_id: string
          sso_url: string
          certificate: string
          slo_url?: string | null
        }
        expiresAt: number
        result: {
          status: 'pending' | 'success' | 'error'
          message?: string
          loginEmail?: string
        }
      }
    >

    /** Short-lived AuthnRequest IDs for SAML response correlation. */
    samlRequestCache?: Record<string, { value: string; createdAt: number }>
  }
}

export interface MagicLinkToken {
  email: string
  code: string
  expiresAt: number
}

// Update the User interface to match the actual structure
export interface User {
  user: {
    name: string
    email: string
    active: boolean
    createdAt: string
    authTypes: string[]
    roles: string[]
    groups: string[]
    lastSignIn?: string
  }
}

export interface AuthenticatedRequest extends ExpressRequest {
  user: User
}

export interface RequestWithAuth extends ExpressRequest {
  isAuthenticated(): this is AuthenticatedRequest
  userId: string // Add userId to be set by requireAuth middleware
}

export interface Config extends IOIDCStrategyOptionWithRequest {
  clientID: string
  clientSecret: string
  responseType: 'code'
  responseMode: 'query'
  redirectUrl: string
  validateIssuer: boolean
  issuer: string[] | undefined
  passReqToCallback: true
  scope: string[]
}

// Update the global Express namespace definition
declare global {
  namespace Express {
    interface User {
      // When login
      email?: string
      // When user is populated in req
      user?: {
        name?: string
        email: string
        active: boolean
        createdAt?: string
        authTypes?: string[]
        roles: string[]
        groups?: string[]
        lastSignIn?: string
      }
    }
  }
}

export interface AuthResponse {
  tenant_id: string
  admin_consent_granted: boolean
  sso_ready: boolean
}

export interface Role {
  role_id: string
  user_count?: number
}

export interface Roles {
  roles: Role[]
}
