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
import {
  getExceptionMessage,
  ServiceUnavailableError
} from '@/library-common-resources/errors/exceptions'
import type { userRole } from '@/library-common-resources/schemas/users/entities/user_role'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  updateAuthTypes,
  updateLastLogin
} from '@/src/lib/routes-helper-functions'
import type { MicrosoftEntraConfig } from '@/src/schemas/auth'

// Interface for strategy providers
export interface AuthStrategyProvider {
  name: string
  strategy: Strategy
}

const CONSTS = {
  // Cookie max age in milliseconds
  COOKIE_MAX_AGE_MILLISECONDS: 24 * 60 * 60 * 1000,
  // Session time to live in hours
  SESSION_TTL_HOURS: 24,
  // Folder to store session files (Persistent volume in non-local envs)
  SESSION_FOLDER: './sessions',
  // Session time to live in seconds
  SESSION_TTL_SECONDS: 24 * 60 * 60,
  // Session reap interval in seconds
  SESSION_REAP_INTERVAL_SECONDS: 60 * 60 // 1 hour in seconds
}

/**
 * Manages user authentication using Passport.js with Microsoft Entra ID strategy.
 * Supports session management, user serialization, and development bypass.
 */
export class AuthenticationService extends BaseEnvironment {
  private strategies: Map<string, AuthStrategyProvider> = new Map()
  private sessionStore: Nullable<Store> = null

