import { z } from "zod";

/**
 * Full Zod schema for the 9-step tenant wizard.
 * Fields are organized by step for clarity.
 *
 * NOTE: These are placeholder schemas. Field names and validation rules
 * will be refined in Phase 6 when real step UI is implemented.
 */
export const tenantWizardSchema = z.object({
  // Step 1: Product selection
  product: z.enum(["revenue_recovery", "agent_builder"], {
    required_error: "Product selection is required",
  }),

  // Step 2: Product Type
  product_type: z.enum(["regular", "lab"], {
    required_error: "Product type is required",
  }),

  // Step 3: Tenant Type
  tenant_type: z.enum(["Customer", "Partner", "Internal"], {
    required_error: "Tenant type is required",
  }),

  // Step 4: Environment
  environment: z.enum(["Production", "Development", "Testing", "Staging"], {
    required_error: "Environment is required",
  }),

  // Step 5: Enterprise & Contacts
  enterprise_id: z.string().min(1, "Enterprise is required"),
  customer_contact_tenant_admin_contact_id: z
    .string()
    .min(1, "Customer contact is required"),
  virgo_user_owner_user_id: z.string().min(1, "Ailevate owner is required"),

  // Step 6: Platform Details
  name: z
    .string()
    .min(1, "Tenant name is required")
    .min(3, "Name must be at least 3 characters"),
  platform_id: z.string().min(1, "Platform ID is required"),
  description: z.string().optional(),
  expiration_date: z.string().optional(),
  hosting_region: z.string().min(1, "Hosting region is required"),

  // Step 7: DNS Configuration
  platform_dns: z.string().min(1, "Platform DNS is required"),

  // Step 8: License
  license_volume: z.coerce.number().min(1, "License volume must be at least 1"),
  license_start_date: z.string().min(1, "License start date is required"),
  license_end_date: z.string().min(1, "License end date is required"),

  // Step 9: Review (no additional fields - validation only)
});

/**
 * TypeScript type inferred from the schema
 */
export type TenantWizardFormData = z.infer<typeof tenantWizardSchema>;

/**
 * Helper to get today's date as ISO string (YYYY-MM-DD)
 */
function getTodayISO(): string {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(today.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Helper to get date 6 months from today as ISO string (YYYY-MM-DD)
 */
function getSixMonthsFromTodayISO(): string {
  const today = new Date();
  const sixMonthsLater = new Date(today.setMonth(today.getMonth() + 6));
  const y = sixMonthsLater.getFullYear();
  const m = String(sixMonthsLater.getMonth() + 1).padStart(2, "0");
  const d = String(sixMonthsLater.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Default values for form initialization.
 * Empty strings for required fields allow validation to catch missing values.
 */
export const tenantWizardDefaultValues: TenantWizardFormData = {
  // Step 1
  product: "" as any, // Empty triggers validation error

  // Step 2
  product_type: "" as any,

  // Step 3
  tenant_type: "" as any,

  // Step 4
  environment: "" as any,

  // Step 5
  enterprise_id: "",
  customer_contact_tenant_admin_contact_id: "",
  virgo_user_owner_user_id: "",

  // Step 6
  name: "",
  platform_id: "",
  description: "",
  expiration_date: "",
  hosting_region: "",

  // Step 7
  platform_dns: "",

  // Step 8
  license_volume: 1, // Default to 1
  license_start_date: getTodayISO(), // Default to today
  license_end_date: getSixMonthsFromTodayISO(), // Default to today + 6 months
};
