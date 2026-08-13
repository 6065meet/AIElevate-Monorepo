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
import * as React from "react";

// Shared ref for tenant counts — accessible by column filterFn
let _tenantCountsRef: Record<string, number> = {};

export const ListUser = () => {
  // Search state
  const [search, setSearch] = React.useState("");

  // Filter state
  const [statusFilter, setStatusFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [hasTenantFilter, setHasTenantFilter] = React.useState<string[] | undefined>(
    undefined
  );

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

  const tenantCounts = React.useMemo(() => {
    const tenants = tenantsQuery.result?.data || [];
    const counts: Record<string, number> = {};
    tenants.forEach((tenant: any) => {
      if (tenant.virgo_user_owner_user_id) {
        counts[tenant.virgo_user_owner_user_id] =
          (counts[tenant.virgo_user_owner_user_id] || 0) + 1;
      }
    });
    _tenantCountsRef = counts;
    return counts;
  }, [tenantsQuery.result?.data]);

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

  // Table hook with TanStack Table integration
  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "users",
      pagination: {
        pageSize: 25,
      },
    },
  });

  const {
    reactTable,
    refineCore: { tableQuery },
  } = table;

  // Apply search to name and email columns
  React.useEffect(() => {
    const nameColumn = reactTable.getColumn("name");
    if (nameColumn) {
      nameColumn.setFilterValue(search || undefined);
    }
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

  // Set table meta with handlers
  React.useEffect(() => {
    reactTable.options.meta = {
      handleDelete,
      handleEdit: (id: string) => setEditingUserId(id),
      tenantCounts,
    };
  }, [handleDelete, tenantCounts, reactTable]);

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
          onSuccess={() => tableQuery.refetch()}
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
      const count = _tenantCountsRef[row.original.id] || 0;
      if (filterValue.includes("yes")) return count > 0;
      if (filterValue.includes("no")) return count === 0;
      return true;
    },
    enableSorting: false,
    size: 80,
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
