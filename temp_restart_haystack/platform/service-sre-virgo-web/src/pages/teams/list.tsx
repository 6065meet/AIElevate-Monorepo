import { BulkActionToolbar } from "@/components/custom/bulk-action-toolbar";
import { MultiSelectFilter } from "@/components/custom/multi-select-filter";
import { TeamFormSheet } from "@/components/custom/team-form-sheet";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { DataTableSorter } from "@/components/refine-ui/data-table/data-table-sorter";
import { ListView, ListViewHeader } from "@/components/refine-ui/views/list-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
import { useNavigate, useSearchParams } from "react-router";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Search } from "lucide-react";
import * as React from "react";

// Module-level mutable ref for managerNames (accessible by column cell)
let _managerNamesRef: Record<string, string> = {};
// Module-level ref for IDs filter (accessible by id_filter column filterFn)
let _idsFilterRef: string[] = [];
// Module-level ref for team role names (accessible by Tooltip cell at hover time)
let _teamRoleNamesRef: Record<string, string[]> = {};
// Module-level ref for team member names (accessible by members column filterFn)
let _teamMemberNamesRef: Record<string, string[]> = {};

export const ListTeam = () => {
  const [search, setSearch] = React.useState("");
  const [hasMembersFilter, setHasMembersFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [hasRoleFilter, setHasRoleFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [managerFilter, setManagerFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [editingTeamId, setEditingTeamId] = React.useState<string | null>(null);
  const navigate = useNavigate();
  const [urlSearchParams] = useSearchParams();
  const idsFromUrl = React.useMemo(
    () => urlSearchParams.get("ids")?.split(",").filter(Boolean) ?? [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const { query: editTeamQuery } = useOne({
    resource: "teams",
    id: editingTeamId || "",
    queryOptions: { enabled: !!editingTeamId },
  });

  // Fetch all team_has_users for member counts and manager resolution
  const teamHasUsersQuery = useList({
    resource: "team_has_users",
    pagination: { pageSize: 1000 },
  });

  // Fetch all team_has_roles for role counts
  const teamHasRolesQuery = useList({
    resource: "team_has_roles",
    pagination: { pageSize: 1000 },
  });

  // Fetch all roles for name resolution
  const allRolesQuery = useList({
    resource: "roles",
    pagination: { pageSize: 100 },
  });

  // Fetch all users for manager name resolution
  const allUsersQuery = useList({
    resource: "users",
    pagination: { pageSize: 500 },
  });

  // Map: teamId → member count
  const memberCounts = React.useMemo(() => {
    const memberships = (teamHasUsersQuery.result?.data as any[]) || [];
    const counts: Record<string, number> = {};
    memberships.forEach((m: any) => {
      const teamId = m.team_id as string;
      counts[teamId] = (counts[teamId] || 0) + 1;
    });
    return counts;
  }, [teamHasUsersQuery.result?.data]);

  // Map: teamId → manager display name
  const managerNames = React.useMemo(() => {
    const memberships = (teamHasUsersQuery.result?.data as any[]) || [];
    const allUsers = (allUsersQuery.result?.data as any[]) || [];
    const userMap: Record<string, string> = {};
    allUsers.forEach((u: any) => {
      userMap[u.id as string] = u.name as string;
    });
    const names: Record<string, string> = {};
    memberships.forEach((m: any) => {
      if (m.is_manager) {
        names[m.team_id as string] = userMap[m.user_id as string] ?? "";
      }
    });
    _managerNamesRef = names;
    return names;
  }, [teamHasUsersQuery.result?.data, allUsersQuery.result?.data]);

  // Map: teamId → member names[] (for filter)
  const _teamMemberNames = React.useMemo(() => {
    const memberships = (teamHasUsersQuery.result?.data as any[]) || [];
    const allUsers = (allUsersQuery.result?.data as any[]) || [];
    const userMap: Record<string, string> = {};
    allUsers.forEach((u: any) => {
      userMap[u.id as string] = u.name as string;
    });
    const map: Record<string, string[]> = {};
    memberships.forEach((m: any) => {
      const teamId = m.team_id as string;
      const userName = userMap[m.user_id as string];
      if (!userName) return;
      if (!map[teamId]) map[teamId] = [];
      map[teamId].push(userName);
    });
    _teamMemberNamesRef = map;
    return map;
  }, [teamHasUsersQuery.result?.data, allUsersQuery.result?.data]);

  // Member filter options — sorted unique user names
  const memberFilterOptions = React.useMemo(() => {
    const allUsers = (allUsersQuery.result?.data as any[]) || [];
    return allUsers
      .map((u: any) => u.name as string)
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .sort()
      .map((name) => ({ label: name, value: name }));
  }, [allUsersQuery.result?.data]);

  // Role filter options — sorted unique role names
  const roleFilterOptions = React.useMemo(() => {
    const allRoles = (allRolesQuery.result?.data as any[]) || [];
    return allRoles
      .map((r: any) => r.name as string)
      .filter(Boolean)
      .sort()
      .map((name) => ({ label: name, value: name }));
  }, [allRolesQuery.result?.data]);

  // Deduplicated sorted manager name options for the filter dropdown
  const managerFilterOptions = React.useMemo(() => {
    return Object.values(managerNames)
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .sort()
      .map((name) => ({ label: name, value: name }));
  }, [managerNames]);

  // Map: teamId → role count
  const roleCounts = React.useMemo(() => {
    const assignments = (teamHasRolesQuery.result?.data as any[]) || [];
    const counts: Record<string, number> = {};
    assignments.forEach((a: any) => {
      const teamId = a.team_id as string;
      counts[teamId] = (counts[teamId] || 0) + 1;
    });
    return counts;
  }, [teamHasRolesQuery.result?.data]);

  // Map: teamId → role names[]
  const _teamRoleNames = React.useMemo(() => {
    const assignments = (teamHasRolesQuery.result?.data as any[]) || [];
    const allRoles = (allRolesQuery.result?.data as any[]) || [];
    const roleMap: Record<string, string> = {};
    allRoles.forEach((r: any) => {
      roleMap[r.id as string] = r.name as string;
    });
    const map: Record<string, string[]> = {};
    assignments.forEach((a: any) => {
      const teamId = a.team_id as string;
      const roleName = roleMap[a.role_id as string];
      if (!roleName) return;
      if (!map[teamId]) map[teamId] = [];
      map[teamId].push(roleName);
    });
    _teamRoleNamesRef = map;
    return map;
  }, [teamHasRolesQuery.result?.data, allRolesQuery.result?.data]);

  const { mutate: deleteTeam } = useDelete();
  const { mutate: deleteManyTeams } = useDeleteMany();

  const handleDelete = React.useCallback(
    (id: string) => {
      deleteTeam({ resource: "teams", id });
    },
    [deleteTeam]
  );

  const table = useTable({
    columns,
    meta: {
      handleDelete,
      handleEdit: (id: string) => setEditingTeamId(id),
      memberCounts,
      roleCounts,
      managerNames,
      handleManagerClick: (name: string) => {
        navigate(`/users?search=${encodeURIComponent(name)}`);
      },
      handleMembersClick: (teamName: string) => {
        navigate(`/users?team=${encodeURIComponent(teamName)}`);
      },
    },
    refineCoreProps: {
      resource: "teams",
      pagination: { pageSize: 25 },
      filters: { mode: "off" },
    },
  });

  const {
    reactTable,
    refineCore: { tableQuery },
  } = table;

  // Apply search to name column
  React.useEffect(() => {
    const nameColumn = reactTable.getColumn("name");
    if (nameColumn) {
      nameColumn.setFilterValue(search || undefined);
    }
  }, [search, reactTable]);

  // Apply "has members" filter
  React.useEffect(() => {
    const col = reactTable.getColumn("members");
    if (col) col.setFilterValue(hasMembersFilter);
  }, [hasMembersFilter, reactTable]);

  // Apply "has role" filter
  React.useEffect(() => {
    const col = reactTable.getColumn("roles");
    if (col) col.setFilterValue(hasRoleFilter);
  }, [hasRoleFilter, reactTable]);

  // Apply manager filter
  React.useEffect(() => {
    const col = reactTable.getColumn("manager");
    if (col) col.setFilterValue(managerFilter);
  }, [managerFilter, reactTable]);

  // Apply IDs filter and hide the id_filter column
  React.useEffect(() => {
    _idsFilterRef = idsFromUrl;
    const col = reactTable.getColumn("id_filter");
    if (col) col.setFilterValue(idsFromUrl.length > 0 ? idsFromUrl : undefined);
    reactTable.setColumnVisibility((prev) => ({ ...prev, id_filter: false }));
  }, [idsFromUrl, reactTable]);

  const handleBulkDelete = (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to delete ${ids.length} team${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    deleteManyTeams({ resource: "teams", ids }, { onSuccess: () => clearSelection() });
  };

  const handleBulkExport = () => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    exportAsJson(
      selectedRows.map((row) => row.original),
      "teams-export"
    );
  };

  return (
    <ListView>
      <ListViewHeader canCreate={true} />

      {/* Search toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search teams..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <MultiSelectFilter
          title="Members"
          options={memberFilterOptions}
          selectedValues={hasMembersFilter || []}
          onSelectionChange={setHasMembersFilter}
        />
        <MultiSelectFilter
          title="Role"
          options={roleFilterOptions}
          selectedValues={hasRoleFilter || []}
          onSelectionChange={setHasRoleFilter}
        />
        <MultiSelectFilter
          title="Manager"
          options={managerFilterOptions}
          selectedValues={managerFilter || []}
          onSelectionChange={setManagerFilter}
        />
      </div>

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

      {editingTeamId && editTeamQuery.data?.data && (
        <TeamFormSheet
          key={editingTeamId}
          open={true}
          onOpenChange={(open) => {
            if (!open) setEditingTeamId(null);
          }}
          team={editTeamQuery.data.data}
          onSuccess={() => {
            void tableQuery.refetch();
            void teamHasUsersQuery.query.refetch();
            void teamHasRolesQuery.query.refetch();
            void allUsersQuery.query.refetch();
          }}
        />
      )}
    </ListView>
  );
};

// Column definitions (module-level)
const columns: ColumnDef<any>[] = [
  // Select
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
  // Name
  {
    accessorKey: "name",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Name</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => (
      <span className="font-medium">{row.getValue("name") as string}</span>
    ),
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue) return true;
      const q = (filterValue as string).toLowerCase();
      const name = ((row.getValue("name") as string) || "").toLowerCase();
      const desc = ((row.original.description as string) || "").toLowerCase();
      return name.includes(q) || desc.includes(q);
    },
    meta: { pinned: "left" },
  },
  // Description
  {
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => {
      const desc = row.getValue("description") as string | null;
      if (!desc) return <span className="text-muted-foreground">—</span>;
      return (
        <span title={desc} className="truncate block max-w-xs">
          {desc}
        </span>
      );
    },
    size: 280,
    enableSorting: false,
  },
  // Members
  {
    id: "members",
    header: "Members",
    cell: ({ row, table }) => {
      const teamId = row.original.id as string;
      const teamName = row.original.name as string;
      const counts = (table.options.meta as any)?.memberCounts || {};
      const count = counts[teamId] || 0;
      if (count === 0) return <span className="text-muted-foreground">0</span>;
      const handleMembersClick = (table.options.meta as any)?.handleMembersClick as
        | ((name: string) => void)
        | undefined;
      return (
        <button
          type="button"
          onClick={() => handleMembersClick?.(teamName)}
          className="text-sm text-primary underline-offset-2 hover:underline cursor-pointer tabular-nums"
        >
          {count}
        </button>
      );
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || (filterValue as string[]).length === 0) return true;
      const members = _teamMemberNamesRef[row.original.id as string] || [];
      return (filterValue as string[]).some((name) => members.includes(name));
    },
    enableSorting: false,
    size: 90,
  },
  // Roles
  {
    id: "roles",
    header: "Roles",
    cell: ({ row, table }) => {
      const teamId = row.original.id as string;
      const counts = (table.options.meta as any)?.roleCounts || {};
      const count = counts[teamId] || 0;
      const roleNames: string[] = _teamRoleNamesRef[teamId] || [];
      if (count === 0) return <span className="text-muted-foreground">0</span>;
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="text-xs cursor-default">
              {count}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <ul className="space-y-0.5">
              {roleNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </TooltipContent>
        </Tooltip>
      );
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || (filterValue as string[]).length === 0) return true;
      const roles = _teamRoleNamesRef[row.original.id as string] || [];
      return (filterValue as string[]).some((name) => roles.includes(name));
    },
    enableSorting: false,
    size: 80,
  },
  // Manager
  {
    id: "manager",
    header: "Manager",
    cell: ({ row, table }) => {
      const teamId = row.original.id as string;
      const names = (table.options.meta as any)?.managerNames || {};
      const name = names[teamId] as string | undefined;
      if (!name) return <span className="text-muted-foreground">—</span>;
      const handleClick = (table.options.meta as any)?.handleManagerClick as
        | ((n: string) => void)
        | undefined;
      return (
        <button
          type="button"
          onClick={() => handleClick?.(name)}
          className="text-sm text-primary underline-offset-2 hover:underline cursor-pointer"
        >
          {name}
        </button>
      );
    },
    filterFn: (row, _columnId, filterValue) => {
      if (!filterValue || (filterValue as string[]).length === 0) return true;
      const name = _managerNamesRef[row.original.id as string];
      return (filterValue as string[]).includes(name);
    },
    enableSorting: false,
    size: 160,
  },
  // Created At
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
  // ID filter (hidden — used to filter rows when navigating from /users)
  {
    id: "id_filter",
    accessorKey: "id",
    filterFn: (_row, _columnId, filterValue) => {
      if (!filterValue || (_idsFilterRef as string[]).length === 0) return true;
      return (_idsFilterRef as string[]).includes(_row.original.id as string);
    },
    enableSorting: false,
    enableHiding: false,
    size: 0,
    header: () => null,
    cell: () => null,
  },
  // Actions
  {
    id: "actions",
    header: "",
    cell: ({ row, table }) => {
      const team = row.original;
      const id = team.id as string;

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
                if (handleEdit) handleEdit(id);
              }}
            >
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                if (
                  confirm(
                    `Are you sure you want to delete team "${team.name as string}"?`
                  )
                ) {
                  const handleDelete = (table.options.meta as any)?.handleDelete;
                  if (handleDelete) handleDelete(id);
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
    meta: { pinned: "right" },
  },
];
