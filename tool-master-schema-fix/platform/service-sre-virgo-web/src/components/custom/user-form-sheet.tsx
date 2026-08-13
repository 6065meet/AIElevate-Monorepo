import * as React from "react";

import { useCreate, useList, useUpdate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { config } from "@/config";

const userSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters"),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  status: z.enum(["Active", "Inactive"], {
    required_error: "Status is required",
  }),
  team_ids: z.array(z.string()).optional(),
});

type UserFormValues = z.infer<typeof userSchema>;

type UserFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: any;
  isFirstAccount?: boolean;
  onSuccess?: () => void;
};

/** Sync a user's team memberships via the API. */
async function syncTeams(userId: string, teamIds: string[]): Promise<void> {
  const response = await fetch(
    `${config.API_URL}${config.API_VERSION_URL}/users/${userId}/teams`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_ids: teamIds }),
      credentials: "include",
    }
  );
  if (!response.ok) {
    throw new Error(`Teams sync failed: ${response.statusText}`);
  }
}

export function UserFormSheet({
  open,
  onOpenChange,
  user,
  isFirstAccount = false,
  onSuccess,
}: UserFormSheetProps) {
  const isEditMode = !!user;

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    mode: "onBlur",
    defaultValues: user
      ? {
          name: user.name || "",
          email: user.email || "",
          status: user.status || "Active",
          team_ids: [],
        }
      : {
          name: "",
          email: "",
          status: "Active",
          team_ids: [],
        },
  });

  // Fetch all available teams
  const teamsQuery = useList({
    resource: "teams",
    pagination: { pageSize: 100 },
  });
  const teams = (teamsQuery.result?.data as any[]) || [];

  // Fetch current team memberships for this user (edit mode only)
  const userTeamsQuery = useList({
    resource: "team_has_users",
    filters: [{ field: "user_id", operator: "eq", value: user?.id ?? "" }],
    pagination: { pageSize: 100 },
    queryOptions: { enabled: isEditMode },
  });
  const userTeamMemberships = (userTeamsQuery.result?.data as any[]) || [];

  // Pre-populate team_ids from existing memberships when data loads
  React.useEffect(() => {
    if (isEditMode && userTeamMemberships.length > 0) {
      const ids = userTeamMemberships.map((m: any) => m.team_id as string);
      form.setValue("team_ids", ids);
    }
  }, [userTeamMemberships.length, isEditMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const { mutate: createUser, mutation: createMutation } = useCreate();
  const { mutate: updateUser, mutation: updateMutation } = useUpdate();

  const isLoading = createMutation.isPending || updateMutation.isPending;

  const onSubmit = (data: UserFormValues) => {
    const teamIds = data.team_ids ?? [];

    if (isEditMode) {
      updateUser(
        {
          resource: "users",
          id: user.id,
          values: { name: data.name, email: data.email, status: data.status },
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: async () => {
            try {
              await syncTeams(user.id as string, teamIds);
            } catch {
              toast.warning(
                "Employee saved, but team assignments could not be updated",
                { position: "top-right" }
              );
            }
            toast.success("Employee updated successfully", {
              position: "top-right",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to update employee", {
              position: "top-right",
            });
          },
        }
      );
    } else {
      createUser(
        {
          resource: "users",
          values: { name: data.name, email: data.email, status: data.status },
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: async (response: any) => {
            const newUserId = response?.data?.id as string | undefined;
            if (newUserId && teamIds.length > 0) {
              try {
                await syncTeams(newUserId, teamIds);
              } catch {
                toast.warning(
                  "Employee created, but team assignments could not be saved",
                  { position: "top-right" }
                );
              }
            }
            toast.success("Employee created successfully", {
              position: "top-right",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to create employee", {
              position: "top-right",
            });
          },
        }
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {isEditMode ? "Edit Employee" : "Create New Employee"}
          </SheetTitle>
          <SheetDescription>
            {isEditMode
              ? "Update the employee information below"
              : "Fill in the details to create a new employee"}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4">
            {/* Employee Information Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Employee Information
              </h3>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter employee name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="Enter email address"
                      />
                    </FormControl>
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
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      disabled={isEditMode && isFirstAccount}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                    {isEditMode && isFirstAccount && (
                      <p className="text-xs text-muted-foreground">
                        The primary administrator account cannot be deactivated.
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Teams Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Teams</h3>

              <FormField
                control={form.control}
                name="team_ids"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assign to Teams</FormLabel>
                    <FormControl>
                      <div className="border rounded-md p-3 space-y-2 max-h-44 overflow-y-auto">
                        {teams.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No teams available
                          </p>
                        ) : (
                          teams.map((team: any) => {
                            const checked = (field.value ?? []).includes(
                              team.id as string
                            );
                            return (
                              <label
                                key={team.id as string}
                                className="flex items-center gap-2 cursor-pointer select-none"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(isChecked) => {
                                    const current = field.value ?? [];
                                    if (isChecked) {
                                      field.onChange([...current, team.id]);
                                    } else {
                                      field.onChange(
                                        current.filter((id: string) => id !== team.id)
                                      );
                                    }
                                  }}
                                />
                                <span className="text-sm">{team.name as string}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </FormControl>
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
                    ? "Update Employee"
                    : "Create Employee"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
