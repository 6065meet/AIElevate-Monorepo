import { useCreate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Plus, X } from "lucide-react";
import * as React from "react";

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
import { Badge } from "@/components/ui/badge";

const enterpriseCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters"),
  crm_external_ref: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  contacts: z
    .array(
      z.object({
        first_name: z.string().min(1, "First name is required"),
        last_name: z.string().min(1, "Last name is required"),
        email: z.string().min(1, "Email is required").email("Invalid email address"),
      })
    )
    .min(1, "At least one contact is required"),
});

type EnterpriseCreateValues = z.infer<typeof enterpriseCreateSchema>;

type EnterpriseCreateSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EnterpriseCreateSheet({
  open,
  onOpenChange,
}: EnterpriseCreateSheetProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<EnterpriseCreateValues>({
    resolver: zodResolver(enterpriseCreateSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      crm_external_ref: "",
      contacts: [{ first_name: "", last_name: "", email: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "contacts",
  });

  const { mutate: createEnterprise } = useCreate();
  const { mutate: createContact } = useCreate();

  const onSubmit = async (data: EnterpriseCreateValues) => {
    setIsSubmitting(true);

    // Step 1: Create enterprise
    createEnterprise(
      {
        resource: "customers/enterprises",
        values: {
          name: data.name,
          crm_external_ref: data.crm_external_ref || undefined,
        },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: (enterpriseResponse) => {
          const enterpriseId = enterpriseResponse?.data?.id;
          // Step 2: Create contacts sequentially
          const totalContacts = data.contacts.length;
          const createNextContact = (index: number) => {
            if (index >= totalContacts) {
              // All contacts created successfully
              toast.success("Enterprise created successfully", {
                position: "top-right",
              });
              setIsSubmitting(false);
              form.reset();
              onOpenChange(false);
              return;
            }
            const contact = data.contacts[index];
            createContact(
              {
                resource: "customers/contacts",
                values: {
                  first_name: contact.first_name,
                  last_name: contact.last_name,
                  email: contact.email,
                  customer_enterprise_id: enterpriseId,
                },
                successNotification: false,
                errorNotification: false,
              },
              {
                onSuccess: () => {
                  createNextContact(index + 1);
                },
                onError: (error) => {
                  toast.error(
                    error?.message ||
                      `Failed to create contact: ${contact.first_name} ${contact.last_name}`,
                    {
                      position: "top-right",
                    }
                  );
                  setIsSubmitting(false);
                },
              }
            );
          };
          createNextContact(0);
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
            toast.error(error?.message || "Failed to create enterprise", {
              position: "top-right",
            });
          }
          setIsSubmitting(false);
        },
      }
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Create New Enterprise</SheetTitle>
          <SheetDescription>
            Fill in the details to create a new enterprise with contacts
          </SheetDescription>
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

            {/* Contacts Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b pb-2">
                <h3 className="text-sm font-semibold">Contacts</h3>
                {fields.length > 0 &&
                  fields.some((_, i) => {
                    const v = form.getValues(`contacts.${i}`);
                    return v.first_name || v.last_name || v.email;
                  }) && (
                    <Badge variant="secondary" className="text-xs">
                      {
                        fields.filter((_, i) => {
                          const v = form.getValues(`contacts.${i}`);
                          return v.first_name || v.last_name || v.email;
                        }).length
                      }
                    </Badge>
                  )}
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <FormField
                      control={form.control}
                      name={`contacts.${index}.first_name`}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} placeholder="First name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`contacts.${index}.last_name`}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} placeholder="Last name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex gap-1">
                      <FormField
                        control={form.control}
                        name={`contacts.${index}.email`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input {...field} type="email" placeholder="Email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-10 w-10 p-0 flex-shrink-0"
                          onClick={() => remove(index)}
                        >
                          <X className="h-4 w-4" />
                          <span className="sr-only">Remove contact</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ first_name: "", last_name: "", email: "" })}
                className="w-full"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Contact
              </Button>
            </div>

            {/* Sticky Footer */}
            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.clearErrors();
                  form.reset();
                  onOpenChange(false);
                }}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Enterprise"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
