import { useUpdate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as React from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Info } from "lucide-react";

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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const enterpriseEditSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters"),
  crm_external_ref: z.string().url("Must be a valid URL").optional().or(z.literal("")),
});

type EnterpriseEditValues = z.infer<typeof enterpriseEditSchema>;

type EnterpriseEditSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enterprise: any;
  contactCount?: number;
};

export function EnterpriseEditSheet({
  open,
  onOpenChange,
  enterprise,
  contactCount = 0,
}: EnterpriseEditSheetProps) {
  const form = useForm<EnterpriseEditValues>({
    resolver: zodResolver(enterpriseEditSchema),
    mode: "onBlur",
    defaultValues: enterprise
      ? {
          name: enterprise.name || "",
          crm_external_ref: enterprise.crm_external_ref || "",
        }
      : {
          name: "",
          crm_external_ref: "",
        },
  });

  // Reset form when enterprise data loads async (navigating to /enterprises/edit/:id)
  React.useEffect(() => {
    if (enterprise) {
      form.reset({
        name: enterprise.name || "",
        crm_external_ref: enterprise.crm_external_ref || "",
      });
    }
  }, [enterprise, form]);

  const { mutate: updateEnterprise, mutation: updateMutation } = useUpdate();

  const isLoading = updateMutation.isPending;

  const onSubmit = (data: EnterpriseEditValues) => {
    updateEnterprise(
      {
        resource: "customers/enterprises",
        id: enterprise.id,
        values: {
          name: data.name,
          crm_external_ref: data.crm_external_ref || undefined,
        },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: () => {
          toast.success("Enterprise updated successfully", {
            position: "top-right",
          });
          onOpenChange(false);
        },
        onError: (error) => {
          // Check for 409 conflict
          if (
            error &&
            typeof error === "object" &&
            "statusCode" in error &&
            (error as any).statusCode === 409
          ) {
            form.setError("name", {
              type: "manual",
              message: "An enterprise with this name already exists",
            });
          } else {
            toast.error(error?.message || "Failed to update enterprise", {
              position: "top-right",
            });
          }
        },
      }
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Edit Enterprise</SheetTitle>
          <SheetDescription>Update the enterprise information below</SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4">
            {/* Enterprise Details Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Enterprise Details
              </h3>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter enterprise name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="crm_external_ref"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CRM Reference</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="url"
                        placeholder="https://crm.example.com/..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Contacts Section (Read-only) */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Contacts</h3>
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <p>
                  This enterprise has {contactCount} contact
                  {contactCount !== 1 ? "s" : ""}. Manage contacts on the enterprise
                  detail page.
                </p>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.clearErrors();
                  onOpenChange(false);
                }}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Updating..." : "Update Enterprise"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
