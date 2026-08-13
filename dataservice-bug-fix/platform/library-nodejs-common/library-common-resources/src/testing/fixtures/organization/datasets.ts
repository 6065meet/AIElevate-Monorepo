import { OrganizationDomain } from '../../../validators/domains/Organization'
import { createFixtures } from '../../utils'

/**
 * Dataset for organization documents.
 */
export const organizationDatasets = {
  default: createFixtures(OrganizationDomain.validators.OrganizationSchema)
}
