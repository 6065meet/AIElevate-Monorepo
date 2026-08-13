import { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for onboarding-related API operations
 * Provides methods for managing user onboarding steps and progress
 */
export default class OnboardingRestService extends RestServiceBase {
  /**
   * Retrieves the current onboarding steps and their completion status
   */
  async getOnboardingSteps(): Promise<OnboardingDomain.OnboardingWizardGetResponse> {
    return this.get({
      endpoint: Endpoint.ONBOARDING_STEPS,
      responseSchema:
        OnboardingDomain.validators.OnboardingWizardGetResponseSchema
    })
  }

  /**
   * Saves the updated onboarding steps data
   */
  async saveWizard(
    data: OnboardingDomain.OnboardingWizardUpdateRequest
  ): Promise<void> {
    return this.put({
      endpoint: Endpoint.ONBOARDING_STEPS,
      request: data,
      requestSchema:
        OnboardingDomain.validators.OnboardingWizardUpdateRequestSchema
    })
  }

  /**
   * Invites users by sending invitation emails
   */
  async inviteUsers(
    data: OnboardingDomain.InviteUsersRequest
  ): Promise<OnboardingDomain.InviteUsersResponse> {
    return this.post({
      endpoint: Endpoint.ONBOARDING_INVITE_USERS,
      request: data,
      requestSchema: OnboardingDomain.validators.InviteUsersRequestSchema,
      responseSchema: OnboardingDomain.validators.InviteUsersResponseSchema
    })
  }

  /**
   * Revokes a magic link token
   */
  async magicLinkRevoke(
    data: OnboardingDomain.MagicLinkRequest
  ): Promise<OnboardingDomain.OnboardingMagicLinkResponse> {
    return this.post({
      endpoint: Endpoint.ONBOARDING_MAGIC_LINK_REVOKE,
      request: data,
      requestSchema: OnboardingDomain.validators.MagicLinkRequestSchema,
      responseSchema:
        OnboardingDomain.validators.OnboardingMagicLinkResponseSchema
    })
  }
}
