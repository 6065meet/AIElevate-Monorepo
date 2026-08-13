import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { isDefined } from '@/src/lib/isDefined'

export class OrganizationService extends BaseEnvironment {
  /**
   * Return documents from the organizations index.
   */
  async getOrganizationList(): Promise<OrganizationDomain.OrganizationList> {
    const result = await this.environment.dataService.getDocuments(
      this.appConfig.indices.organization
    )

    return OrganizationDomain.validators.OrganizationListSchema.parse(result)
  }

  /**
   * Retrieve all organization IDs if none are provided.
   */
  async validateOrgId(orgIds: unknown): Promise<string[]> {
    const isEmptyArray = Array.isArray(orgIds) && orgIds.length === 0

    if (orgIds == null || isEmptyArray) {
      const results = await this.getOrganizationList()
      return results.docs.map(org => org.id).filter(isDefined)
    }

    if (!Array.isArray(orgIds)) {
      throw new ValidationError('org_ids must be an array')
    }

    return orgIds.map(org_id => String(org_id))
  }
}