  /**
   * Registers authentication strategies.
   */
  public registerDefaultStrategies(): this {
    const entraIdStrategy = this._createEntraIdStrategy()
    this.registerStrategy(entraIdStrategy)

    return this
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
    if (this.strategies.size === 0) {
      throw new Error(
        'No authentication strategies registered. Call registerStrategies() first.'
      )
    }

    // Configure session middleware
    const sessionMiddleware = session({
      secret: this.appConfig.session.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      store: this._getSessionStore(),
      cookie: {
        secure: this.appConfig.nodeEnv !== 'local',
        httpOnly: true,
        maxAge: CONSTS.COOKIE_MAX_AGE_MILLISECONDS
      }
    })

    // Store the session store for later use
    this.sessionStore = this._getSessionStore()

    // Apply middleware to parent app
    app.use(sessionMiddleware)
    app.use(flash())
    app.use(this.environment.passport.initialize())
    app.use(this.environment.passport.session())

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
   *
   * @param email - The email of the user to logout.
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
      const sessionFiles = await fs.promises.readdir(CONSTS.SESSION_FOLDER)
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
            `${CONSTS.SESSION_FOLDER}/${file}`,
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
      const sessionFiles = await fs.promises.readdir(CONSTS.SESSION_FOLDER)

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
   * Private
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
        authProvider: (done: (error: any, token: string | null) => void) =>
          done(null, accessToken)
      })

      const response = await graphClient
        .api('/me/memberOf')
        .select('displayName')
        .top(999)
        .get()

      const groups = (response.value || [])
        .map((g: any) => g.displayName)
        .filter((name: string) => name) // Filter out any undefined/null names

      this.logger.info({
        message: `Fetched ${groups.length} groups for user via Microsoft Graph API`,
        requestId,
        metadata: { email, groupCount: groups.length }
      })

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
      // Initialize on first deserialization:
      const isOnPrem = await this.environment.productSetupService.isOnPrem()

      try {
        if (isOnPrem) {
          const isOnboardingCompleted =
            await this.environment.onboardingManager.isOnboardingCompleted()
          if (!isOnboardingCompleted) {
            throw new ServiceUnavailableError(
              'Onboarding or DB Reconnection in progress',
              { status: 'es_connection_lost' }
            )
          }
        }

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
        // Check if this is a DB connectivity error (ServiceUnavailableError)
        if (error instanceof ServiceUnavailableError) {
          // If we're on-prem, provide in-memory admin user for DB reconnection
          if (isOnPrem) {
            // Check if user is the main admin user and if not do not authenticate
            const adminEmail =
              await this.environment.productSetupService.getAdminEmailFromAKV(
                'system'
              )

            if (email.toLowerCase() !== adminEmail.toLowerCase()) {
              this.logger.warn({
                message:
                  'Non-admin user attempted to deserialize session during DB disconnection',
                metadata: {
                  email
                }
              })
              return done(error)
            }

            const user = {
              user: {
                email: email.toLowerCase(),
                roles: ['role_admin'],
                name: email.split('@')[0] || 'On-Prem Admin',
                active: true,
                authTypes: ['MAGICLINK'],
                createdAt: new Date().toISOString(),
                lastSignIn: new Date().toISOString()
              }
            }

            this.logger.debug({
              message: 'Using in-memory admin user due to DB disconnection',
              metadata: { email }
            })

            return done(null, user)
          }
        }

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
  private _getSessionStore(): Store {
    const FileStoreSession = FileStore(session)

    // create sessions folder if it doesn't exist only in local env as session folder
    // is a persistent volume in other this.environments
    if (this.appConfig.nodeEnv === 'local') {
      fs.mkdirSync(CONSTS.SESSION_FOLDER, { recursive: true })
      this.logger.info(`Created sessions folder: ${CONSTS.SESSION_FOLDER}`)

      // Verify the folder exists and is writable
      try {
        fs.accessSync(CONSTS.SESSION_FOLDER, fs.constants.W_OK)
        this.logger.info('Sessions folder is writable')
      } catch (error) {
        this.logger.error(`Sessions folder is not writable: ${error}`)
      }
    }

    return new FileStoreSession({
      path: CONSTS.SESSION_FOLDER,
      ttl: CONSTS.SESSION_TTL_SECONDS,
      retries: 0,
      reapInterval: CONSTS.SESSION_REAP_INTERVAL_SECONDS
    })
  }

  /**
   * Middleware that bypass authentication in development this.environment
   * by setting a default user if none is authenticated.
   * This is skipped if a Cookie header is present to avoid interfering
   * with session-based authentication.
   */
  private async _developmentUserMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      // If user is already authenticated, skip
      if (req.user) {
        next()
        return
      }

      // If a Cookie is set, skip
      if (req.header('Cookie')) {
        next()
        return
      }

      // If no default user email is configured, skip
      if (!this.appConfig.dev?.defaultUserEmail) {
        next()
        return
      }

      const user = await this.environment.userService.find(
        this.appConfig.dev.defaultUserEmail.toLowerCase()
      )

      if (!user) {
        next()
        return
      }

      // Set the user in the request
      req.user = user as Express.User

      this.logger.debug({
        message: 'Set default development user for unauthenticated request',
        metadata: { user: req.user }
      })
    } catch (err) {
      next(err)
    }

    next()
  }

  /**
   * Creates and returns the Microsoft Entra ID authentication strategy.
   */
  private _createEntraIdStrategy(): AuthStrategyProvider {
    // Create a properly typed strategy options object
    const strategyOptions: IOIDCStrategyOptionWithRequest = {
      identityMetadata: this.appConfig.entra.identityMetadata,
      clientID: this.appConfig.entra.clientID,
      clientSecret: this.appConfig.entra.clientSecret,
      responseType: 'code', // Explicitly set to a valid value
      responseMode: 'query',
      redirectUrl: this.appConfig.entra.redirectUrl,
      allowHttpForRedirectUrl: this.appConfig.entra.allowHttpForRedirectUrl,
      validateIssuer: this.appConfig.entra.validateIssuer,
      issuer: this.appConfig.entra.issuer,
      passReqToCallback: true,
      scope: this.appConfig.entra.scope
    }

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

              // Check if existing user has role_no_access - deny access immediately
              if (existingUser?.user?.roles?.includes('role_no_access')) {
                this.logger.warn({
                  message: `Existing user ${email} has role_no_access - access denied`,
                  requestId,
                  metadata: { userRoles: existingUser.user.roles }
                })
                return done(new Error('access_denied'))
              }

              // Check if the email domain is allowed
              if (
                !this.environment.accessControlService.isEmailDomainAllowed(
                  email
                ) &&
                !existingUser?.user.roles?.includes('role_admin')
              ) {
                this.environment.logger.warn({
                  message: 'Access denied: domain not allowed',
                  metadata: {
                    email: email,
                    roles: existingUser?.user.roles
                  }
                })
                return done(new Error('Forbidden (email domain)'))
              }

              // Check if the ip Address is allowed
              let clientIp = req.ip || ''

              if (this.appConfig.nodeEnv === 'local' && clientIp === '::1') {
                clientIp = '127.0.0.1'
              }

              if (
                !this.environment.accessControlService.isIpAllowed(clientIp) &&
                !existingUser?.user.roles.includes('role_admin')
              ) {
                this.environment.logger.warn({
                  message: 'Access denied: IP Address not allowed',
                  metadata: {
                    email: email,
                    roles: existingUser?.user.roles
                  }
                })
                return done(new Error('Forbidden (IP Address)'))
              }

              // If user doesn't exist, check if signup is allowed
              let active_status = true
              if (!existingUser) {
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
                  return done(new Error('microsoft_signup_disabled'))
                }

                // User doesn't exist, check if activate is allowed
                const isActivateNewAllowed =
                  await this.environment.authHelperService.isActivateNewAllowed(
                    'microsoft',
                    email,
                    requestId
                  )
                if (!isActivateNewAllowed) {
                  active_status = false
                }
              }

              // Check if account is inactive (existing user deactivated OR new user activation disabled)
              if (
                (existingUser && existingUser?.user?.active === false) ||
                (!existingUser && active_status === false)
              ) {
                this.logger.info({
                  message:
                    'Account activation is currently disabled. Please contact your administrator.',
                  requestId,
                  metadata: {
                    email,
                    isExistingUser: !!existingUser,
                    existingUserActive: existingUser?.user.active,
                    newUserActiveStatus: active_status
                  }
                })
                return done(new Error('account_activation_disabled'))
              }

              // Get Entra configuration with group-to-role mappings
              const config =
                (await this.environment.authHelperService.getConfig(
                  'microsoft',
                  requestId
                )) as MicrosoftEntraConfig

              // Use the imported userRole type instead of defining locally
              type ValidRole = z.infer<typeof userRole>

              // Helper function to determine role priority (highest to lowest)
              const getRolePriority = (role: ValidRole): number => {
                const rolePriorities: Record<ValidRole, number> = {
                  role_internal: 5,
                  role_admin: 4,
                  role_contributor: 3,
                  role_viewer: 2,
                  role_no_access: 1
                }
                return rolePriorities[role]
              }

              // Helper function to determine user's role based on group membership
              const determineUserRole = (userGroups: string[]): ValidRole => {
                const profiles = config?.profiles || []
                const defaultRoleId = (config?.default_role_id ||
                  'role_contributor') as ValidRole

                // Find all matching profiles for user's groups (case-insensitive)
                const matchingProfiles = profiles.filter(profile =>
                  userGroups.some(
                    group =>
                      group.toLowerCase() === profile.group_name.toLowerCase()
                  )
                )

                // If user is not in any configured groups, assign default role
                if (matchingProfiles.length === 0) {
                  return defaultRoleId
                }

                // If user is in exactly one group, assign that group's role
                if (matchingProfiles.length === 1) {
                  return matchingProfiles[0].role_id as ValidRole
                }

                // If user is in multiple groups, assign the highest priority role
                const validMatchingProfiles = matchingProfiles.map(profile => ({
                  ...profile,
                  role_id: profile.role_id as ValidRole
                }))

                return validMatchingProfiles.reduce((highestRole, profile) => {
                  const currentPriority = getRolePriority(profile.role_id)
                  const highestPriority = getRolePriority(highestRole)
                  return currentPriority > highestPriority
                    ? profile.role_id
                    : highestRole
                }, validMatchingProfiles[0].role_id)
              }

              // Determine user's role based on their Entra groups
              const assignedRole = determineUserRole(groups)
              const existingUserGroups = existingUser?.user.groups || []
              // Use current Entra groups only (don't merge with existing groups)
              const currentGroups = groups

              // Function to check if two arrays have same items (ignoring order and case)
              const areGroupsSame = (a: string[], b: string[]): boolean => {
                if (a.length !== b.length) return false
                const sortedA = [...a].map(g => g.toLowerCase()).sort()
                const sortedB = [...b].map(g => g.toLowerCase()).sort()
                return sortedA.every((val, index) => val === sortedB[index])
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

              // Check if user needs to be updated (new user or groups changed)
              const shouldUpdate =
                !existingUser ||
                !areGroupsSame(existingUserGroups, currentGroups)

              if (shouldUpdate) {
                // For new users, assign the role based on groups
                // For existing users, keep their existing roles
                const userRoles = existingUser
                  ? existingUser.user.roles
                  : [assignedRole]

                // For existing users, keep existing authTypes (updateAuthTypes will append MICROSOFT)
                // For new users, start with ['MICROSOFT']
                const userAuthTypes = existingUser?.user.authTypes || [
                  'MICROSOFT'
                ]

                const userData = {
                  user: {
                    email: email.toLowerCase(),
                    name: existingUser?.user.name || displayName,
                    active: existingUser?.user.active ?? active_status,
                    createdAt:
                      existingUser?.user.createdAt || new Date().toISOString(),
                    lastSignIn: new Date().toISOString(),
                    authTypes: userAuthTypes,
                    roles: userRoles,
                    groups: currentGroups
                  }
                } satisfies UserDomain.UserCreateRequest

                await this.environment.userService.createOrUpdate(
                  userData,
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
            } catch (error) {
              this.logger.error({
                message:
                  'Error creating/finding user during Entra ID authentication',
                requestId,
                metadata: {
                  email,
                  error: error instanceof Error ? error.message : String(error)
                }
              })
              // Continue with authentication even if user creation fails
            }

            return done(null, { email })
          } catch (error) {
            this.logger.error({
              message: 'Error during Entra ID authentication',
              metadata: {
                error: error instanceof Error ? error.message : String(error)
              }
            })
            return done(error as Error)
          }
        }
      )
    }
  }
}

export default AuthenticationService
