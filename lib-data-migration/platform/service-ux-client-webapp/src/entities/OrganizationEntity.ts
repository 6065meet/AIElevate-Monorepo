import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'

// biome-ignore lint/complexity/noStaticOnlyClass: Remove this when we have more than just static methods
export class OrganizationEntity {
  /**
   * Ensure the value is a valid OrganizationDomain.OrganizationStatus.
   */
  static ensureOrganizationStatus(
    value: unknown
  ): OrganizationDomain.OrganizationStatus {
    const result =
      OrganizationDomain.validators.OrganizationStatusSchema.safeParse(value)
    return result.success ? result.data : 'unknown'
  }
}
