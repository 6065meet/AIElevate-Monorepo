import { tenantWizardSchema } from "./tenantWizardSchema";

/**
 * Per-step validation schemas using .pick() from the full schema.
 * These schemas are used for step-level validation gating in Plan 02.
 */

export const step1Schema = tenantWizardSchema.pick({ product: true });

export const step2Schema = tenantWizardSchema.pick({ product_type: true });

export const step3Schema = tenantWizardSchema.pick({ tenant_type: true });

export const step4Schema = tenantWizardSchema.pick({ environment: true });

export const step5Schema = tenantWizardSchema.pick({
  enterprise_id: true,
  customer_contact_tenant_admin_contact_id: true,
  virgo_user_owner_user_id: true,
});

export const step6Schema = tenantWizardSchema.pick({
  name: true,
  platform_id: true,
  description: true,
  expiration_date: true,
  hosting_region: true,
});

export const step7Schema = tenantWizardSchema.pick({ platform_dns: true });

export const step8Schema = tenantWizardSchema.pick({
  license_volume: true,
  license_start_date: true,
  license_end_date: true,
});

// Step 9 (Review) has no fields to validate
export const step9Schema = tenantWizardSchema.pick({});

/**
 * Array of step schemas indexed by step number (1-based).
 * Index 0 is unused for clarity.
 */
export const stepSchemas = [
  null, // Index 0 unused
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
  step7Schema,
  step8Schema,
  step9Schema,
];

/**
 * Returns the field names for a given step.
 * These are the dot-notation field paths passed to RHF trigger() for validation.
 *
 * @param stepNumber - Step number (1-9)
 * @returns Array of field names for the step
 */
export function getStepFieldNames(stepNumber: number): string[] {
  switch (stepNumber) {
    case 1:
      return ["product"];
    case 2:
      return ["product_type"];
    case 3:
      return ["tenant_type"];
    case 4:
      return ["environment"];
    case 5:
      return [
        "enterprise_id",
        "customer_contact_tenant_admin_contact_id",
        "virgo_user_owner_user_id",
      ];
    case 6:
      return ["name", "platform_id", "hosting_region"];
    case 7:
      return ["platform_dns"];
    case 8:
      return ["license_volume", "license_start_date", "license_end_date"];
    case 9:
      return []; // Review step has no fields to validate
    default:
      return [];
  }
}
