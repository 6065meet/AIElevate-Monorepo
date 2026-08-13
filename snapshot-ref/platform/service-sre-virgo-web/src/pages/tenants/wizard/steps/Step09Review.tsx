import { useFormContext, useWatch } from "react-hook-form";
import { useOne } from "@refinedev/core";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { Accordion } from "@/components/ui/accordion";
import { ReviewSection } from "../components/ReviewSection";
import { FieldDisplay } from "../components/FieldDisplay";
import { ComputedValues } from "../components/ComputedValues";
import { ErrorSummary, NonFieldError } from "../components/ErrorSummary";
import type { FieldError } from "../utils/errorMapping";

interface Step09ReviewProps {
  onEditSection: (step: number) => void;
  fieldErrors?: FieldError[];
  nonFieldError?: string | null;
  onNavigateToField?: (step: number, field: string) => void;
  onRetry?: () => void;
  onDismissFieldErrors?: () => void;
  onDismissNonFieldError?: () => void;
}

export function Step09Review({
  onEditSection,
  fieldErrors = [],
  nonFieldError = null,
  onNavigateToField = () => {},
  onRetry = () => {},
  onDismissFieldErrors = () => {},
  onDismissNonFieldError = () => {},
}: Step09ReviewProps) {
  const { control } = useFormContext<TenantWizardFormData>();

  // Watch all form values reactively
  const formData = useWatch({ control });

  // Resolve names for GUIDs in the Organization section
  const { result: enterpriseResult } = useOne({
    resource: "customers/enterprises",
    id: formData.enterprise_id || "",
    queryOptions: { enabled: !!formData.enterprise_id },
  });
  const { result: contactResult } = useOne({
    resource: "customers/contacts",
    id: formData.customer_contact_tenant_admin_contact_id || "",
    queryOptions: { enabled: !!formData.customer_contact_tenant_admin_contact_id },
  });
  const { result: ownerResult } = useOne({
    resource: "users",
    id: formData.virgo_user_owner_user_id || "",
    queryOptions: { enabled: !!formData.virgo_user_owner_user_id },
  });

  const enterpriseName = (enterpriseResult as any)?.name || formData.enterprise_id;
  const contactName = contactResult
    ? `${(contactResult as any).first_name || ""} ${(contactResult as any).last_name || ""}`.trim() ||
      (contactResult as any).email ||
      formData.customer_contact_tenant_admin_contact_id
    : formData.customer_contact_tenant_admin_contact_id;
  const ownerName = (ownerResult as any)?.name || formData.virgo_user_owner_user_id;

  // Map product enum to display label
  const productDisplay =
    formData.product === "revenue_recovery" ? "Revenue Recovery" : "Agent Builder";

  // Map product_type enum to display label
  const productTypeDisplay = formData.product_type === "regular" ? "Regular" : "Lab";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Review Your Tenant</h2>
        <p className="text-muted-foreground mt-1">
          Review all details before creating the tenant
        </p>
      </div>

      {/* Error displays */}
      {nonFieldError && (
        <NonFieldError
          error={nonFieldError}
          onRetry={onRetry}
          onDismiss={onDismissNonFieldError}
        />
      )}
      {fieldErrors.length > 0 && (
        <ErrorSummary
          errors={fieldErrors}
          onNavigateToField={onNavigateToField}
          onDismiss={onDismissFieldErrors}
        />
      )}

      <Accordion
        type="multiple"
        defaultValue={[
          "identity",
          "organization",
          "infrastructure",
          "licensing",
          "computed",
        ]}
        className="space-y-4"
      >
        {/* Section 1: Tenant Identity */}
        <ReviewSection
          value="identity"
          title="Tenant Identity"
          onEdit={() => onEditSection(1)}
        >
          <FieldDisplay label="Product" value={productDisplay} />
          <FieldDisplay label="Product Type" value={productTypeDisplay} />
          <FieldDisplay label="Tenant Type" value={formData.tenant_type} />
          <FieldDisplay label="Environment" value={formData.environment} />
        </ReviewSection>

        {/* Section 2: Organization */}
        <ReviewSection
          value="organization"
          title="Organization"
          onEdit={() => onEditSection(5)}
        >
          <FieldDisplay label="Enterprise" value={enterpriseName} />
          <FieldDisplay label="Contact" value={contactName} />
          <FieldDisplay label="Ailevate Owner" value={ownerName} />
        </ReviewSection>

        {/* Section 3: Infrastructure */}
        <ReviewSection
          value="infrastructure"
          title="Infrastructure"
          onEdit={() => onEditSection(6)}
        >
          <FieldDisplay label="Platform Name" value={formData.name} />
          <FieldDisplay label="Platform ID" value={formData.platform_id} />
          <FieldDisplay label="Description" value={formData.description} />
          <FieldDisplay label="DNS Prefix" value={formData.platform_dns} />
          <FieldDisplay label="Hosting Region" value={formData.hosting_region} />
          <FieldDisplay label="Expiration Date" value={formData.expiration_date} />
        </ReviewSection>

        {/* Section 4: Licensing */}
        <ReviewSection
          value="licensing"
          title="Licensing"
          onEdit={() => onEditSection(8)}
        >
          <FieldDisplay label="License Volume" value={formData.license_volume} />
          <FieldDisplay label="Start Date" value={formData.license_start_date} />
          <FieldDisplay label="End Date" value={formData.license_end_date} />
        </ReviewSection>

        {/* Section 5: Computed Configuration */}
        <ComputedValues isLoading={false} />
      </Accordion>
    </div>
  );
}
