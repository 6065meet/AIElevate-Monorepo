import { useState, useEffect } from "react";
import { useCreate, useSelect } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { CreateEnterpriseSheet } from "./CreateEnterpriseSheet";

const contactSchema = z.object({
  first_name: z.string().min(1, "First name is required").max(100),
  middle_name: z.string().max(100).optional().nullable(),
  last_name: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("Valid email required").max(255),
  customer_enterprise_id: z.string().min(1, "Enterprise is required"),
});

type ContactFormValues = z.infer<typeof contactSchema>;

type CreateContactSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enterpriseId?: string;
};

export function CreateContactSheet({
  open,
  onOpenChange,
  enterpriseId,
}: CreateContactSheetProps) {
  // Access wizard form context to auto-select created contact
  const wizardForm = useFormContext<TenantWizardFormData>();

  // State for enterprise creation sheet
  const [enterpriseSheetOpen, setEnterpriseSheetOpen] = useState(false);

  // Separate form for sheet fields
  const sheetForm = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    mode: "onBlur",
    defaultValues: {
      first_name: "",
      middle_name: "",
      last_name: "",
      email: "",
      customer_enterprise_id: "",
    },
  });

  // Enterprise dropdown data with search
  const { options: enterpriseOptions, onSearch: enterpriseOnSearch } = useSelect({
    resource: "customers/enterprises",
    optionLabel: "name",
    optionValue: "id",
    debounce: 500,
  });

  // Pre-select enterprise if provided
  useEffect(() => {
    if (enterpriseId && open) {
      sheetForm.setValue("customer_enterprise_id", enterpriseId, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [enterpriseId, open, sheetForm]);

  const { mutate: createContact, mutation } = useCreate({
    successNotification: false, // Disable automatic notification to prevent double toast
  });

  // Handler for when a new enterprise is created
  const handleEnterpriseCreated = (enterpriseId: string) => {
    sheetForm.setValue("customer_enterprise_id", enterpriseId, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const onSubmit = (data: ContactFormValues) => {
    createContact(
      {
        resource: "customers/contacts",
        values: data,
      },
      {
        onSuccess: (response) => {
          // Auto-select the newly created contact in wizard form
          wizardForm.setValue(
            "customer_contact_tenant_admin_contact_id",
            String(response?.data?.id),
            {
              shouldDirty: true,
            }
          );
          // Also update the enterprise_id in wizard form
          wizardForm.setValue("enterprise_id", data.customer_enterprise_id, {
            shouldDirty: true,
          });
          // Close sheet
          onOpenChange(false);
          // Reset sheet form with default values to clear validation state
          sheetForm.reset({
            first_name: "",
            middle_name: "",
            last_name: "",
            email: "",
            customer_enterprise_id: "",
          });
          // Show success toast
          toast.success("Contact created successfully", {
            position: "top-right",
          });
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to create contact", {
            position: "top-right",
          });
        },
      }
    );
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Create New Contact</SheetTitle>
            <SheetDescription>
              Fill in the details to create a new contact
            </SheetDescription>
          </SheetHeader>

          <Form {...sheetForm}>
            <form
              onSubmit={sheetForm.handleSubmit(onSubmit)}
              className="space-y-6 px-4"
            >
              <div className="space-y-4">
                {/* Enterprise dropdown with search and create */}
                <FormField
                  control={sheetForm.control}
                  name="customer_enterprise_id"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Enterprise</FormLabel>
                      {enterpriseId ? (
                        // If enterprise is pre-selected from wizard, show read-only field
                        <FormControl>
                          <Input
                            value={
                              enterpriseOptions?.find(
                                (option) => String(option.value) === field.value
                              )?.label || ""
                            }
                            disabled
                            className="bg-muted"
                          />
                        </FormControl>
                      ) : (
                        // Otherwise show searchable dropdown
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                className={cn(
                                  "w-full justify-between font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value
                                  ? enterpriseOptions?.find(
                                      (option) => String(option.value) === field.value
                                    )?.label
                                  : "Select enterprise"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command>
                              <CommandInput
                                placeholder="Search enterprises..."
                                onValueChange={enterpriseOnSearch}
                              />
                              <CommandList>
                                <CommandEmpty>No enterprise found.</CommandEmpty>
                                <CommandGroup>
                                  {enterpriseOptions?.map((option) => (
                                    <CommandItem
                                      key={option.value}
                                      value={String(option.value)}
                                      onSelect={() => {
                                        field.onChange(String(option.value));
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          "mr-2 h-4 w-4",
                                          String(option.value) === field.value
                                            ? "opacity-100"
                                            : "opacity-0"
                                        )}
                                      />
                                      {option.label}
                                    </CommandItem>
                                  ))}
                                  <CommandItem
                                    onSelect={() => setEnterpriseSheetOpen(true)}
                                    className="border-t"
                                  >
                                    <Plus className="mr-2 h-4 w-4" />
                                    Create new enterprise
                                  </CommandItem>
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* First Name */}
                <FormField
                  control={sheetForm.control}
                  name="first_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Enter first name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Middle Name */}
                <FormField
                  control={sheetForm.control}
                  name="middle_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Middle Name (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value || ""}
                          placeholder="Enter middle name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Last Name */}
                <FormField
                  control={sheetForm.control}
                  name="last_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Enter last name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Email */}
                <FormField
                  control={sheetForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="email"
                          placeholder="Enter contact email"
                        />
                      </FormControl>
                      <FormMessage />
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
                  {mutation.isPending ? "Creating..." : "Create Contact"}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      {/* Create Enterprise Sheet (nested) */}
      <CreateEnterpriseSheet
        open={enterpriseSheetOpen}
        onOpenChange={setEnterpriseSheetOpen}
        onEnterpriseCreated={handleEnterpriseCreated}
      />
    </>
  );
}
