import { useFormContext } from "react-hook-form";
import { useEffect, useContext } from "react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SuggestionChips } from "../components/SuggestionChips";
import { AsyncValidationStatus } from "../components/AsyncValidationStatus";
import { useAsyncValidation } from "../hooks/useAsyncValidation";
import { CandidateContext } from "../contexts/CandidateContext";
import { config } from "@/config";

export function Step07Dns() {
  const { control, setValue, setError, clearErrors } =
    useFormContext<TenantWizardFormData>();

  // Get candidates from WizardContainer context
  const { candidates, isLoading: isLoadingCandidates } = useContext(CandidateContext);

  // Async validation for DNS prefix with debounced onChange
  const dnsValidation = useAsyncValidation(
    async (value: string, signal: AbortSignal) => {
      const response = await fetch(
        `${config.API_URL}${config.API_VERSION_URL}/dns/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dns_prefix: value }),
          signal,
        }
      );

      if (!response.ok) {
        // Handle 422 validation errors
        if (response.status === 422) {
          const errorData = await response.json();
          let message = "Invalid DNS format";
          if (Array.isArray(errorData.detail)) {
            message = errorData.detail[0]?.msg || message;
          } else if (typeof errorData.detail === "string") {
            message = errorData.detail;
          }
          throw new Error(message);
        }
        throw new Error("Validation failed");
      }

      const data = await response.json();
      return data.available;
    },
    { mode: "onChange", debounceMs: 500 }
  );

  // Set/clear form errors based on DNS validation status to gate advancement
  useEffect(() => {
    const status = dnsValidation.status;

    if (status === "taken" || status === "error") {
      setError("platform_dns", {
        type: "manual",
        message: "DNS unavailable",
      });
    } else if (status === "available") {
      clearErrors("platform_dns");
    }
    // "checking" and "idle" don't set errors — AsyncValidationStatus
    // shows the spinner/pending indicator without a red error border.
  }, [dnsValidation.status, setError, clearErrors]);

  return (
    <div className="space-y-6">
      {/* DNS Prefix */}
      <FormField
        control={control}
        name="platform_dns"
        render={({ field }) => (
          <FormItem>
            <FormLabel>DNS Prefix</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder="Enter DNS prefix"
                className={cn(
                  dnsValidation.status === "available" &&
                    "border-green-600 dark:border-green-400",
                  dnsValidation.status === "taken" && "border-destructive",
                  dnsValidation.status === "checking" && "border-muted-foreground"
                )}
                onChange={(e) => {
                  field.onChange(e);
                  // Reset status first to clear any previous validation state
                  dnsValidation.reset();
                  // Then validate if there's a value (debounced)
                  if (e.target.value) {
                    dnsValidation.validate(e.target.value);
                  }
                }}
              />
            </FormControl>
            <FormMessage />
            {candidates && !isLoadingCandidates && (
              <SuggestionChips
                suggestions={[candidates.dns_prefix]}
                label="Suggested based on enterprise"
                onSelect={(value) => {
                  dnsValidation.reset();
                  setValue("platform_dns", value, { shouldDirty: true });
                  dnsValidation.validateImmediate(value);
                }}
              />
            )}
            {field.value && (
              <p className="text-sm text-muted-foreground">
                {field.value}.ailevate.com
              </p>
            )}
            <AsyncValidationStatus
              status={dnsValidation.status}
              errorMessage={
                dnsValidation.status === "taken"
                  ? "This name is already in use. Try adding a suffix like '-dev' or '-2'"
                  : undefined
              }
              onRetry={() => dnsValidation.validateImmediate(field.value)}
            />
          </FormItem>
        )}
      />
    </div>
  );
}
