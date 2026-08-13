import { useState, useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useSelect } from "@refinedev/core";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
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
import { CreateEnterpriseSheet } from "../components/CreateEnterpriseSheet";
import { CreateContactSheet } from "../components/CreateContactSheet";

export function Step05Enterprise() {
  const { control, setValue } = useFormContext<TenantWizardFormData>();

  // Watch enterprise_id to control contact dropdown availability
  const enterpriseId = useWatch({ control, name: "enterprise_id" });

  // Sheet state management
  const [enterpriseSheetOpen, setEnterpriseSheetOpen] = useState(false);
  const [contactSheetOpen, setContactSheetOpen] = useState(false);

  // Enterprise dropdown data
  const { options: enterpriseOptions, onSearch: enterpriseOnSearch } = useSelect({
    resource: "customers/enterprises",
    optionLabel: "name",
    optionValue: "id",
    debounce: 500,
  });

  // Contact dropdown data (dependent on enterprise)
  const { options: contactOptions, onSearch: contactOnSearch } = useSelect({
    resource: "customers/contacts",
    optionLabel: "email",
    optionValue: "id",
    filters: enterpriseId
      ? [{ field: "customer_enterprise_id", operator: "eq", value: enterpriseId }]
      : [],
    queryOptions: { enabled: !!enterpriseId },
    debounce: 500,
  });

  // Ailevate Owner dropdown data (active users only)
  const { options: userOptions, onSearch: userOnSearch } = useSelect({
    resource: "users",
    optionLabel: "name",
    optionValue: "id",
    pagination: { pageSize: 50 },
    filters: [{ field: "status", operator: "eq", value: "Active" }],
    debounce: 500,
  });

  // Clear contact selection when enterprise changes
  useEffect(() => {
    if (enterpriseId) {
      setValue("customer_contact_tenant_admin_contact_id", "", {
        shouldDirty: true,
      });
    }
  }, [enterpriseId, setValue]);

  return (
    <div className="space-y-6">
      {/* Section heading */}
      <div>
        <h3 className="text-sm font-semibold border-b pb-2">Enterprise & Contact</h3>
      </div>

      {/* Fields group with close vertical spacing */}
      <div className="space-y-4">
        {/* Enterprise dropdown */}
        <FormField
          control={control}
          name="enterprise_id"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Enterprise</FormLabel>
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
                              setValue("enterprise_id", String(option.value), {
                                shouldDirty: true,
                              });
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
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Contact dropdown (dependent on enterprise) */}
        <FormField
          control={control}
          name="customer_contact_tenant_admin_contact_id"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Customer Contact</FormLabel>
              <Popover>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      disabled={!enterpriseId}
                      className={cn(
                        "w-full justify-between font-normal",
                        !field.value && "text-muted-foreground"
                      )}
                    >
                      {!enterpriseId
                        ? "Select an enterprise first"
                        : field.value
                          ? contactOptions?.find(
                              (option) => String(option.value) === field.value
                            )?.label
                          : "Select contact"}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput
                      placeholder="Search contacts..."
                      onValueChange={contactOnSearch}
                    />
                    <CommandList>
                      <CommandEmpty>No contact found.</CommandEmpty>
                      <CommandGroup>
                        {contactOptions?.map((option) => (
                          <CommandItem
                            key={option.value}
                            value={String(option.value)}
                            onSelect={() => {
                              setValue(
                                "customer_contact_tenant_admin_contact_id",
                                String(option.value),
                                {
                                  shouldDirty: true,
                                }
                              );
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
                          onSelect={() => setContactSheetOpen(true)}
                          className="border-t"
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Create new contact
                        </CommandItem>
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Ailevate Owner dropdown */}
        <FormField
          control={control}
          name="virgo_user_owner_user_id"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Ailevate Owner</FormLabel>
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
                        ? userOptions?.find(
                            (option) => String(option.value) === field.value
                          )?.label
                        : "Select owner"}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput
                      placeholder="Search users..."
                      onValueChange={userOnSearch}
                    />
                    <CommandList>
                      <CommandEmpty>No user found.</CommandEmpty>
                      <CommandGroup>
                        {userOptions?.map((option) => (
                          <CommandItem
                            key={option.value}
                            value={String(option.value)}
                            onSelect={() => {
                              setValue(
                                "virgo_user_owner_user_id",
                                String(option.value),
                                {
                                  shouldDirty: true,
                                }
                              );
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
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Create sheets (rendered outside form fields, portaled to document root) */}
      <CreateEnterpriseSheet
        open={enterpriseSheetOpen}
        onOpenChange={setEnterpriseSheetOpen}
      />
      <CreateContactSheet
        open={contactSheetOpen}
        onOpenChange={setContactSheetOpen}
        enterpriseId={enterpriseId}
      />
    </div>
  );
}
