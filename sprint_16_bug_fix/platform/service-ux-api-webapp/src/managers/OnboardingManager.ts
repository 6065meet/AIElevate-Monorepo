import type { Request } from 'express'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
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
    const completed = await this.isOnboardingCompleted(undefined, requestId)

    if (completed) {
      throw new ValidationError('onboarding_completed')
    }

    // Validate request body using Zod schema
    const { email } = body

    // Used for email token
    const expiryTime = 86400 // 24 hours
    const emailSubject = 'Setup Revenue Recovery'

    // Generate unique user identifier
    const jti = uuidv4()

    // Create the JWT token for onboarding
    const token = jwt.sign(
      {
        email,
        jti,
        type: 'onboarding-magic-link'
      },
      appConfig.session.secret,
      { expiresIn: expiryTime }
    )

    // Create the onboarding magic link URL
    const magicLink = `${appConfig.appBaseUrl}/onboarding/magic-link/verify?token=${token}`

    const expiresAt = Date.now() + expiryTime * 1000

    // Store the token data in the magic link service store
    this.environment.magicLinkService.storeToken(jti, email, expiresAt)

    // Send the onboarding email
    await sendOnboardingEmail(email, magicLink, emailSubject)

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
    const completed = await this.isOnboardingCompleted(undefined, requestId)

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
    let userResult: { status: string; email?: string; error?: string }

    try {
      const normalizedEmail = email.toLowerCase().trim()

      // Check if user already exists
      const existingUser = await this.environment.userService.find(
        normalizedEmail,
        requestId
      )

      if (existingUser) {
        logger.info('Existing user found for onboarding', {
          metadata: { email: normalizedEmail, requestId }
        })

        userResult = {
          status: 'success',
          email: normalizedEmail
        }
      } else {
        // Create new user for onboarding (bypass signup restrictions)
        logger.info('Creating new user for onboarding', {
          metadata: { email: normalizedEmail, requestId }
        })

        const userName = normalizedEmail.split('@')[0]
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

        // Create the user
        await this.environment.userService.create_update(userData, requestId)

        logger.info('Successfully created new onboarding user', {
          metadata: {
            email: normalizedEmail,
            requestId,
            userName,
            defaultRole: 'role_admin'
          }
        })

        userResult = {
          status: 'success',
          email: normalizedEmail
        }
      }
    } catch (error) {
      logger.error('Failed to create/get user for onboarding', {
        metadata: {
          email,
          requestId,
          error: getExceptionMessage(error)
        }
      })
      return `${appConfig.clientWebappRedirectUrl}?error=user_creation_failed`
    }

    // Log in the user with onboarding session flag
    const authReq = req as RequestWithAuth

    // Create user object that matches what passport serializeUser expects (user.email)
    const passportUser = {
      email: userResult.email,
      user: {
        email: userResult.email || '',
        name: userResult.email?.split('@')[0] || '',
        active: true,
        roles: ['role_admin'],
        groups: []
      }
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
                metadata: { email: passportUser.user.email, requestId }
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
        metadata: { email, requestId, userEmail: userResult.email }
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

    return {
      success: true,
      message: 'Onboarding session revoked successfully'
    }
  }
}
