import { BulkActionToolbar } from "@/components/custom/bulk-action-toolbar";
import { MultiSelectFilter } from "@/components/custom/multi-select-filter";
import { StatusBadge } from "@/components/custom/status-badge";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { DataTableSorter } from "@/components/refine-ui/data-table/data-table-sorter";
import { ListView, ListViewHeader } from "@/components/refine-ui/views/list-view";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { exportAsJson } from "@/lib/export-json";
import { useDelete, useDeleteMany, useList, useOne } from "@refinedev/core";
import { UserFormSheet } from "@/components/custom/user-form-sheet";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Search } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import * as React from "react";

// Shared ref for tenant counts — accessible by column filterFn
// REMOVED: was module-level mutable ref (_tenantCountsRef) — filterFns now read
// from table.options.meta to avoid shared state across mounts.

// Shared ref for user-to-teamNames map — accessible by column filterFn
// REMOVED: was module-level mutable ref (_userTeamsRef) — filterFns now read
// from table.options.meta to avoid shared state across mounts.

export const ListUser = () => {
  // Search state — initialised from ?search= URL param if present
  const [urlSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [search, setSearch] = React.useState(() => urlSearchParams.get("search") ?? "");

  // Filter state
  const [statusFilter, setStatusFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [hasTenantFilter, setHasTenantFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [teamsFilter, setTeamsFilter] = React.useState<string[] | undefined>(() => {
    const t = urlSearchParams.get("team");
    return t ? [decodeURIComponent(t)] : undefined;
  });

  // Edit sheet state
  const [editingUserId, setEditingUserId] = React.useState<string | null>(null);

  const { query: editUserQuery } = useOne({
    resource: "users",
    id: editingUserId || "",
    queryOptions: { enabled: !!editingUserId },
  });

  const firstUserResult = useList({
    resource: "users",
    pagination: { pageSize: 1 },
    sorters: [{ field: "created_at", order: "asc" }],
    queryOptions: { enabled: !!editingUserId },
  });

  const isFirstAccount = firstUserResult.query.data?.data?.[0]?.id === editingUserId;

  // Fetch tenants for count by owner
  const tenantsQuery = useList({
    resource: "tenants",
    pagination: { pageSize: 100 },
  });

  // Fetch all teams for filter options
  const teamsListQuery = useList({
    resource: "teams",
    pagination: { pageSize: 100 },
  });

  // Fetch all team memberships for the teams column
  const teamHasUsersQuery = useList({
    resource: "team_has_users",
    pagination: { pageSize: 1000 },
  });

  const tenantCounts = React.useMemo(() => {
    const tenants = tenantsQuery.result?.data || [];
    const counts: Record<string, number> = {};
    tenants.forEach((tenant: any) => {
      if (tenant.virgo_user_owner_user_id) {
        counts[tenant.virgo_user_owner_user_id] =
          (counts[tenant.virgo_user_owner_user_id] || 0) + 1;
      }
    });
    return counts;
  }, [tenantsQuery.result?.data]);

  // Build team name lookup: teamId → teamName
  const teamNameMap = React.useMemo(() => {
    const teams = (teamsListQuery.result?.data as any[]) || [];
    const map: Record<string, string> = {};
    teams.forEach((t: any) => {
      map[t.id as string] = t.name as string;
    });
    return map;
  }, [teamsListQuery.result?.data]);

  // Build userId → teamNames[] map
  const userTeams = React.useMemo(() => {
    const memberships = (teamHasUsersQuery.result?.data as any[]) || [];
    const map: Record<string, string[]> = {};
    memberships.forEach((m: any) => {
      const userId = m.user_id as string;
      const teamName = teamNameMap[m.team_id as string];
      if (!teamName) return;
      if (!map[userId]) map[userId] = [];
      map[userId].push(teamName);
    });
    return map;
  }, [teamHasUsersQuery.result?.data, teamNameMap]);

  // Build userId → teamIds[] map for navigation
  const userTeamIds = React.useMemo(() => {
    const memberships = (teamHasUsersQuery.result?.data as any[]) || [];
    const map: Record<string, string[]> = {};
    memberships.forEach((m: any) => {
      const userId = m.user_id as string;
      const teamId = m.team_id as string;
      if (!map[userId]) map[userId] = [];
      map[userId].push(teamId);
    });
    return map;
  }, [teamHasUsersQuery.result?.data]);

  // Team filter options derived from teams list
  const teamFilterOptions = React.useMemo(() => {
    const teams = (teamsListQuery.result?.data as any[]) || [];
    return teams.map((t: any) => ({
      label: t.name as string,
      value: t.name as string,
    }));
  }, [teamsListQuery.result?.data]);

  // Delete mutations
  const { mutate: deleteUser } = useDelete();
  const { mutate: deleteManyUsers } = useDeleteMany();

  const handleDelete = React.useCallback(
    (id: string) => {
      deleteUser({
        resource: "users",
        id,
      });
    },
    [deleteUser]
  );

  // Table hook with TanStack Table integration.
  // Override filterFns for `teams` and `tenant_count` so they close over the
  // up-to-date userTeams / tenantCounts maps. The module-level column defs
  // try to read these from `(row as any).table.options.meta`, but TanStack v8
  // does NOT pass `table` to filterFn — only to cell renderers — which silently
  // made every row fail the predicate (resulting in an empty team listing).
  const tableColumns = React.useMemo<ColumnDef<any>[]>(
    () =>
      columns.map((col) => {
        if (col.id === "teams") {
          return {
            ...col,
            filterFn: (row, _columnId, filterValue) => {
              if (!filterValue || (filterValue as string[]).length === 0) return true;
              const teamNames: string[] = userTeams[row.original.id as string] || [];
              return (filterValue as string[]).some((f) => teamNames.includes(f));
            },
          };
        }
        if (col.id === "tenant_count") {
          return {
            ...col,
            filterFn: (row, _columnId, filterValue) => {
              if (
                !filterValue ||
                (filterValue as string[]).length === 0 ||
                (filterValue as string[]).length === 2
              )
                return true;
              const count = tenantCounts[row.original.id as string] || 0;
              if ((filterValue as string[]).includes("yes")) return count > 0;
              if ((filterValue as string[]).includes("no")) return count === 0;
              return true;
            },
          };
        }
        return col;
      }),
    [userTeams, tenantCounts]
  );

  const table = useTable({
    columns: tableColumns,
    globalFilterFn: (row, _columnId, filterValue) => {
      if (!filterValue) return true;
      const q = (filterValue as string).toLowerCase();
      const name = ((row.original.name as string) || "").toLowerCase();
      const email = ((row.original.email as string) || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    },
    meta: {
      handleDelete,
      handleEdit: (id: string) => setEditingUserId(id),
      tenantCounts,
      userTeams,
      userTeamIds,
      handleTeamsClick: (ids: string[]) => {
        navigate(`/teams?ids=${ids.join(",")}`);
      },
    },
    refineCoreProps: {
      resource: "users",
      pagination: {
        // NOTE: Client-side filtering requires loading all users. For orgs with
        // many users, a server-side search + pagination implementation is preferred.
        pageSize: 50,
      },
      filters: { mode: "off" },
    },
  });

  const {
    reactTable,
    refineCore: { tableQuery },
  } = table;

  // Apply search as global filter (client-side — covers name and email)
  React.useEffect(() => {
    reactTable.setGlobalFilter(search || undefined);
  }, [search, reactTable]);

  // Apply status filter
  React.useEffect(() => {
    const statusColumn = reactTable.getColumn("status");
    if (statusColumn) {
      statusColumn.setFilterValue(statusFilter);
    }
  }, [statusFilter, reactTable]);

  // Apply "has tenant" filter on tenant_count column
  React.useEffect(() => {
    const tenantCountColumn = reactTable.getColumn("tenant_count");
    if (tenantCountColumn) {
      tenantCountColumn.setFilterValue(hasTenantFilter);
    }
  }, [hasTenantFilter, reactTable]);

  // Apply teams filter
  React.useEffect(() => {
    const teamsColumn = reactTable.getColumn("teams");
    if (teamsColumn) {
      teamsColumn.setFilterValue(teamsFilter);
    }
  }, [teamsFilter, reactTable]);

  // Set table meta with handlers
  React.useEffect(() => {
    reactTable.options.meta = {
      handleDelete,
      handleEdit: (id: string) => setEditingUserId(id),
      tenantCounts,
      userTeams,
      userTeamIds,
      handleTeamsClick: (ids: string[]) => {
        navigate(`/teams?ids=${ids.join(",")}`);
      },
    };
  }, [handleDelete, tenantCounts, userTeams, userTeamIds, navigate, reactTable]);

  // Bulk delete handler
  const handleBulkDelete = (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to delete ${ids.length} user${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    deleteManyUsers(
      {
        resource: "users",
        ids,
      },
      {
        onSuccess: () => {
          clearSelection();
        },
      }
    );
  };

  const handleBulkExport = () => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    exportAsJson(
      selectedRows.map((row) => row.original),
      "users-export"
    );
  };

  return (
    <ListView>
      <ListViewHeader canCreate={true} />

      {/* Search and filter toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search employees..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <MultiSelectFilter
          title="Status"
          options={[
            { label: "Active", value: "Active" },
            { label: "Inactive", value: "Inactive" },
          ]}
          selectedValues={statusFilter || []}
          onSelectionChange={setStatusFilter}
        />
        <MultiSelectFilter
          title="Has Tenant"
          options={[
            { label: "Yes", value: "yes" },
            { label: "No", value: "no" },
          ]}
          selectedValues={hasTenantFilter || []}
          onSelectionChange={setHasTenantFilter}
        />
        <MultiSelectFilter
          title="Team"
          options={teamFilterOptions}
          selectedValues={teamsFilter || []}
          onSelectionChange={setTeamsFilter}
        />
      </div>

      {/* DataTable with bulk actions */}
      <DataTable
        table={table}
        density="compact"
        renderBulkActions={({ selectedCount, clearSelection }) => (
          <BulkActionToolbar
            selectedCount={selectedCount}
            onDelete={() => handleBulkDelete(clearSelection)}
            onExport={handleBulkExport}
            onClearSelection={clearSelection}
          />
        )}
      />

      {editingUserId && editUserQuery.data?.data && (
        <UserFormSheet
          key={editingUserId}
          open={true}
          onOpenChange={(open) => {
            if (!open) setEditingUserId(null);
          }}
          user={editUserQuery.data.data}
          isFirstAccount={isFirstAccount}
          onSuccess={() => {
            void tableQuery.refetch();
            void tenantsQuery.query.refetch();
            void teamsListQuery.query.refetch();
            void teamHasUsersQuery.query.refetch();
          }}
        />
      )}
    </ListView>
  );
};

// Column definitions
const columns: ColumnDef<any>[] = [
  // Select column
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    size: 40,
  },
  // Name column
  {
    accessorKey: "name",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Name</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const name = row.getValue("name") as string;
      return <span className="font-medium">{name}</span>;
    },
    meta: {
      pinned: "left",
    },
  },
  // Email column
  {
    accessorKey: "email",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Email</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const email = row.getValue("email") as string;
      return (
        <span title={email} className="truncate block">
          {email}
        </span>
      );
    },
    size: 250,
  },
  // Status column
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      return <StatusBadge status={status} />;
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || (filterValue as string[]).length === 0) return true;
      return (filterValue as string[]).includes(row.getValue("status") as string);
    },
    size: 120,
  },
  // Tenants column
  {
    id: "tenant_count",
    header: "Tenants",
    cell: ({ row, table }) => {
      const id = row.original.id;
      const tenantCounts = (table.options.meta as any)?.tenantCounts || {};
      const count = tenantCounts[id] || 0;
      if (count > 0) {
        return (
          <a href={`/tenants?owner=${id}`} className="text-primary hover:underline">
            {count}
          </a>
        );
      }
      return <span className="text-muted-foreground">0</span>;
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || filterValue.length === 0 || filterValue.length === 2)
        return true;
      const tenantCounts =
        ((row as any).table?.options?.meta as any)?.tenantCounts || {};
      const count = tenantCounts[row.original.id] || 0;
      if (filterValue.includes("yes")) return count > 0;
      if (filterValue.includes("no")) return count === 0;
      return true;
    },
    enableSorting: false,
    size: 80,
  },
  // Teams column
  {
    id: "teams",
    header: "Teams",
    cell: ({ row, table }) => {
      const userId = row.original.id as string;
      const userTeamsMap = (table.options.meta as any)?.userTeams || {};
      const userTeamIdsMap = (table.options.meta as any)?.userTeamIds || {};
      const teamNames: string[] = userTeamsMap[userId] || [];
      const teamIds: string[] = userTeamIdsMap[userId] || [];
      if (teamNames.length === 0) {
        return <span className="text-muted-foreground">—</span>;
      }
      const handleTeamsClick = (table.options.meta as any)?.handleTeamsClick as
        | ((ids: string[]) => void)
        | undefined;
      return (
        <button
          type="button"
          title={teamNames.join(", ")}
          onClick={() => handleTeamsClick?.(teamIds)}
          className="text-sm text-primary underline-offset-2 hover:underline cursor-pointer tabular-nums"
        >
          {teamNames.length}
        </button>
      );
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || (filterValue as string[]).length === 0) return true;
      const userTeams = ((row as any).table?.options?.meta as any)?.userTeams || {};
      const teamNames: string[] = userTeams[row.original.id as string] || [];
      return (filterValue as string[]).some((f) => teamNames.includes(f));
    },
    enableSorting: false,
    size: 160,
  },
  // Last Sign In column
  {
    accessorKey: "last_sign_in_at",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Last Sign In</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const date = row.getValue("last_sign_in_at") as string;
      if (!date) return <span className="text-muted-foreground">Never</span>;
      return <span>{new Date(date).toLocaleString()}</span>;
    },
    size: 180,
  },
  // Created At column
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Created</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const date = row.getValue("created_at") as string;
      if (!date) return <span className="text-muted-foreground">N/A</span>;
      return <span>{new Date(date).toLocaleDateString()}</span>;
    },
    size: 120,
  },
  // Updated At column
  {
    accessorKey: "updated_at",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Updated</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const date = row.getValue("updated_at") as string;
      if (!date) return <span className="text-muted-foreground">N/A</span>;
      return <span>{new Date(date).toLocaleDateString()}</span>;
    },
    size: 120,
  },
  // Actions column
  {
    id: "actions",
    header: "",
    cell: ({ row, table }) => {
      const user = row.original;
      const id = user.id;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <span className="sr-only">Open menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => {
                const handleEdit = (table.options.meta as any)?.handleEdit;
                if (handleEdit) handleEdit(String(id));
              }}
            >
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                if (
                  confirm(`Are you sure you want to delete employee "${user.name}"?`)
                ) {
                  // Access delete handler from table meta
                  const handleDelete = (table.options.meta as any)?.handleDelete;
                  if (handleDelete) {
                    handleDelete(String(id));
                  }
                }
              }}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
    enableSorting: false,
    enableHiding: false,
    size: 50,
    meta: {
      pinned: "right",
    },
  },
];
