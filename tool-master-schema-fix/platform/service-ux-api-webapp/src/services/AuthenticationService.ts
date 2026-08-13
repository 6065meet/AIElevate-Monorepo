import fs from 'node:fs'
import { Client } from '@microsoft/microsoft-graph-client'
import flash from 'connect-flash'
import type { Application, NextFunction, Request, Response } from 'express'
import session, { type Store } from 'express-session'
import type { Strategy } from 'passport'
import type {
  IOIDCStrategyOptionWithRequest,
  IProfile,
  VerifyCallback
} from 'passport-azure-ad'
import FileStore from 'session-file-store'
import type z from 'zod'
import { AkvKey } from '@/library-common-resources/constants'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { userRole } from '@/library-common-resources/schemas/users/entities/user_role'
import type { Nullable } from '@/library-common-resources/types/helpers'
import { ensureArray } from '@/library-common-resources/utils/guards'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'
import {
  updateAuthTypes,
  updateLastLogin
} from '@/src/lib/routes-helper-functions'

// Interface for strategy providers
export interface AuthStrategyProvider {
  name: string
  strategy: Strategy
}

const CONSTS = {
  // Cookie max age in milliseconds
  COOKIE_MAX_AGE_MILLISECONDS: 24 * 60 * 60 * 1000,
  // Folder to store main app session files (Persistent volume in non-local envs)
  MAIN_SESSION_FOLDER: './sessions',
  // Folder to store onboarding app session files
  ONBOARDING_SESSION_FOLDER: './sessions/onboarding-users',
  // Separate cookie names isolate auth between onboarding and main app
  MAIN_SESSION_COOKIE_NAME: 'connect.sid',
  ONBOARDING_SESSION_COOKIE_NAME: 'connect.sid.onboarding',
  // Session time to live in seconds
  SESSION_TTL_SECONDS: 24 * 60 * 60,
  // Session reap interval in seconds
  SESSION_REAP_INTERVAL_SECONDS: 60 * 60 // 1 hour in seconds
}

const ONBOARDING_SESSION_PATH_PREFIXES = ['/product-setup'] as const

// Public operational/config routes must stay available even when DB-backed
// session deserialization fails (e.g. ES down causing deserializeUser to throw).
// Skipping passport session here prevents unrelated 503/500 responses before routing.
const SESSION_DESERIALIZATION_SKIP_PATH_PREFIXES = [
  '/feature-flags',
  '/health',
  '/metrics',
  '/product-setup',
  // SAML assertions arrive from an external IdP and must not depend on an
  // existing application session being deserializable before validation.
  '/saml/acs',
  '/saml/test/acs'
] as const

/**
 * Manages user authentication using Passport.js with Microsoft Entra ID strategy.
 * Supports session management, user serialization, and development bypass.
 */
export class AuthenticationService extends BaseEnvironment {
  private strategies: Map<string, AuthStrategyProvider> = new Map()
  private sessionStore: Nullable<Store> = null

  /**
   * Public API Methods
   */

  /**
   * Rebuilds the Entra strategy from AKV so each auth attempt uses current credentials.
   */
  public async registerEntraStrategyFromAKV(): Promise<void> {
    const entraIdStrategy = await this._createEntraIdStrategyFromAKV()
    this.registerStrategy(entraIdStrategy)
  }

  /**
   * Registers a new authentication strategy.
   */
  public registerStrategy(provider: AuthStrategyProvider): void {
    // Register with passport
    this.environment.passport.use(provider.name, provider.strategy)

    // Store in our map for later access
    this.strategies.set(provider.name, provider)
  }

