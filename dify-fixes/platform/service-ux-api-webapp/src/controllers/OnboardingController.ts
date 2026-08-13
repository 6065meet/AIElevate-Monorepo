import type { Request } from 'express'
import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class OnboardingController extends BaseEnvironment {
  async getOnboardingSteps(
    userId?: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingWizardGetResponse> {
    return await this.environment.onboardingManager.getOnboardingSteps(
      userId,
      requestId
    )
  }

  async saveOnboardingSteps(
    body: OnboardingDomain.OnboardingWizardUpdateRequest,
    userId?: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingWizardUpdateResponse> {
    return await this.environment.onboardingManager.saveOnboardingSteps(
      body,
      userId,
      requestId
    )
  }

  async inviteUsers(
    body: OnboardingDomain.InviteUsersRequest,
    userId?: string,
    requestId?: string
  ): Promise<OnboardingDomain.InviteUsersResponse> {
    return await this.environment.onboardingManager.inviteUsers(
      body,
      userId,
      requestId
    )
  }

  async magicLinkGrantAccess(
    body: OnboardingDomain.MagicLinkRequest,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    return await this.environment.onboardingManager.magicLinkGrantAccess(
      body,
      requestId
    )
  }

  async magicLinkVerify(
    req: Request,
    token: string,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkURL> {
    return await this.environment.onboardingManager.magicLinkVerify(
      req,
      token,
      requestId
    )
  }

  async magicLinkRevoke(
    req: Request,
    body: OnboardingDomain.MagicLinkRequest,
    requestId?: string
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    return await this.environment.onboardingManager.magicLinkRevoke(
      req,
      body,
      requestId
    )
  }
}
