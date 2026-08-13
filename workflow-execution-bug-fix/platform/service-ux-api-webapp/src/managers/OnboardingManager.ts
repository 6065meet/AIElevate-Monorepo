import type { Request } from 'express'
import jwt from 'jsonwebtoken'
import {
  ForbiddenError,
  getExceptionMessage,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { Nullable } from '@/library-common-resources/types/helpers'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { appConfig } from '@/src/config'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { RequestWithAuth } from '@/src/types/auth'
import { logger } from '../lib/logger'
import { sendInviteEmail, sendOnboardingEmail } from '../lib/sendGrid'

export class OnboardingManager extends BaseEnvironment {
  private readonly INDEX_NAME = 'onboarding_steps'
  private readonly DOCUMENT_ID = 'onboarding-steps'
  private readonly ADMIN_EMAIL_KEY = 'admin_email'

  /**
   * Get onboarding steps for a user
   */
  async getOnboardingSteps(
    userId: string | undefined,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingWizardGetResponse> {
    const response = await this.environment.dataService.getDocument(
      this.INDEX_NAME,
      this.DOCUMENT_ID,
      requestId,
      userId
    )

    // Extract the actual document from the DataService response structure
    const document = response?.properties

    if (!document) {
      throw new Error('Onboarding steps document not found')
    }

    return OnboardingDomain.validators.OnboardingWizardSchema.parse(document)
  }

  /**
   * Save onboarding steps for a user
   */
  async saveOnboardingSteps(
    onboardingSteps: OnboardingDomain.OnboardingWizardUpdateRequest,
    userId?: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingWizardUpdateResponse> {
    await this.environment.dataService.create_update_Document(
      this.INDEX_NAME,
      this.DOCUMENT_ID,
      onboardingSteps,
      requestId,
      userId
    )

    return this.getOnboardingSteps(userId, requestId)
  }

  /**
   * Send invite emails to users
   */
  async inviteUsers(
    inviteData: OnboardingDomain.InviteUsersRequest,
    userId?: string,
    requestId?: string
  ): Promise<OnboardingDomain.InviteUsersResponse> {
    await sendInviteEmail(
      this.environment,
      inviteData.emails,
      inviteData.subject,
      inviteData.message
    )

    return {
      success: true,
      message: `Successfully sent invitations to ${inviteData.emails.length} user(s)`
    }
  }

  /**
   * Check if onboarding process is completed
   */
  async isOnboardingCompleted(
    userId?: string,
    requestId?: string
  ): Promise<boolean> {
    const isBootstrapCompleted =
      await this.environment.productSetupService.isBootstrapCompleted()

    if (!isBootstrapCompleted) {
      return false
    }

    const steps = await this.getOnboardingSteps(userId, requestId)
    return steps.completed
  }

  /**
   * Generate and send onboarding magic link email
   */
  async magicLinkGrantAccess(
    body: OnboardingDomain.MagicLinkRequest,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    // Check if onboarding process is completed
    let completed = false
    try {
      completed = await this.isOnboardingCompleted(undefined, requestId)
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        logger.info(
          'Database unavailable, allow admin to continue flow to reconnect',
          {
            metadata: { requestId }
          }
        )
        completed = false
      } else {
        // Re-throw other errors
        throw error
      }
    }

    if (completed) {
      throw new ValidationError('onboarding_completed')
    }

    // Validate request body using Zod schema
    const { email } = body
    const normalizedEmail = email.toLowerCase().trim()
    const userName = normalizedEmail.split('@')[0]

    // Check if bootstrap is completed
    const isBootstrapCompleted =
      await this.environment.productSetupService.isBootstrapCompleted()

    if (!isBootstrapCompleted) {
      // Bootstrap not completed - send email as usual
      return await this.sendOnboardingMagicLink(normalizedEmail, requestId)
    }

    // Bootstrap is completed - need to check user status and admin rules
    try {
      // Check if user exists in DB
      const existingUser = await this.environment.userService.find(
        normalizedEmail,
        requestId
      )

      if (existingUser) {
        // User exists - check if they are admin
        const userRoles = existingUser.user?.roles || []
        if (userRoles.includes('role_admin')) {
          // User exists and is admin - send email as usual
          return await this.sendOnboardingMagicLink(normalizedEmail, requestId)
        } else {
          // User exists but is not admin - reject
          // Get admin email from AKV
          let adminEmail = 'unknown'
          try {
            const akvResponse = await this.environment.dataService.getKeyValue(
              this.ADMIN_EMAIL_KEY,
              requestId
            )
            adminEmail = akvResponse.value
          } catch (error) {
            logger.warn('Failed to retrieve admin email from AKV', {
              metadata: { requestId, error: getExceptionMessage(error) }
            })
          }

          throw new ForbiddenError(
            'User exists but does not have admin privileges',
            {
              status:
                CommonDomain.validators.RouteErrorStatusSchema.enum
                  .onboarding_in_progress,
              meta: {
                admin_email: adminEmail
              }
            }
          )
        }
      }

      // User doesn't exist - check if they should be the first user
      const allUsersResponse =
        await this.environment.userManager.getAllAccounts(requestId)
      const allUsers = allUsersResponse.accounts

      if (!allUsers || allUsers.length === 0) {
        // First user - create admin user and send email
        const userData: UserDomain.UserCreateRequest = {
          user: {
            email: normalizedEmail,
            name: userName,
            active: true,
            createdAt: new Date().toISOString(),
            lastSignIn: new Date().toISOString(),
            authTypes: ['MAGICLINK'] as const,
            roles: ['role_admin'],
            groups: []
          }
        }

        await this.environment.userService.create_update(userData, requestId)

        // Store admin email in AKV
        await this.environment.dataService.setKeyValue(
          this.ADMIN_EMAIL_KEY,
          normalizedEmail,
          requestId
        )

        logger.info('Created first admin user for onboarding', {
          metadata: { email: normalizedEmail, requestId }
        })

        return await this.sendOnboardingMagicLink(normalizedEmail, requestId)
      }

      // Not the first user - check admin users' last sign-in times
      const adminUsers = allUsers.filter(
        (user: UserDomain.UserAccountsGetResponse['accounts'][0]) =>
          user.roles?.includes('role_admin')
      )

      // Check if any admin has signed in within the last 72 hours
      const now = new Date()
      const seventyTwoHoursAgo = new Date(now.getTime() - 72 * 60 * 60 * 1000)

      const recentlyActiveAdmin = adminUsers.some(
        (user: UserDomain.UserAccountsGetResponse['accounts'][0]) => {
          if (!user.lastSignIn) return false
          const lastSignIn = new Date(user.lastSignIn)
          return lastSignIn > seventyTwoHoursAgo
        }
      )

      if (recentlyActiveAdmin) {
        // An admin has signed in within 72 hours - reject
        // Get admin email from AKV
        let adminEmail = 'unknown'
        try {
          const akvResponse = await this.environment.dataService.getKeyValue(
            this.ADMIN_EMAIL_KEY,
            requestId
          )
          adminEmail = akvResponse.value
        } catch (error) {
          logger.warn('Failed to retrieve admin email from AKV', {
            metadata: { requestId, error: getExceptionMessage(error) }
          })
        }

        logger.warn(
          'Onboarding email rejected - admin user active within 72 hours',
          {
            metadata: { email: normalizedEmail, requestId, adminEmail }
          }
        )
        throw new ForbiddenError(
          'Onboarding in progress - admin user has been active within the last 72 hours',
          {
            status:
              CommonDomain.validators.RouteErrorStatusSchema.enum
                .onboarding_in_progress,
            meta: {
              admin_email: adminEmail
            }
          }
        )
      }

      // All admins have been inactive for more than 72 hours - create new admin user
      const userData: UserDomain.UserCreateRequest = {
        user: {
          email: normalizedEmail,
          name: userName,
          active: true,
          createdAt: new Date().toISOString(),
          lastSignIn: new Date().toISOString(),
          authTypes: ['MAGICLINK'] as const,
          roles: ['role_admin'],
          groups: []
        }
      }

      await this.environment.userService.create_update(userData, requestId)

      // Store admin email in AKV
      await this.environment.dataService.setKeyValue(
        this.ADMIN_EMAIL_KEY,
        normalizedEmail,
        requestId
      )

      logger.info(
        'Created new admin user (all existing admins inactive > 72h) for onboarding',
        {
          metadata: {
            email: normalizedEmail,
            requestId,
            adminCount: adminUsers.length
          }
        }
      )

      return await this.sendOnboardingMagicLink(normalizedEmail, requestId)
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error // Re-throw validation errors as-is
      }

      logger.error('Failed to process onboarding magic link request', {
        metadata: {
          email: normalizedEmail,
          requestId,
          error: getExceptionMessage(error)
        }
      })

      throw error
    }
  }

  /**
   * Helper method to send the actual onboarding magic link email
   */
  private async sendOnboardingMagicLink(
    email: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    // Create magic link
    const { magicLink, emailSubject } =
      await this.environment.magicLinkService.generateMagicLink(
        email,
        'system',
        {
          expiryTimeOverride: 86400,
          emailSubjectOverride: 'Setup Revenue Recovery',
          useStaticEmailConfiguration: true
        }
      )

    // Send the onboarding email
    await sendOnboardingEmail(this.environment, email, magicLink, emailSubject)

    logger.info('Onboarding magic link sent successfully', {
      metadata: { email, requestId }
    })

    return {
      success: true,
      message: 'Onboarding magic link sent successfully'
    }
  }

  /**
   * Verify onboarding magic link token and log in the user
   * If user does not exist, create a new user with admin role
   * Redirect to client application with appropriate status
   */
  async magicLinkVerify(
    req: Request,
    token: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkURL> {
    // Check if onboarding process is completed
    let completed = false
    try {
      completed = await this.isOnboardingCompleted(undefined, requestId)
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        logger.info(
          'Database unavailable, allow admin to continue flow to reconnect',
          {
            metadata: { requestId }
          }
        )
        completed = false
      } else {
        // Re-throw other errors
        throw error
      }
    }

    if (completed) {
      logger.warn('Onboarding already completed, redirecting to client', {
        metadata: { requestId }
      })
      return `${appConfig.clientWebappRedirectUrl}?error=onboarding_completed`
    }

    let email: string

    // Verify the onboarding magic link token
    let verificationResult: { email: string } | null = null

    try {
      const payload = jwt.verify(token, appConfig.session.secret) as {
        email: string
        jti: string
        type: string
      }

      if (payload.type !== 'onboarding-magic-link') {
        logger.error('Invalid token type for onboarding', {
          metadata: { type: payload.type, requestId }
        })
        return `${appConfig.clientWebappRedirectUrl}?error=invalid_token`
      }

      const rec = this.environment.magicLinkService.getToken(payload.jti)

      if (!rec) {
        logger.warn('Onboarding magic link already used or expired', {
          metadata: { jti: payload.jti, requestId }
        })
        return `${appConfig.clientWebappRedirectUrl}`
      }

      // Remove the token from store (one-time use)
      this.environment.magicLinkService.deleteToken(payload.jti)

      verificationResult = { email: payload.email }
    } catch (err) {
      const errorMessage = getExceptionMessage(err)
      logger.error('Failed to verify onboarding magic link token', {
        metadata: { error: errorMessage, requestId }
      })
      return `${appConfig.clientWebappRedirectUrl}?error=invalid_token`
    }

    email = verificationResult.email

    // Create or get user from email (onboarding-specific logic that bypasses signup restrictions)
    const getUserEmail = async (): Promise<Nullable<string>> => {
      const normalizedEmail = email.toLowerCase().trim()

      const isBootstrapCompleted =
        await this.environment.productSetupService.isBootstrapCompleted()

      const isDBConnected =
        await this.environment.productSetupService.isDBConnected()
      if (!isBootstrapCompleted || !isDBConnected) {
        // Bootstrap not completed, use user from memory, not elasticsearch
        return normalizedEmail
      }

      try {
        // get existing user
        const existingUser = await this.environment.userService.find(
          normalizedEmail,
          requestId
        )

        if (!existingUser) {
          return `${appConfig.clientWebappRedirectUrl}?error=user_retrieval_failed`
        }

        logger.info('Existing user found for onboarding', {
          metadata: { email: normalizedEmail, requestId }
        })

        return normalizedEmail
      } catch (error) {
        logger.error('Failed to create/get user for onboarding', {
          metadata: {
            email,
            requestId,
            error: getExceptionMessage(error)
          }
        })

        return null
      }
    }

    const userEmail = await getUserEmail()

    if (!userEmail) {
      return `${appConfig.clientWebappRedirectUrl}?error=user_creation_failed`
    }

    // Log in the user with onboarding session flag
    const authReq = req as RequestWithAuth

    // Create user object that matches what passport serializeUser expects (user.email)
    const passportUser = {
      email: userEmail
    }

    try {
      // Promise required since we are returning redirect URL
      let redirectUrl: string | undefined

      await new Promise<void>((resolve, reject) => {
        authReq.login(passportUser, err => {
          if (err) return reject(err)

          if (!authReq.session) {
            logger.error(
              'Session missing after passport login during onboarding',
              {
                metadata: { email: passportUser.email, requestId }
              }
            )
            // Set redirect url to session unavailable error and resolve promise
            redirectUrl = `${appConfig.clientWebappRedirectUrl}?error=session_unavailable`
            return resolve()
          }

          // Mark onboarding
          authReq.session.isOnboardingSession = true
          // 30 days
          authReq.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000

          authReq.session.save(saveErr => {
            if (saveErr) return reject(saveErr)
            resolve()
          })
        })
      })

      logger.info('User successfully authenticated via onboarding magic link', {
        metadata: { email, requestId, userEmail }
      })

      return redirectUrl || `${appConfig.clientWebappRedirectUrl}`
    } catch (error) {
      logger.error('Failed to log in user for onboarding', {
        metadata: {
          email,
          requestId,
          error: getExceptionMessage(error),
          passportUser
        }
      })

      return `${appConfig.clientWebappRedirectUrl}?error=login_failed`
    }
  }

  /**
   * Revoke onboarding magic link session if the user is logged in with an onboarding session
   */
  async magicLinkRevoke(
    req: Request,
    body: OnboardingDomain.MagicLinkRequest,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    const { email } = body
    const authReq = req as RequestWithAuth

    if (!authReq.isAuthenticated() || authReq.user?.user?.email !== email) {
      logger.info(
        'No active onboarding session found for user during revoke request',
        { metadata: { email, requestId } }
      )
      throw new NotFoundError('No active onboarding session found for user')
    }
    // If this is the current user with an onboarding session, log them out
    if (authReq.session.isOnboardingSession) {
      await new Promise<void>((resolve, reject) => {
        authReq.logout(err => {
          if (err) {
            logger.error('magicLinkRevoke: logout failed', {
              metadata: { email, requestId, error: getExceptionMessage(err) }
            })
            return reject(err)
          }
          resolve()
        })
      })

      await new Promise<void>((resolve, reject) => {
        authReq.session.destroy(err => {
          if (err) {
            logger.error('magicLinkRevoke: session destroy failed', {
              metadata: { email, requestId, error: getExceptionMessage(err) }
            })
            return reject(err)
          }
          resolve()
        })
      })
    }
    logger.info('Onboarding session revoked successfully', {
      metadata: { email, requestId }
    })

    this.environment.magicLinkService.deleteLastEmailSentFile()

    logger.info('Reconnection email cooldown reset', {
      metadata: { email, requestId }
    })

    return {
      success: true,
      message: 'Onboarding session revoked successfully'
    }
  }
}
