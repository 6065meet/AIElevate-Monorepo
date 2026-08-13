/**
 * Field error structure for error summary display
 */
export interface FieldError {
  field: string; // Form field path (for setError)
  label: string; // Human-readable field label
  message: string; // Error message from backend
  step: number; // Wizard step number
}

/**
 * Map backend field names to wizard step numbers
 */
export const FIELD_TO_STEP_MAP: Record<string, number> = {
  product: 1,
  product_type: 2,
  tenant_type: 3,
  environment: 4,
  enterprise_id: 5,
  customer_contact_tenant_admin_contact_id: 5,
  virgo_user_owner_user_id: 5,
  name: 6,
  platform_id: 6,
  description: 6,
  hosting_region: 6,
  expiration_date: 6,
  platform_dns: 7,
  "license.volume": 8,
  "license.start_date": 8,
  "license.end_date": 8,
  "license.product_id": 1,
};

/**
 * Map backend field names to React Hook Form field paths
 */
export const BACKEND_TO_FORM_MAP: Record<string, string> = {
  name: "name",
  platform_id: "platform_id",
  platform_dns: "platform_dns",
  description: "description",
  enterprise_id: "enterprise_id",
  tenant_type: "tenant_type",
  environment: "environment",
  hosting_region: "hosting_region",
  expiration_date: "expiration_date",
  customer_contact_tenant_admin_contact_id: "customer_contact_tenant_admin_contact_id",
  virgo_user_owner_user_id: "virgo_user_owner_user_id",
  product_type: "product_type",
  product: "product",
  "license.volume": "license_volume",
  "license.start_date": "license_start_date",
  "license.end_date": "license_end_date",
  "license.product_id": "product",
};

/**
 * Human-readable labels for form fields (used in error summary)
 */
export const FIELD_LABELS: Record<string, string> = {
  name: "Platform Name",
  platform_id: "Platform ID",
  platform_dns: "Platform DNS",
  description: "Description",
  enterprise_id: "Enterprise",
  tenant_type: "Tenant Type",
  environment: "Environment",
  hosting_region: "Hosting Region",
  expiration_date: "Expiration Date",
  customer_contact_tenant_admin_contact_id: "Customer Contact",
  virgo_user_owner_user_id: "Ailevate Owner",
  product_type: "Product Type",
  product: "Product",
  license_volume: "License Volume",
  license_start_date: "License Start Date",
  license_end_date: "License End Date",
};

/**
 * Parse backend error response into structured field errors and non-field errors.
 *
 * @param error - Error object from Refine useCreate onError callback
 * @returns Object with fieldErrors array and nonFieldError string
 */
export function parseBackendErrors(error: unknown): {
  fieldErrors: FieldError[];
  nonFieldError: string | null;
} {
  const fieldErrors: FieldError[] = [];
  let nonFieldError: string | null = null;

  // Handle null/undefined error
  if (!error) {
    return { fieldErrors, nonFieldError: "An unknown error occurred" };
  }

  // Handle string error
  if (typeof error === "string") {
    return { fieldErrors, nonFieldError: error };
  }

  // Handle object with errors property (Pydantic validation errors from FastAPI)
  if (typeof error === "object" && error !== null) {
    const errorObj = error as Record<string, unknown>;

    // Check for errors property (could be object or array)
    if ("errors" in errorObj && errorObj.errors) {
      const errors = errorObj.errors;

      // Handle Pydantic validation error array: [{type, loc, msg, input}, ...]
      if (Array.isArray(errors)) {
        errors.forEach((err) => {
          if (typeof err === "object" && err !== null) {
            const errObj = err as Record<string, unknown>;
            const loc = errObj.loc as string[] | undefined;
            const msg = errObj.msg as string | undefined;

            // Extract field name from loc array (e.g., ["body", "name"] -> "name")
            const backendField = loc && loc.length > 1 ? loc.slice(1).join(".") : null;

            if (backendField && msg) {
              const formField = BACKEND_TO_FORM_MAP[backendField];
              const step = FIELD_TO_STEP_MAP[backendField];
              const label = FIELD_LABELS[formField] || backendField;

              if (formField && step) {
                fieldErrors.push({
                  field: formField,
                  label,
                  message: msg,
                  step,
                });
              } else if (import.meta.env.DEV) {
                console.warn(
                  `Unmapped backend field: ${backendField}. Add to BACKEND_TO_FORM_MAP and FIELD_TO_STEP_MAP.`
                );
              }
            }
          }
        });
      }
      // Handle errors as object: { field_name: "error message", ... }
      else if (typeof errors === "object" && errors !== null) {
        Object.entries(errors).forEach(([backendField, message]) => {
          const formField = BACKEND_TO_FORM_MAP[backendField];
          const step = FIELD_TO_STEP_MAP[backendField];
          const label = FIELD_LABELS[formField] || backendField;

          if (formField && step && typeof message === "string") {
            fieldErrors.push({
              field: formField,
              label,
              message,
              step,
            });
          } else if (import.meta.env.DEV) {
            console.warn(
              `Unmapped backend field: ${backendField}. Add to BACKEND_TO_FORM_MAP and FIELD_TO_STEP_MAP.`
            );
          }
        });
      }
    }

    // If no field errors found, extract general error message
    if (fieldErrors.length === 0) {
      // Check for message property
      if ("message" in errorObj && typeof errorObj.message === "string") {
        nonFieldError = errorObj.message;
      }
      // Check for detail property (FastAPI HTTPException)
      else if ("detail" in errorObj && typeof errorObj.detail === "string") {
        nonFieldError = errorObj.detail;
      }
      // Fallback
      else {
        nonFieldError = "An error occurred while submitting the form";
      }
    }
  }

  return { fieldErrors, nonFieldError };
}
