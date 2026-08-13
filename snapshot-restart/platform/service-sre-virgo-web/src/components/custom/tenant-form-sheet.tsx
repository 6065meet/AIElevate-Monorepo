import { useCreate, useSelect, useUpdate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

const tenantSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(3, "Name must be at least 3 characters"),
  platform_id: z.string().min(1, "Platform ID is required"),
  platform_dns: z.string().optional().nullable(),
  description: z.string().optional(),
  tenant_type: z.enum(["Customer", "Partner", "Internal"], {
    required_error: "Tenant type is required",
  }),
  status: z.enum(
    [
      "Requested",
      "Under Construction",
      "Active",
      "Inactive",
      "Expired",
      "Deleted",
      "Under Maintenance",
    ],
    { required_error: "Status is required" }
  ),
  environment: z.enum(["Production", "Development", "Testing", "Staging"], {
    required_error: "Environment is required",
  }),
  expiration_date: z.string().optional(),
  salesforce_opportunity: z.string().optional(),
  enterprise_id: z.string().optional(),
  virgo_user_owner_user_id: z.string().optional(),
  customer_contact_tenant_admin_contact_id: z.string().optional(),
});

type TenantFormValues = z.infer<typeof tenantSchema>;

type TenantFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant?: any;
  onSuccess?: () => void;
};

export function TenantFormSheet({
  open,
  onOpenChange,
  tenant,
  onSuccess,
}: TenantFormSheetProps) {
  const isEditMode = !!tenant;

  const form = useForm<TenantFormValues>({
    resolver: zodResolver(tenantSchema),
    mode: "onBlur",
    defaultValues: tenant
      ? {
          name: tenant.name || "",
          platform_id: tenant.platform_id || "",
          platform_dns: tenant.platform_dns || "",
          description: tenant.description || "",
          tenant_type: tenant.tenant_type || "Customer",
          status: tenant.status || "Requested",
          environment: tenant.environment || "Production",
          expiration_date: tenant.expiration_date
            ? tenant.expiration_date.split("T")[0]
            : "",
          salesforce_opportunity: tenant.salesforce_opportunity || "",
          enterprise_id: tenant.enterprise_id || "",
          virgo_user_owner_user_id: tenant.virgo_user_owner_user_id || "",
          customer_contact_tenant_admin_contact_id:
            tenant.customer_contact_tenant_admin_contact_id || "",
        }
      : {
          name: "",
          platform_id: "",
          platform_dns: "",
          description: "",
          tenant_type: "Customer",
          status: "Requested",
          environment: "Production",
          expiration_date: "",
          salesforce_opportunity: "",
          enterprise_id: "",
          virgo_user_owner_user_id: "",
          customer_contact_tenant_admin_contact_id: "",
        },
  });

  // Reset form when tenant data loads async (e.g. navigating to /tenants/edit/:id)
  React.useEffect(() => {
    if (tenant) {
      form.reset({
        name: tenant.name || "",
        platform_id: tenant.platform_id || "",
        platform_dns: tenant.platform_dns || "",
        description: tenant.description || "",
        tenant_type: tenant.tenant_type || "Customer",
        status: tenant.status || "Requested",
        environment: tenant.environment || "Production",
        expiration_date: tenant.expiration_date
          ? tenant.expiration_date.split("T")[0]
          : "",
        salesforce_opportunity: tenant.salesforce_opportunity || "",
        enterprise_id: tenant.enterprise_id || "",
        virgo_user_owner_user_id: tenant.virgo_user_owner_user_id || "",
        customer_contact_tenant_admin_contact_id:
          tenant.customer_contact_tenant_admin_contact_id || "",
      });
    }
  }, [tenant, form]);

  const { mutate: createTenant, mutation: createMutation } = useCreate();
  const { mutate: updateTenant, mutation: updateMutation } = useUpdate();

  const isLoading = createMutation.isPending || updateMutation.isPending;

  const { options: users } = useSelect({
    resource: "users",
    optionLabel: "name",
    optionValue: "id",
    pagination: { pageSize: 50 },
  });

  const { options: customerContacts } = useSelect({
    resource: "customers/contacts",
    optionLabel: "email",
    optionValue: "id",
  });

  const { options: customerEnterprises } = useSelect({
    resource: "customers/enterprises",
    optionLabel: "name",
    optionValue: "id",
  });

  const onSubmit = (data: TenantFormValues) => {
    const payload = {
      ...data,
      platform_dns: data.platform_dns || null,
      expiration_date: data.expiration_date
        ? new Date(data.expiration_date).toISOString()
        : null,
    };

    if (isEditMode) {
      updateTenant(
        {
          resource: "tenants",
          id: tenant.id,
          values: payload,
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: () => {
            toast.success("Tenant updated successfully", {
              position: "top-right",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to update tenant", {
              position: "top-right",
            });
          },
        }
      );
    } else {
      createTenant(
        {
          resource: "tenants",
          values: payload,
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: () => {
            toast.success("Tenant created successfully", {
              position: "top-right",
            });
            onOpenChange(false);
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to create tenant", {
              position: "top-right",
            });
          },
        }
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEditMode ? "Edit Tenant" : "Create New Tenant"}</SheetTitle>
          <SheetDescription>
            {isEditMode
              ? "Update the tenant information below"
              : "Fill in the details to create a new tenant"}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4">
            {/* General Information Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                General Information
              </h3>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter tenant name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="platform_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Platform ID</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter platform ID" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="platform_dns"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Platform DNS (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value || ""}
                        placeholder="Enter platform DNS"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Enter description" rows={3} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Configuration Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Configuration</h3>

              <FormField
                control={form.control}
                name="tenant_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tenant Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select tenant type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Customer">Customer</SelectItem>
                        <SelectItem value="Partner">Partner</SelectItem>
                        <SelectItem value="Internal">Internal</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Requested">Requested</SelectItem>
                        <SelectItem value="Under Construction">
                          Under Construction
                        </SelectItem>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                        <SelectItem value="Expired">Expired</SelectItem>
                        <SelectItem value="Deleted">Deleted</SelectItem>
                        <SelectItem value="Under Maintenance">
                          Under Maintenance
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="environment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Environment</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select environment" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Production">Production</SelectItem>
                        <SelectItem value="Development">Development</SelectItem>
                        <SelectItem value="Testing">Testing</SelectItem>
                        <SelectItem value="Staging">Staging</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="expiration_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiration Date (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} type="date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="salesforce_opportunity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Salesforce Opportunity (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter Salesforce opportunity" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Ownership & Contact Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Ownership & Contact
              </h3>

              <FormField
                control={form.control}
                name="enterprise_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Enterprise (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select enterprise" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customerEnterprises?.map((enterprise) => (
                          <SelectItem
                            key={enterprise.value}
                            value={String(enterprise.value)}
                          >
                            {enterprise.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="virgo_user_owner_user_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ailevate Owner (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select owner" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {users?.map((user) => (
                          <SelectItem key={user.value} value={String(user.value)}>
                            {user.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="customer_contact_tenant_admin_contact_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Contact (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select customer contact" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customerContacts?.map((contact) => (
                          <SelectItem key={contact.value} value={String(contact.value)}>
                            {contact.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                {isLoading
                  ? "Saving..."
                  : isEditMode
                    ? "Update Tenant"
                    : "Create Tenant"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
