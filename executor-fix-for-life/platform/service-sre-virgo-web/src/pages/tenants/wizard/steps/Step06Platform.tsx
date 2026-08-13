import { useFormContext } from "react-hook-form";
import { useContext } from "react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { SuggestionChips } from "../components/SuggestionChips";
import { AsyncValidationStatus } from "../components/AsyncValidationStatus";
import { useAsyncValidation } from "../hooks/useAsyncValidation";
import { usePlatformIdAutoGen } from "../hooks/usePlatformIdAutoGen";
import { CandidateContext } from "../contexts/CandidateContext";
import { config } from "@/config";

/**
 * Helper to convert Date to ISO date string (YYYY-MM-DD) in local timezone.
 */
function dateToISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function Step06Platform() {
  const { control, setValue } = useFormContext<TenantWizardFormData>();

  // Get candidates from WizardContainer context
  const { candidates, isLoading: isLoadingCandidates } = useContext(CandidateContext);

  // Platform ID auto-generation hook
  const { handlePlatformNameBlur } = usePlatformIdAutoGen();

  // Async validation for platform name (debounced onChange for better UX)
  const platformNameValidation = useAsyncValidation(
    async (value: string, signal: AbortSignal) => {
      const response = await fetch(
        `${config.API_URL}${config.API_VERSION_URL}/tenants/validate-unique`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform_name: value }),
          signal,
        }
      );
      if (!response.ok) throw new Error("Validation failed");
      const data = await response.json();
      return data.platform_name.available;
    },
    { mode: "onChange", debounceMs: 500 }
  );

  // Async validation for platform ID (debounced onChange for better UX)
  const platformIdValidation = useAsyncValidation(
    async (value: string, signal: AbortSignal) => {
      const response = await fetch(
        `${config.API_URL}${config.API_VERSION_URL}/tenants/validate-unique`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform_id: value }),
          signal,
        }
      );
      if (!response.ok) throw new Error("Validation failed");
      const data = await response.json();
      return data.platform_id.available;
    },
    { mode: "onChange", debounceMs: 500 }
  );

  return (
    <div className="space-y-6">
      {/* Platform Name */}
      <FormField
        control={control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Platform Name</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder="Enter platform name"
                className={cn(
                  platformNameValidation.status === "available" &&
                    "border-green-600 dark:border-green-400",
                  platformNameValidation.status === "taken" && "border-destructive",
                  platformNameValidation.status === "checking" &&
                    "border-muted-foreground"
                )}
                onChange={(e) => {
                  field.onChange(e);
                  // Reset status first, then validate (debounced)
                  platformNameValidation.reset();
                  if (e.target.value) {
                    platformNameValidation.validate(e.target.value);
                  }
                }}
                onBlur={() => {
                  field.onBlur();
                  // Auto-generate platform_id from name (if empty and not manually edited)
                  handlePlatformNameBlur();
                }}
              />
            </FormControl>
            <FormMessage />
            {candidates && !isLoadingCandidates && (
              <SuggestionChips
                suggestions={[candidates.platform_name]}
                label="Suggested based on enterprise"
                onSelect={(value) => {
                  setValue("name", value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                  platformNameValidation.validateImmediate(value);
                }}
              />
            )}
            <AsyncValidationStatus
              status={platformNameValidation.status}
              onRetry={() => platformNameValidation.validateImmediate(field.value)}
            />
          </FormItem>
        )}
      />

      {/* Platform ID */}
      <FormField
        control={control}
        name="platform_id"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Platform ID</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder="Enter platform ID"
                className={cn(
                  platformIdValidation.status === "available" &&
                    "border-green-600 dark:border-green-400",
                  platformIdValidation.status === "taken" && "border-destructive",
                  platformIdValidation.status === "checking" &&
                    "border-muted-foreground"
                )}
                onChange={(e) => {
                  field.onChange(e);
                  // Reset status first, then validate (debounced)
                  platformIdValidation.reset();
                  if (e.target.value) {
                    platformIdValidation.validate(e.target.value);
                  }
                }}
                onBlur={field.onBlur}
              />
            </FormControl>
            <FormMessage />
            {candidates && !isLoadingCandidates && (
              <SuggestionChips
                suggestions={[candidates.platform_id]}
                label="Suggested based on enterprise"
                onSelect={(value) => {
                  setValue("platform_id", value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                  platformIdValidation.validateImmediate(value);
                }}
              />
            )}
            <AsyncValidationStatus
              status={platformIdValidation.status}
              onRetry={() => platformIdValidation.validateImmediate(field.value)}
            />
          </FormItem>
        )}
      />

      {/* Description (optional) */}
      <FormField
        control={control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description (Optional)</FormLabel>
            <FormControl>
              <Textarea
                {...field}
                placeholder="Enter description (optional)"
                rows={3}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Expiration Date (optional) */}
      <FormField
        control={control}
        name="expiration_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Expiration Date (Optional)</FormLabel>
            <Popover>
              <PopoverTrigger asChild>
                <FormControl>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !field.value && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {field.value
                      ? format(new Date(field.value), "PPP")
                      : "Select date (optional)"}
                  </Button>
                </FormControl>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={field.value ? new Date(field.value) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      field.onChange(dateToISO(date));
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Hosting Region */}
      <FormField
        control={control}
        name="hosting_region"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Hosting Region</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Select hosting region" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="us-east-1">US East</SelectItem>
                <SelectItem value="us-west-2">US West</SelectItem>
                <SelectItem value="eu-west-1">EU West</SelectItem>
                <SelectItem value="eu-central-1">EU Central</SelectItem>
                <SelectItem value="ap-southeast-1">Asia Pacific</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