  /**
   * Initializes the authentication service.
   */
  public initialize(app: Application): void {
    const mainSessionStore = this._getSessionStore(CONSTS.MAIN_SESSION_FOLDER)
    const onboardingSessionStore = this._getSessionStore(
      CONSTS.ONBOARDING_SESSION_FOLDER
    )

    const mainSessionMiddleware = this._createSessionMiddleware(
      mainSessionStore,
      CONSTS.MAIN_SESSION_COOKIE_NAME
    )
    const onboardingSessionMiddleware = this._createSessionMiddleware(
      onboardingSessionStore,
      CONSTS.ONBOARDING_SESSION_COOKIE_NAME
    )

    // Keep compatibility for helpers that operate on the main app sessions.
    this.sessionStore = mainSessionStore

    // Route session middleware based on URL path to isolate onboarding sessions
    app.use((req, res, next) => {
      const originalUrlPath = req.originalUrl.split('?')[0]
      if (
        this._isOnboardingSessionPath(req.path) ||
        this._isOnboardingSessionPath(originalUrlPath)
      ) {
        return onboardingSessionMiddleware(req, res, next)
      }

      return mainSessionMiddleware(req, res, next)
    })

    app.use(flash())
    app.use(this.environment.passport.initialize())

    const passportSessionMiddleware = this.environment.passport.session()

    app.use((req, res, next) => {
      const originalUrlPath = req.originalUrl.split('?')[0]
      if (
        this._shouldSkipSessionDeserialization(req.path) ||
        this._shouldSkipSessionDeserialization(originalUrlPath)
      ) {
        return next()
      }

      return passportSessionMiddleware(req, res, next)
    })

    // Initialize passport serialization
    this._initializePassportSerialization()

    // Add development user bypass middleware AFTER passport session
    if (this.appConfig.nodeEnv === 'local') {
      app.use(this._developmentUserMiddleware.bind(this))
    }

    this.logger.info('Authentication service initialized')
  }

  /**
   * Forces logout for a specific user by destroying all their sessions.
   * This is useful when deactivating a user to ensure they are logged out.
   */
  public async logoutUserByEmail(email: string): Promise<void> {
    if (!this.sessionStore) {
      this.logger.warn({
        message: 'Cannot logout user: session store not initialized'
      })
      return
    }

    const normalizedEmail = email.toLowerCase()

    try {
      const sessionFiles = await fs.promises.readdir(CONSTS.MAIN_SESSION_FOLDER)
      const sessionJsonFiles = sessionFiles.filter(file =>
        file.endsWith('.json')
      )

      if (sessionJsonFiles.length === 0) {
        return
      }

      const sessionIdsToDestroy: string[] = []
      for (const file of sessionJsonFiles) {
        try {
          const sessionData = await fs.promises.readFile(
            `${CONSTS.MAIN_SESSION_FOLDER}/${file}`,
            'utf-8'
          )
          const session = JSON.parse(sessionData)

          if (session?.passport?.user?.toLowerCase() === normalizedEmail) {
            sessionIdsToDestroy.push(file.replace('.json', ''))
          }
        } catch {}
      }

      if (sessionIdsToDestroy.length === 0) {
        return
      }

      await Promise.all(
        sessionIdsToDestroy.map(
          sessionId =>
            new Promise<void>(resolve => {
              this.sessionStore?.destroy(sessionId, () => resolve())
            })
        )
      )

      this.logger.info({
        message: `Logged out user by destroying ${sessionIdsToDestroy.length} session(s)`,
        metadata: { email: normalizedEmail }
      })
    } catch (error) {
      this.logger.error({
        message: 'Error logging out user by email',
        metadata: { email: normalizedEmail, error: getExceptionMessage(error) }
      })
    }
  }

