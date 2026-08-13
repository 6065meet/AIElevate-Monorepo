import * as React from "react";

import { useCreate, useList, useUpdate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { config } from "@/config";
import { teamSchema, type TeamFormValues } from "@/pages/teams/schemas/teamSchema";

/** Sync a team''s user memberships via the API. */
async function syncTeamUsers(
  teamId: string,
  memberships: { user_id: string; is_manager: boolean }[]
): Promise<void> {
  const response = await fetch(
    `${config.API_URL}${config.API_VERSION_URL}/teams/${teamId}/users`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ user_memberships: memberships }),
    }
  );
  if (!response.ok) {
    throw new Error(`User sync failed: ${response.statusText}`);
  }
}

/** Sync a team''s role assignments via the API. */
async function syncTeamRoles(teamId: string, roleIds: string[]): Promise<void> {
  const response = await fetch(
    `${config.API_URL}${config.API_VERSION_URL}/teams/${teamId}/roles`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ role_ids: roleIds }),
    }
  );
  if (!response.ok) {
    throw new Error(`Role sync failed: ${response.statusText}`);
  }
}

type TeamFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team?: any;
  onSuccess?: () => void;
};

export function TeamFormSheet({
  open,
  onOpenChange,
  team,
  onSuccess,
}: TeamFormSheetProps) {
  const isEditMode = !!team;
  const isAdministratorsTeam = team?.name === "Administrators";

  const form = useForm<TeamFormValues>({
    resolver: zodResolver(teamSchema),
    mode: "onSubmit",
    defaultValues: team
      ? {
          name: team.name || "",
          description: team.description || "",
          user_memberships: [],
          role_ids: [],
        }
      : {
          name: "",
          description: "",
          user_memberships: [],
          role_ids: [],
        },
  });

  // Fetch all users for member assignment
  const usersQuery = useList({
    resource: "users",
    pagination: { pageSize: 100 },
    sorters: [{ field: "name", order: "asc" }],
  });
  const users = React.useMemo(
    () => (usersQuery.result?.data as any[]) ?? [],
    [usersQuery.result?.data]
  );

  // For Administrators team: the manager must always be the first-created user
  const firstUserId = React.useMemo<string | null>(() => {
    if (!isAdministratorsTeam || users.length === 0) return null;
    const sorted = [...users].sort((a, b) =>
      String(a.created_at).localeCompare(String(b.created_at))
    );
    return (sorted[0]?.id as string) ?? null;
  }, [isAdministratorsTeam, users]);

  // Fetch all roles
  const rolesQuery = useList({
    resource: "roles",
    pagination: { pageSize: 100 },
    sorters: [{ field: "name", order: "asc" }],
  });
  const roles = (rolesQuery.result?.data as any[]) || [];

  // Fetch current team members (edit mode only)
  const teamMembersQuery = useList({
    resource: "team_has_users",
    filters: [{ field: "team_id", operator: "eq", value: team?.id ?? "" }],
    pagination: { pageSize: 1000 },
    queryOptions: { enabled: isEditMode },
  });
  const teamMemberships = (teamMembersQuery.result?.data as any[]) || [];

  // Fetch current role assignments (edit mode only)
  const teamRolesQuery = useList({
    resource: "team_has_roles",
    filters: [{ field: "team_id", operator: "eq", value: team?.id ?? "" }],
    pagination: { pageSize: 1000 },
    queryOptions: { enabled: isEditMode },
  });
  const teamRoleAssignments = (teamRolesQuery.result?.data as any[]) || [];

  // Pre-populate user_memberships from existing data when it loads
  React.useEffect(() => {
    if (isEditMode && teamMemberships.length > 0) {
      let memberships = teamMemberships.map((m: any) => ({
        user_id: m.user_id as string,
        is_manager: (m.is_manager as boolean) ?? false,
      }));
      // For Administrators team, lock manager to the first-created user
      if (isAdministratorsTeam && firstUserId) {
        memberships = memberships.map((m) => ({
          ...m,
          is_manager: m.user_id === firstUserId,
        }));
      }
      form.setValue("user_memberships", memberships);
    }
  }, [teamMemberships.length, isEditMode, isAdministratorsTeam, firstUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-populate role_ids from existing data when it loads
  React.useEffect(() => {
    if (isEditMode && teamRoleAssignments.length > 0) {
      const ids = teamRoleAssignments.map((r: any) => r.role_id as string);
      form.setValue("role_ids", ids);
    }
  }, [teamRoleAssignments.length, isEditMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const { mutate: createTeam, mutation: createMutation } = useCreate();
  const { mutate: updateTeam, mutation: updateMutation } = useUpdate();

  const isLoading = createMutation.isPending || updateMutation.isPending;

  const onSubmit = (data: TeamFormValues) => {
    const memberships = data.user_memberships ?? [];
    const roleIds = data.role_ids ?? [];

    if (isEditMode) {
      updateTeam(
        {
          resource: "teams",
          id: team.id,
          values: { name: data.name, description: data.description ?? null },
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: async () => {
            const errors: string[] = [];
            try {
              await syncTeamUsers(team.id as string, memberships);
            } catch {
              errors.push("member assignments");
            }
            try {
              await syncTeamRoles(team.id as string, roleIds);
            } catch {
              errors.push("role assignments");
            }
            if (errors.length > 0) {
              toast.warning(`Team saved, but could not update: ${errors.join(", ")}`, {
                position: "top-right",
              });
            } else {
              toast.success("Team updated successfully", { position: "top-right" });
            }
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to update team", {
              position: "top-right",
            });
          },
        }
      );
    } else {
      createTeam(
        {
          resource: "teams",
          values: { name: data.name, description: data.description ?? null },
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: async (response: any) => {
            const newTeamId = response?.data?.id as string | undefined;
            if (newTeamId) {
              const errors: string[] = [];
              if (memberships.length > 0) {
                try {
                  await syncTeamUsers(newTeamId, memberships);
                } catch {
                  errors.push("member assignments");
                }
              }
              if (roleIds.length > 0) {
                try {
                  await syncTeamRoles(newTeamId, roleIds);
                } catch {
                  errors.push("role assignments");
                }
              }
              if (errors.length > 0) {
                toast.warning(
                  `Team created, but could not save: ${errors.join(", ")}`,
                  { position: "top-right" }
                );
              }
            }
            toast.success("Team created successfully", { position: "top-right" });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to create team", {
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
          <SheetTitle>{isEditMode ? "Edit Team" : "Create New Team"}</SheetTitle>
          <SheetDescription>
            {isEditMode
              ? "Update the team information below"
              : "Fill in the details to create a new team"}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4">
            {/* Team Information Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Team Information</h3>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter team name" />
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
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Enter team description (optional)"
                        rows={3}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Members Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Members</h3>

              <FormField
                control={form.control}
                name="user_memberships"
                render={({ field }) => {
                  const memberships = field.value ?? [];
                  const memberUserIds = new Set(memberships.map((m) => m.user_id));

                  const toggleUser = (userId: string, checked: boolean) => {
                    if (checked) {
                      // Administrators first user is always the manager
                      const autoManager =
                        isAdministratorsTeam && userId === firstUserId;
                      field.onChange([
                        ...memberships,
                        { user_id: userId, is_manager: autoManager },
                      ]);
                    } else {
                      field.onChange(memberships.filter((m) => m.user_id !== userId));
                    }
                  };

                  const toggleManager = (userId: string, isManager: boolean) => {
                    if (isManager) {
                      // Enforce single manager: clear all others
                      field.onChange(
                        memberships.map((m) =>
                          m.user_id === userId
                            ? { ...m, is_manager: true }
                            : { ...m, is_manager: false }
                        )
                      );
                    } else {
                      field.onChange(
                        memberships.map((m) =>
                          m.user_id === userId ? { ...m, is_manager: false } : m
                        )
                      );
                    }
                  };

                  return (
                    <FormItem>
                      <FormLabel>Assign Members</FormLabel>
                      <FormControl>
                        <div className="border rounded-md p-3 space-y-2 max-h-52 overflow-y-auto">
                          {users.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              No employees available
                            </p>
                          ) : (
                            users.map((user: any) => {
                              const userId = user.id as string;
                              const isMember = memberUserIds.has(userId);
                              const membership = memberships.find(
                                (m) => m.user_id === userId
                              );
                              // Administrators: first user is always the manager (locked)
                              const isLockedManager =
                                isAdministratorsTeam && userId === firstUserId;
                              // Non-first users in Administrators team cannot be managers
                              const canBeManager =
                                !isAdministratorsTeam || userId === firstUserId;
                              return (
                                <div
                                  key={userId}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <label className="flex items-center gap-2 cursor-pointer select-none flex-1 min-w-0">
                                    <Checkbox
                                      checked={isMember}
                                      disabled={isLockedManager}
                                      onCheckedChange={(checked) =>
                                        toggleUser(userId, !!checked)
                                      }
                                    />
                                    <span className="text-sm truncate">
                                      {user.name as string}
                                    </span>
                                  </label>
                                  {canBeManager && (
                                    <label
                                      className={`flex items-center gap-1.5 select-none shrink-0 ${
                                        isLockedManager || !isMember
                                          ? "cursor-not-allowed opacity-40"
                                          : "cursor-pointer"
                                      }`}
                                    >
                                      <Switch
                                        checked={
                                          isLockedManager ||
                                          (membership?.is_manager ?? false)
                                        }
                                        onCheckedChange={
                                          isLockedManager || !isMember
                                            ? undefined
                                            : (checked) =>
                                                toggleManager(userId, checked)
                                        }
                                        disabled={isLockedManager || !isMember}
                                        aria-label={`Set ${user.name as string} as manager`}
                                      />
                                      <span className="text-xs text-muted-foreground">
                                        {isLockedManager
                                          ? "Manager (fixed)"
                                          : "Manager"}
                                      </span>
                                    </label>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
            </div>

            {/* Roles Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Roles</h3>

              <FormField
                control={form.control}
                name="role_ids"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assign Roles</FormLabel>
                    <FormControl>
                      <div className="border rounded-md p-3 space-y-2 max-h-44 overflow-y-auto">
                        {roles.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No roles available
                          </p>
                        ) : (
                          roles.map((role: any) => {
                            const roleId = role.id as string;
                            const checked = (field.value ?? []).includes(roleId);
                            return (
                              <label
                                key={roleId}
                                className="flex items-center gap-2 cursor-pointer select-none"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(isChecked) => {
                                    const current = field.value ?? [];
                                    if (isChecked) {
                                      field.onChange([...current, roleId]);
                                    } else {
                                      field.onChange(
                                        current.filter((id) => id !== roleId)
                                      );
                                    }
                                  }}
                                />
                                <span className="text-sm">{role.name as string}</span>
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
                {isLoading ? "Saving..." : isEditMode ? "Update Team" : "Create Team"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
