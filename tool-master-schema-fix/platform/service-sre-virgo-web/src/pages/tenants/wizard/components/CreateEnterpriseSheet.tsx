import { useCreate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFormContext } from "react-hook-form";
import { z } from "zod";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { config } from "@/config";
import { useAsyncValidation } from "../hooks/useAsyncValidation";
import { AsyncValidationStatus } from "./AsyncValidationStatus";

const enterpriseSchema = z.object({
  name: z.string().min(1, "Name is required"),
});

type EnterpriseFormValues = z.infer<typeof enterpriseSchema>;

type CreateEnterpriseSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnterpriseCreated?: (enterpriseId: string) => void;
};

export function CreateEnterpriseSheet({
  open,
  onOpenChange,
  onEnterpriseCreated,
}: CreateEnterpriseSheetProps) {
  // Access wizard form context to auto-select created enterprise (optional - may not exist if called from contact sheet)
  const wizardForm = useFormContext<TenantWizardFormData>();

  // Separate form for sheet fields
  const sheetForm = useForm<EnterpriseFormValues>({
    resolver: zodResolver(enterpriseSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
    },
  });

  // Async validation for enterprise name uniqueness
  const enterpriseNameValidation = useAsyncValidation(
    async (value: string, signal: AbortSignal) => {
      const params = new URLSearchParams({
        name: `eq:${value}`,
        page: "1",
        page_size: "1",
      });
      const response = await fetch(
        `${config.API_URL}${config.API_VERSION_URL}/customers/enterprises?${params.toString()}`,
        { signal }
      );
      if (!response.ok) throw new Error("Validation failed");
      const data = await response.json();
      return data.total === 0;
    },
    { mode: "onChange", debounceMs: 500 }
  );

  const { mutate: createEnterprise, mutation } = useCreate();

  const onSubmit = (data: EnterpriseFormValues) => {
    createEnterprise(
      {
        resource: "customers/enterprises",
        values: data,
      },
      {
        onSuccess: (response) => {
          const enterpriseId = String(response.data.id);

          // If callback provided (e.g., from contact sheet), call it
          if (onEnterpriseCreated) {
            onEnterpriseCreated(enterpriseId);
          } else {
            // Otherwise, update wizard form directly
            wizardForm.setValue("enterprise_id", enterpriseId, {
              shouldDirty: true,
            });
            // Clear contact since enterprise changed
            wizardForm.setValue("customer_contact_tenant_admin_contact_id", "", {
              shouldDirty: true,
            });
          }

          // Close sheet
          onOpenChange(false);
          // Reset sheet form with default values to clear validation state
          sheetForm.reset({
            name: "",
          });
          enterpriseNameValidation.reset();
          // Refine automatically shows success notification
        },
      }
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Create New Enterprise</SheetTitle>
          <SheetDescription>
            Fill in the details to create a new enterprise
          </SheetDescription>
        </SheetHeader>

        <Form {...sheetForm}>
          <form onSubmit={sheetForm.handleSubmit(onSubmit)} className="space-y-6 px-4">
            <div className="space-y-4">
              <FormField
                control={sheetForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Enter enterprise name"
                        className={cn(
                          enterpriseNameValidation.status === "available" &&
                            "border-green-600 dark:border-green-400",
                          enterpriseNameValidation.status === "taken" &&
                            "border-destructive",
                          enterpriseNameValidation.status === "checking" &&
                            "border-muted-foreground"
                        )}
                        onChange={(e) => {
                          field.onChange(e);
                          enterpriseNameValidation.reset();
                          if (e.target.value) {
                            enterpriseNameValidation.validate(e.target.value);
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                    <AsyncValidationStatus
                      status={enterpriseNameValidation.status}
                      errorMessage="An enterprise with this name already exists."
                      onRetry={() =>
                        enterpriseNameValidation.validateImmediate(field.value)
                      }
                    />
                  </FormItem>
                )}
              />
            </div>

            <SheetFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  sheetForm.clearErrors();
                  onOpenChange(false);
                }}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Creating..." : "Create Enterprise"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