  /**
   * Removes all active sessions from the session store.
   * This is useful when the database is down to force all users to re-authenticate.
   * For file-based session stores, this reads session files from the directory and destroys them.
   */
  public async removeAllSessions(): Promise<void> {
    if (!this.sessionStore) {
      this.logger.warn({
        message: 'Cannot remove sessions: session store not initialized'
      })
      return
    }

    try {
      // Read all session files from the session folder
      const sessionFiles = await fs.promises.readdir(CONSTS.MAIN_SESSION_FOLDER)

      // Filter only .json files (session files)
      const sessionJsonFiles = sessionFiles.filter(file =>
        file.endsWith('.json')
      )

      if (sessionJsonFiles.length === 0) {
        this.logger.info({
          message: 'No active sessions to remove'
        })
        return
      }

      // Extract session IDs from filenames (remove .json extension)
      const sessionIds = sessionJsonFiles.map(file => file.replace('.json', ''))

      // Destroy all sessions
      const destroyPromises = sessionIds.map(sessionId => {
        return new Promise<void>((resolveDestroy, rejectDestroy) => {
          if (!this.sessionStore?.destroy) {
            rejectDestroy(
              new Error('Session store destroy method not available')
            )
            return
          }

          this.sessionStore.destroy(sessionId, destroyErr => {
            if (destroyErr) {
              this.logger.error({
                message: 'Error destroying session',
                metadata: {
                  sessionId,
                  error: getExceptionMessage(destroyErr)
                }
              })
              rejectDestroy(destroyErr)
            } else {
              resolveDestroy()
            }
          })
        })
      })

      await Promise.all(destroyPromises)

      this.logger.info({
        message: `Successfully removed ${sessionIds.length} active session(s)`
      })
    } catch (error) {
      this.logger.error({
        message: 'Error removing sessions',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Logs out the current onboarding session and clears onboarding cookie.
   * Always resolves to keep logout idempotent from the client perspective.
   */
  public async logoutOnboardingSession(
    req: Request,
    requestId?: string
  ): Promise<void> {
    await new Promise<void>(resolve => {
      if (typeof req.logout !== 'function') {
        resolve()
        return
      }

      req.logout(err => {
        if (err) {
          this.environment.logger.error({
            message: 'Onboarding logout error',
            requestId,
            metadata: {
              error: getExceptionMessage(err)
            }
          })
        }

        resolve()
      })
    })

    await new Promise<void>(resolve => {
      if (!req.session) {
        resolve()
        return
      }

      req.session.destroy(err => {
        if (err) {
          this.environment.logger.error({
            message: 'Failed to destroy onboarding session',
            requestId,
            metadata: {
              error: getExceptionMessage(err)
            }
          })
        }

        resolve()
      })
    })

    req.res?.clearCookie(CONSTS.ONBOARDING_SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: this.appConfig.nodeEnv !== 'local',
      path: '/'
    })
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Private Implementation
   */

  /**
   * Fetches all groups for a user using Microsoft Graph SDK.
   * Uses the /me/memberOf endpoint with GroupMember.Read.All permission.
   * Returns group display names (not limited to 200 groups).
   */
  private async _fetchAllUserGroups(
    accessToken: string,
    email: string,
    requestId: string
  ): Promise<string[]> {
    try {
      const graphClient = Client.init({
        authProvider: done => done(null, accessToken)
      })

      const response = await graphClient
        .api('/me/memberOf')
        .select('displayName')
        .top(999)
        .get()

      const groups = (response.value || [])
        .map((g: any) => g.displayName)
        .filter((name: string) => name) // Filter out any undefined/null names

      return groups
    } catch (error) {
      this.logger.error({
        message: 'Error fetching user groups from Microsoft Graph API',
        requestId,
        metadata: {
          email,
          error: getExceptionMessage(error)
        }
      })
      // Return empty array on error to prevent authentication failure
      return []
    }
  }

  /**
   * Initializes Passport.js serialization and deserialization logic.
   */
  private _initializePassportSerialization() {
    // Store only the email in the session
    this.environment.passport.serializeUser((user: any, done) => {
      // Extract just the email from the user object
      this.logger.debug({
        message: 'Serializing user session',
        metadata: { user }
      })

      done(null, user.email.toLowerCase())
    })

    // Retrieve user from the stored email
    this.environment.passport.deserializeUser(async (email: string, done) => {
      try {
        this.logger.debug({
          message: 'Deserializing user session',
          metadata: {
            email
          }
        })

        // Retrieve the full user from the database
        // This will throw ServiceUnavailableError if DB is disconnected
        const user = await this.environment.userService.find(
          email.toLowerCase()
        )

        if (!user) {
          this.logger.warn({
            message: 'User not found during session deserialization',
            metadata: {
              email
            }
          })

          // Return null if user doesn't exist in database to invalidate the session
          return done(null, null)
        }

        this.logger.debug({
          message: 'User found during session deserialization',
          metadata: {
            email
          }
        })

        // Return the complete user object
        this.logger.info({
          message: 'User found in database:',
          metadata: JSON.stringify(user)
        })

        done(null, user)
      } catch (error) {
        this.logger.error({
          message: 'Error deserializing user',
          metadata: {
            error: getExceptionMessage(error),
            email
          }
        })

        // Pass the error to done
        done(error)
      }
    })
  }

  /**
   * Returns the session store based on the this.environment.
   * In local this.environment, it uses a file store to persist sessions across restarts.
   */
  private _getSessionStore(sessionFolder: string, ttl?: number): Store {
    const FileStoreSession = FileStore(session)

    // create sessions folder if it doesn't exist only in local env as session folder
    // is a persistent volume in other this.environments
    if (this.appConfig.nodeEnv === 'local') {
      fs.mkdirSync(sessionFolder, { recursive: true })
      this.logger.info(`Created sessions folder: ${sessionFolder}`)

      // Verify the folder exists and is writable
      try {
        fs.accessSync(sessionFolder, fs.constants.W_OK)
        this.logger.info('Sessions folder is writable')
      } catch (error) {
        this.logger.error(`Sessions folder is not writable: ${error}`)
      }
    }

    return new FileStoreSession({
      path: sessionFolder,
      ttl: ttl ?? CONSTS.SESSION_TTL_SECONDS,
      retries: 0,
      reapInterval: CONSTS.SESSION_REAP_INTERVAL_SECONDS
    })
  }

  /**
   * Creates a session middleware with the given store and cookie name.
   */
  private _createSessionMiddleware(store: Store, cookieName: string) {
    return session({
      name: cookieName,
      secret: this.appConfig.session.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      store,
      cookie: {
        secure: this.appConfig.nodeEnv !== 'local',
        httpOnly: true,
        maxAge: CONSTS.COOKIE_MAX_AGE_MILLISECONDS
      }
    })
  }

  /**
   * Determines whether the request should use the onboarding session namespace.
   */
  private _isOnboardingSessionPath(path: string): boolean {
    return ONBOARDING_SESSION_PATH_PREFIXES.some(prefix =>
      path.startsWith(prefix)
    )
  }

  private _shouldSkipSessionDeserialization(path: string): boolean {
    return SESSION_DESERIALIZATION_SKIP_PATH_PREFIXES.some(prefix =>
      path.startsWith(prefix)
    )
  }

  /**
   * Middleware that bypass authentication in development environment
   * by setting a default user if none is authenticated.
   * This is skipped if a Cookie header is present to avoid interfering
   * with session-based authentication.
   */
  private async _developmentUserMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction
  ) {
    try {
      // If user is already authenticated, skip
      if (req.user) {
        return next()
      }

      // If a Cookie is set, skip
      if (req.header('Cookie')) {
        return next()
      }

      // If no default user email is configured, skip
      if (!this.appConfig.dev?.defaultUserEmail) {
        return next()
      }

      const user = await this.environment.userService.find(
        this.appConfig.dev.defaultUserEmail.toLowerCase()
      )

      if (!user) {
        return next()
      }

      // Set the user in the request
      req.user = user

      this.logger.debug({
        message: 'Set default development user for unauthenticated request',
        metadata: { user: req.user }
      })

      return next()
    } catch (err) {
      return next(err)
    }
  }

  /**
   * Creates the Entra strategy from credentials fetched directly from AKV.
   */
  private async _createEntraIdStrategyFromAKV(): Promise<AuthStrategyProvider> {
    return this._buildEntraStrategy(
      await this._getEntraStrategyOptionsFromAKV()
    )
  }

  /**
   * Builds the Entra OIDC strategy provider from the given options.
   * The verify callback is shared by both the env-config and AKV-based paths.
   */
  private _buildEntraStrategy(
    strategyOptions: IOIDCStrategyOptionWithRequest
  ): AuthStrategyProvider {
    return {
      name: 'entra',
      strategy: new this.environment.passportAzureAd.OIDCStrategy(
        strategyOptions,
        async (
          req: Request,
          iss: string,
          sub: string,
          profile: IProfile,
          accessToken: string,
          refreshToken: string,
          done: VerifyCallback
        ) => {
          try {
            if (!profile) {
              return done(new Error('No profile was returned by Azure AD'))
            }

            const email = (
              profile._json?.email || profile._json?.preferred_username
            )?.toLowerCase()
            const displayName =
              profile.displayName || email?.split('@')[0] || 'Unknown User'

            const groups = await this._fetchAllUserGroups(
              accessToken,
              email || 'unknown',
              `entra-auth-${sub}`
            )

            if (!email) {
              return done(new Error('No email was returned by Azure AD'))
            }

            // Check if user exists in our system
            const requestId = `entra-auth-${sub}`
            try {
              const existingUser = await this.environment.userService.find(
                email,
                requestId
              )
              const existingUserRoles = ensureArray(existingUser?.user?.roles)

              // --- Access control checks ---
              const accessError = this._checkAccessControl(
                existingUserRoles,
                email,
                req.ip,
                requestId
              )
              if (accessError) {
                return done(new Error(accessError))
              }

              // --- Signup / activation checks ---
              const activation = await this._resolveActivation(
                existingUser,
                email,
                requestId
              )
              if (activation.error) {
                return done(new Error(activation.error))
              }

              // --- Active existing user check ---
              if (existingUser?.user?.active === false) {
                this.logger.info({
                  message:
                    'Account activation is currently disabled. Please contact your administrator.',
                  requestId,
                  metadata: { email, existingUserActive: false }
                })
                return done(new Error('account_activation_disabled'))
              }

              // --- Group-to-role mapping ---
              const config = await this.environment.authHelperService.getConfig(
                'microsoft',
                requestId
              )
              const assignedRole = this._resolveEntraRole(config, groups)

              // --- Inactive new user ---
              if (!existingUser && !activation.isNewUserActive) {
                await this._provisionInactiveUser(
                  email,
                  displayName,
                  assignedRole,
                  groups,
                  requestId
                )
                return done(new Error('account_activation_disabled'))
              }

              // Check if user has access - block if assigned role is role_no_access
              // Only check for new users, existing users keep their roles
              if (!existingUser && assignedRole === 'role_no_access') {
                this.logger.warn({
                  message: `User ${email} assigned role_no_access - access denied`,
                  requestId,
                  metadata: { userGroups: groups, assignedRole }
                })
                return done(new Error('access_denied'))
              }

              await this._syncUserFromEntra(
                existingUser,
                email,
                displayName,
                activation.isNewUserActive,
                assignedRole,
                groups,
                requestId
              )
            } catch (error) {
              this.logger.error({
                message:
                  'Error creating/finding user during Entra ID authentication',
                requestId,
                metadata: {
                  email,
                  error: getExceptionMessage(error)
                }
              })
              // Continue with authentication even if user creation fails
            }

            return done(null, { email })
          } catch (error) {
            this.logger.error({
              message: 'Error during Entra ID authentication',
              metadata: {
                error: getExceptionMessage(error)
              }
            })
            return done(
              error instanceof Error ? error : new Error(String(error))
            )
          }
        }
      )
    }
  }

  /**
   * Validates role-based access control for the given user / IP / domain.
   * Returns an error code string if access is denied, or `null` if allowed.
   */
  private _checkAccessControl(
    existingUserRoles: string[],
    email: string,
    clientIp: string | undefined,
    requestId: string
  ): string | null {
    const { accessControlService } = this.environment

    if (existingUserRoles.includes('role_no_access')) {
      this.logger.warn({
        message: `Existing user ${email} has role_no_access - access denied`,
        requestId,
        metadata: { userRoles: existingUserRoles }
      })
      return 'access_denied'
    }

    if (!accessControlService.isEmailDomainAllowed(existingUserRoles, email)) {
      this.logger.warn({
        message: 'Access denied: domain not allowed',
        metadata: { email, roles: existingUserRoles }
      })
      return 'Forbidden (email domain)'
    }

    const ip = normalizeClientIp(clientIp)
    if (!accessControlService.isIpAllowed(existingUserRoles, ip)) {
      this.logger.warn({
        message: 'Access denied: IP Address not allowed',
        metadata: { email, roles: existingUserRoles }
      })
      return 'Forbidden (IP Address)'
    }

    return null
  }

  /**
   * Checks signup and activation status for a new user.
   * Returns the activation state and an optional error code.
   */
  private async _resolveActivation(
    existingUser: UserDomain.UserGetResponse | null,
    email: string,
    requestId: string
  ): Promise<{ isNewUserActive: boolean; error: string | null }> {
    if (existingUser) {
      return { isNewUserActive: true, error: null }
    }

    const isSignupAllowed =
      await this.environment.authHelperService.isSignupAllowed(
        'microsoft',
        requestId
      )

    if (!isSignupAllowed) {
      this.logger.warn({
        message: `Signup not allowed for Microsoft auth but new user attempted to sign in: ${email}`,
        requestId
      })
      return { isNewUserActive: false, error: 'microsoft_signup_disabled' }
    }

    const isActivateNewAllowed =
      await this.environment.authHelperService.isActivateNewAllowed(
        'microsoft',
        email,
        requestId
      )

    return {
      isNewUserActive: isActivateNewAllowed,
      error: null
    }
  }

  /**
   * Determines the user's role based on their Entra group memberships.
   */
  private _resolveEntraRole(
    config: LoginDomain.MicrosoftAuthenticationConfig | null,
    userGroups: string[]
  ): z.infer<typeof userRole> {
    type ValidRole = z.infer<typeof userRole>

    const rolePriorities: Record<ValidRole, number> = {
      role_internal: 5,
      role_admin: 4,
      role_contributor: 3,
      role_viewer: 2,
      role_no_access: 1
    }

    const profiles = config?.profiles || []
    const fallbackRole = this._normalizeUserRole(
      config?.default_role_id,
      'role_contributor'
    )

    const matchingProfiles = profiles.filter(profile =>
      userGroups.some(
        group => group.toLowerCase() === profile.group_name.toLowerCase()
      )
    )

    if (matchingProfiles.length === 0) {
      return fallbackRole
    }

    if (matchingProfiles.length === 1) {
      return this._normalizeUserRole(matchingProfiles[0].role_id, fallbackRole)
    }

    const validMatchingRoles = matchingProfiles
      .map(profile => this._normalizeUserRole(profile.role_id, fallbackRole))
      .filter(
        (role: ValidRole, index: number, arr: ValidRole[]) =>
          arr.indexOf(role) === index
      )

    return validMatchingRoles.reduce((highest: ValidRole, role: ValidRole) => {
      const currentPriority = rolePriorities[role] ?? 0
      const highestPriority = rolePriorities[highest] ?? 0
      return currentPriority > highestPriority ? role : highest
    }, validMatchingRoles[0] || fallbackRole)
  }

  /**
   * Creates a placeholder user record when activation is disabled.
   */
  private async _provisionInactiveUser(
    email: string,
    displayName: string,
    assignedRole: z.infer<typeof userRole>,
    groups: string[],
    requestId: string
  ): Promise<void> {
    await this.environment.userService.createOrUpdate(
      {
        user: {
          email: email.toLowerCase(),
          name: displayName,
          active: false,
          createdAt: new Date().toISOString(),
          lastSignIn: new Date().toISOString(),
          authTypes: ['MICROSOFT'],
          roles: [assignedRole],
          groups
        }
      } satisfies UserDomain.UserCreateRequest,
      requestId
    )

    this.logger.info({
      message:
        'Account activation is currently disabled. Please contact your administrator.',
      requestId,
      metadata: { email, newUserActiveStatus: false }
    })
  }

  /**
   * Syncs the Entra-authenticated user to the database: creates or updates
   * the user record, then updates last-login and auth-types metadata.
   */
  private async _syncUserFromEntra(
    existingUser: UserDomain.UserGetResponse | null,
    email: string,
    displayName: string,
    isNewUserActive: boolean,
    assignedRole: z.infer<typeof userRole>,
    groups: string[],
    requestId: string
  ): Promise<void> {
    const existingUserGroups = existingUser?.user.groups || []

    const shouldUpdate =
      !existingUser || !this._areGroupsSame(existingUserGroups, groups)

    if (shouldUpdate) {
      const userRoles = existingUser ? existingUser.user.roles : [assignedRole]

      const userAuthTypes = existingUser?.user.authTypes || ['MICROSOFT']

      await this.environment.userService.createOrUpdate(
        {
          user: {
            email: email.toLowerCase(),
            name: existingUser?.user.name || displayName,
            active: existingUser?.user.active ?? isNewUserActive,
            createdAt: existingUser?.user.createdAt || new Date().toISOString(),
            lastSignIn: new Date().toISOString(),
            authTypes: userAuthTypes,
            roles: userRoles,
            groups
          }
        } satisfies UserDomain.UserCreateRequest,
        requestId
      )
    }

    await updateLastLogin(this.environment, email, {
      requestId,
      authMethod: 'MICROSOFT'
    })
    await updateAuthTypes(this.environment, 'MICROSOFT', email)

    this.logger.info({
      message: existingUser
        ? `User from Entra ID already exists: ${email}`
        : `Created new user from Entra ID login: ${email}`,
      requestId,
      metadata: existingUser ? undefined : { userName: displayName }
    })
  }

  /**
   * Returns true when two string arrays contain the same items,
   * ignoring order and case.
   */
  private _areGroupsSame(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false
    const sortedA = [...a].map(g => g.toLowerCase()).sort()
    const sortedB = [...b].map(g => g.toLowerCase()).sort()
    return sortedA.every((val, index) => val === sortedB[index])
  }

  /**
   * Resolves the Entra OIDC strategy options from AKV for the current request.
   */
  private async _getEntraStrategyOptionsFromAKV(): Promise<IOIDCStrategyOptionWithRequest> {
    const [tenantId, clientId, clientSecret] = await Promise.all([
      this._getRequiredEntraCredential(AkvKey.EntraTenantId),
      this._getRequiredEntraCredential(AkvKey.EntraClientId),
      this._getRequiredEntraCredential(AkvKey.EntraClientSecret)
    ])

    return {
      identityMetadata: `https://login.microsoftonline.com/${tenantId}/v2.0/.well-known/openid-configuration`,
      clientID: clientId,
      clientSecret,
      responseType: 'code',
      responseMode: 'query',
      redirectUrl: this.appConfig.entra.redirectUrl,
      allowHttpForRedirectUrl: this.appConfig.entra.allowHttpForRedirectUrl,
      validateIssuer: this.appConfig.entra.validateIssuer,
      issuer: this.appConfig.entra.issuer,
      passReqToCallback: true,
      scope: this.appConfig.entra.scope
    }
  }

  /**
   * Reads a required Entra credential from AKV without caching it in memory.
   */
  private async _getRequiredEntraCredential(key: AkvKey): Promise<string> {
    const response = await this.environment.dataService.getKeyValue(key)
    const value = response.value?.trim()

    if (!value) {
      throw new Error(`Missing Entra configuration value for ${key}`)
    }

    return value
  }

  private _normalizeUserRole(
    role: unknown,
    fallback: z.infer<typeof userRole>
  ): z.infer<typeof userRole> {
    const parsedRole = userRole.safeParse(role)

    if (!parsedRole.success) {
      return fallback
    }

    return parsedRole.data
  }
}

export default AuthenticationService
