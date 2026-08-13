import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";

/**
 * License creation input for the backend
 */
interface LicenseCreateInput {
  product_id: string;
  volume: number;
  start_date: string;
  end_date: string;
}

/**
 * Backend WizardCompleteRequest schema
 */
export interface WizardCompleteRequest {
  name: string;
  platform_id: string;
  platform_dns: string | null;
  description: string | null;
  environment: string;
  tenant_type: string;
  enterprise_id: string | null;
  virgo_user_owner_user_id: string | null;
  customer_contact_tenant_admin_contact_id: string | null;
  hosting_region?: string;
  license: LicenseCreateInput;
}

/**
 * Transform flat wizard form data to nested backend WizardCompleteRequest schema.
 *
 * @param formData - Flat form data from React Hook Form
 * @returns Backend-compatible payload with nested license object
 */
export function transformWizardPayload(
  formData: TenantWizardFormData
): WizardCompleteRequest {
  return {
    name: formData.name,
    platform_id: formData.platform_id,
    platform_dns: formData.platform_dns || null,
    description: formData.description || null,
    environment: formData.environment,
    tenant_type: formData.tenant_type,
    enterprise_id: formData.enterprise_id || null,
    virgo_user_owner_user_id: formData.virgo_user_owner_user_id || null,
    customer_contact_tenant_admin_contact_id:
      formData.customer_contact_tenant_admin_contact_id || null,
    hosting_region: formData.hosting_region || undefined,
    license: {
      product_id: formData.product, // product enum value IS the product identifier
      volume: formData.license_volume,
      start_date: formData.license_start_date,
      end_date: formData.license_end_date,
    },
  };
}
