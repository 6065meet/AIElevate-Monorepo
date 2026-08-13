import * as React from "react";
import { useCreate, useGetIdentity, useList } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Check, ChevronsUpDown, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/use-permissions";
import {
  btgRequestSchema,
  type BtgRequestFormValues,
} from "@/pages/tenants/tools/btg/schemas/btgRequestSchema";

type BtgRequestSheetProps = {
  tenantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
};

type MultiSelectFieldProps = {
  value: string[];
  onChange: (value: string[]) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  searchPlaceholder: string;
  emptyMessage: string;
};

function MultiSelectField({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage,
}: MultiSelectFieldProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {value.length > 0 ? `${value.length} selected` : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0"
        onWheel={(e) => e.nativeEvent.stopPropagation()}
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => {
                const isSelected = value.includes(opt.value);
                return (
                  <CommandItem
                    key={opt.value}
                    value={opt.label}
                    onSelect={() => {
                      const next = isSelected
                        ? value.filter((v) => v !== opt.value)
                        : [...value, opt.value];
                      onChange(next);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        isSelected ? "opacity-100" : "opacity-0"
                      )}
                    />
                    {opt.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function BtgRequestSheet({
  tenantId,
  open,
  onOpenChange,
  onSuccess,
}: BtgRequestSheetProps) {
  const { canSubmitBTG, isAdmin, isLoading: permissionsLoading } = usePermissions();

  const { data: identity } = useGetIdentity<{ user_id?: string; email?: string }>();

  // Concurrency check — fetch active/pending requests for this user + tenant
  const existingRequestsQuery = useList({
    resource: "btg_requests",
    filters: [
      { field: "tenant_id", operator: "eq", value: tenantId },
      { field: "status", operator: "in", value: "PENDING,ACTIVE" },
      ...(identity?.user_id
        ? [
            {
              field: "requester_user_id",
              operator: "eq" as const,
              value: identity.user_id,
            },
          ]
        : []),
    ],
    pagination: { pageSize: 5 },
    queryOptions: {
      enabled: open && !!tenantId,
    },
  });
  const isCheckingConcurrency = existingRequestsQuery.query.isLoading;
  const existingRequestsData = existingRequestsQuery.result?.data || [];

  const hasBlockingRequest = existingRequestsData.length > 0;
  const blockingRequest = existingRequestsData[0];

  // Fetch kubectl commands and pods from API
  const kubectlQuery = useList({
    resource: "btg_kubectl_commands",
    pagination: { pageSize: 100 },
    queryOptions: { enabled: open },
  });

  const podsQuery = useList({
    resource: "btg_services",
    pagination: { pageSize: 100 },
    queryOptions: { enabled: open },
  });

  const usersQuery = useList({
    resource: "users",
    pagination: { pageSize: 200 },
    queryOptions: { enabled: open && isAdmin },
  });

  const userOptions = React.useMemo(() => {
    return (usersQuery.result?.data || []).map((u) => ({
      value: String(u.id),
      label: String(u.name || u.email || u.id),
    }));
  }, [usersQuery.result?.data]);

  const form = useForm<BtgRequestFormValues>({
    resolver: zodResolver(btgRequestSchema),
    mode: "onBlur",
    defaultValues: {
      reason: "",
      priority: "Low",
      duration_minutes: undefined,
      kubectl_commands: [],
      services: [],
      on_behalf_of_user_id: undefined,
    },
  });

  // Reset form when Sheet opens
  React.useEffect(() => {
    if (open) {
      form.reset({
        reason: "",
        priority: "Low",
        duration_minutes: undefined,
        kubectl_commands: [],
        services: [],
        on_behalf_of_user_id: undefined,
      });
    }
  }, [open, form]);

  const { mutate: createRequest, mutation: createMutation } = useCreate();
  const isSubmitting = createMutation.isPending;

  const onSubmit = (data: BtgRequestFormValues) => {
    const { services, on_behalf_of_user_id, ...rest } = data;
    const effectiveUserId = on_behalf_of_user_id || identity?.user_id || "";
    createRequest(
      {
        resource: "btg_requests",
        values: {
          ...rest,
          kubernetes_services: services,
          tenant_id: tenantId,
          requester_user_id: effectiveUserId,
          status: "PENDING",
        },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: () => {
          toast.success("BTG request submitted successfully", {
            position: "top-right",
          });
          onOpenChange(false);
          onSuccess?.();
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to submit BTG request", {
            position: "top-right",
          });
        },
      }
    );
  };

  const kubectlOptions = (kubectlQuery.result?.data || []).map((item) => ({
    value: String((item.command as string | undefined) || ""),
    label: String((item.command as string | undefined) || ""),
  }));

  const serviceOptions = (podsQuery.result?.data || []).map((item) => ({
    value: String(
      (item.id as string | undefined) || (item.name as string | undefined) || ""
    ),
    label: String(
      (item.name as string | undefined) || (item.id as string | undefined) || ""
    ),
  }));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>New BTG Request</SheetTitle>
          <SheetDescription>
            Request temporary elevated access to production resources.
          </SheetDescription>
        </SheetHeader>

        {/* Concurrency warning banner */}
        {!isCheckingConcurrency && hasBlockingRequest && blockingRequest && (
          <Alert className="mx-4 mt-4 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Existing Request</AlertTitle>
            <AlertDescription>
              You already have a {String(blockingRequest.status || "").toLowerCase()}{" "}
              BTG request for this tenant. Please wait for it to complete before
              submitting a new one.
            </AlertDescription>
          </Alert>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4 mt-4">
            {/* On behalf of — admin only */}
            {isAdmin && (
              <FormField
                control={form.control}
                name="on_behalf_of_user_id"
                render={({ field }) => {
                  const selectedLabel = userOptions.find(
                    (u) => u.value === field.value
                  )?.label;
                  return (
                    <FormItem>
                      <FormLabel>On Behalf Of</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              className="w-full justify-between font-normal"
                            >
                              {selectedLabel || "Myself (default)"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-[--radix-popover-trigger-width] p-0"
                          onWheel={(e) => e.nativeEvent.stopPropagation()}
                        >
                          <Command>
                            <CommandInput placeholder="Search users..." />
                            <CommandList>
                              <CommandEmpty>No users found.</CommandEmpty>
                              <CommandGroup>
                                <CommandItem
                                  value="__myself__"
                                  onSelect={() => field.onChange(undefined)}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      !field.value ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  Myself (default)
                                </CommandItem>
                                {userOptions.map((opt) => (
                                  <CommandItem
                                    key={opt.value}
                                    value={opt.label}
                                    onSelect={() => field.onChange(opt.value)}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        field.value === opt.value
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    {opt.label}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
            )}

            {/* Reason textarea */}
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      placeholder="Describe why you need production access (e.g., Investigating elevated error rates on tenant X's payment service...)"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Priority select */}
            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Low">Low</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Duration select — preset options as minutes */}
            <FormField
              control={form.control}
              name="duration_minutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Duration</FormLabel>
                  <Select
                    onValueChange={(v) => field.onChange(Number(v))}
                    value={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="30">30 minutes</SelectItem>
                      <SelectItem value="60">1 hour</SelectItem>
                      <SelectItem value="120">2 hours</SelectItem>
                      <SelectItem value="240">4 hours</SelectItem>
                      <SelectItem value="480">8 hours</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Kubectl commands — Popover + Command multi-select */}
            <FormField
              control={form.control}
              name="kubectl_commands"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Kubectl Commands</FormLabel>
                  <MultiSelectField
                    value={field.value}
                    onChange={field.onChange}
                    options={kubectlOptions}
                    placeholder="Select commands"
                    searchPlaceholder="Search commands..."
                    emptyMessage="No commands found."
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Services — same multi-select pattern */}
            <FormField
              control={form.control}
              name="services"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Services</FormLabel>
                  <MultiSelectField
                    value={field.value}
                    onChange={field.onChange}
                    options={serviceOptions}
                    placeholder="Select services"
                    searchPlaceholder="Search services..."
                    emptyMessage="No services found."
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Sticky footer */}
            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  hasBlockingRequest ||
                  (!permissionsLoading && !canSubmitBTG)
                }
              >
                {isSubmitting ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
