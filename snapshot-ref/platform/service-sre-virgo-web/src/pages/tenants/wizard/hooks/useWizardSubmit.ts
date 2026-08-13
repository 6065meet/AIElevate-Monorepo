import { useState } from "react";
import type React from "react";
import { useCreate } from "@refinedev/core";
import { useNavigate } from "react-router";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { transformWizardPayload } from "../utils/payloadTransform";
import { parseBackendErrors, type FieldError } from "../utils/errorMapping";
import { config } from "@/config";

/**
 * Custom hook for wizard submission via Refine useCreate.
 * Handles payload transformation, error mapping, and success redirect.
 *
 * Accepts form methods directly instead of useFormContext to avoid
 * being called before FormProvider is mounted.
 *
 * @param form - React Hook Form instance
 * @param allowNavigationRef - Ref to bypass navigation guard on successful submit
 */
export function useWizardSubmit(
  form: UseFormReturn<TenantWizardFormData>,
  allowNavigationRef?: React.MutableRefObject<boolean>
) {
  const { mutate } = useCreate({
    successNotification: false,
    errorNotification: false,
  });
  const navigate = useNavigate();
  const { getValues, setError, clearErrors } = form;

  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [nonFieldError, setNonFieldError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  /**
   * Submit deployment request to Azure APIM after tenant creation.
   * Maps hosting_region to Azure region names.
   */
  const submitDeploymentRequest = async (formData: TenantWizardFormData) => {
    const regionMap: Record<string, string> = {
      "us-east-1": "eastus2",
      "us-west-2": "westus2",
      "eu-west-1": "westeurope",
      "eu-central-1": "germanywestcentral",
      "ap-southeast-1": "southeastasia",
    };

    const deploymentPayload = {
      customer: formData.name,
      environment: formData.environment.toLowerCase(),
      location: regionMap[formData.hosting_region] || formData.hosting_region,
      dns_prefix: formData.platform_dns,
      tag: "stable",
      scenario: "fully",
      elasticsearch: "saas",
      tenstorrent: "saas",
      lab: formData.product_type === "lab" ? "true" : "false",
    };

    const response = await fetch(
      `${config.API_URL}${config.API_VERSION_URL}/tenants/deployment-request`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deploymentPayload),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(
        errorData?.detail || `Deployment request failed (${response.status})`
      );
    }

    return response.json();
  };

  const handleSubmit = () => {
    // Clear previous errors
    setFieldErrors([]);
    setNonFieldError(null);
    clearErrors();

    // Get form values and transform to backend payload
    const formData = getValues();
    const payload = transformWizardPayload(formData);

    setIsPending(true);

    // Submit via Refine useCreate
    mutate(
      {
        resource: "tenants/wizard-complete",
        values: payload,
      },
      {
        onSuccess: async (data) => {
          // Check for partial failure (tenant created but license failed)
          const responseData = data.data as {
            tenant_id?: string;
            tenant_created?: boolean;
            license_created?: boolean;
            license_error?: string;
            name?: string;
          };

          if (responseData.license_error) {
            // Partial failure: show warning but still redirect
            setNonFieldError(
              "Tenant created, but license creation failed. Please retry from the tenant detail page."
            );
            toast.warning(
              `Tenant created with warnings. ${responseData.license_error}`,
              { position: "top-right" }
            );
          }

          // Step 2: Submit deployment request
          try {
            await submitDeploymentRequest(formData);
          } catch (deployError) {
            setIsPending(false);
            const errorMsg =
              deployError instanceof Error
                ? deployError.message
                : "Deployment request failed";
            setNonFieldError(
              `Tenant created successfully, but deployment request failed: ${errorMsg}. Please contact the SRE team.`
            );
            toast.error(
              "Deployment request failed. The tenant was created but deployment could not be initiated.",
              { position: "top-right" }
            );
            // Don't redirect - let the user see the error
            return;
          }

          setIsPending(false);

          if (!responseData.license_error) {
            // Full success
            const tenantName = responseData.name || formData.name;
            toast.success(`Tenant ${tenantName} created successfully`, {
              position: "top-right",
            });
          }

          // Bypass navigation guard and redirect to tenant list
          if (allowNavigationRef) {
            allowNavigationRef.current = true;
          }
          navigate("/tenants");
        },
        onError: (error) => {
          setIsPending(false);

          // Parse backend errors
          const { fieldErrors: parsedFieldErrors, nonFieldError: parsedNonFieldError } =
            parseBackendErrors(error);

          // If we have field errors, set them in the form and state
          if (parsedFieldErrors.length > 0) {
            parsedFieldErrors.forEach((fieldError) => {
              setError(fieldError.field as keyof TenantWizardFormData, {
                type: "server",
                message: fieldError.message,
              });
            });
            setFieldErrors(parsedFieldErrors);
          }

          // If we have a non-field error, set it in state
          if (parsedNonFieldError) {
            setNonFieldError(parsedNonFieldError);
          }

          // Show error toast
          toast.error(
            "Failed to create tenant. Please check the errors and try again.",
            {
              position: "top-right",
            }
          );
        },
      }
    );
  };

  return {
    handleSubmit,
    isPending,
    fieldErrors,
    nonFieldError,
    setFieldErrors,
    setNonFieldError,
  };
}
