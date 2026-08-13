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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { exportAsJson } from "@/lib/export-json";
import { useDelete, useDeleteMany, useList, useMany } from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Search, ShieldAlert } from "lucide-react";
import * as React from "react";
import { Link, useSearchParams } from "react-router";

export const ListTenant = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Search state
  const [search, setSearch] = React.useState("");

  // Filter states
  const [statusFilter, setStatusFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [environmentFilter, setEnvironmentFilter] = React.useState<
    string[] | undefined
  >(undefined);
  const [tenantTypeFilter, setTenantTypeFilter] = React.useState<string[] | undefined>(
    undefined
  );

  // Owner filter — initialize from URL ?owner=id (supports multi-value via comma or repeated param)
  const [ownerFilter, setOwnerFilter] = React.useState<string[] | undefined>(() => {
    const ownerParams = searchParams.getAll("owner");
    if (ownerParams.length === 0) return undefined;
    // Support both ?owner=a,b and ?owner=a&owner=b
    const ids = ownerParams.flatMap((p) => p.split(",")).filter(Boolean);
    return ids.length > 0 ? ids : undefined;
  });

  // Fetch all users for owner filter options
  const allUsersQuery = useList({
    resource: "users",
    pagination: { pageSize: 100 },
  });

  const ownerOptions = React.useMemo(() => {
    const users = allUsersQuery.result?.data || [];
    return users.map((u: any) => ({ label: u.name || u.email, value: u.id }));
  }, [allUsersQuery.result?.data]);

  // Sync owner filter back to URL
  const handleOwnerFilterChange = (values: string[] | undefined) => {
    setOwnerFilter(values);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete("owner");
    if (values && values.length > 0) {
      values.forEach((v) => newParams.append("owner", v));
    }
    setSearchParams(newParams, { replace: true });
  };

  // Delete mutations
  const { mutate: deleteTenant } = useDelete();
  const { mutate: deleteManyTenants } = useDeleteMany();

  const handleDelete = React.useCallback(
    (id: string) => {
      deleteTenant({
        resource: "tenants",
        id,
      });
    },
    [deleteTenant]
  );

  // Table hook with TanStack Table integration
  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "tenants",
      pagination: {
        pageSize: 25,
      },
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

  // Apply status filter
  React.useEffect(() => {
    const statusColumn = reactTable.getColumn("status");
    if (statusColumn) {
      statusColumn.setFilterValue(statusFilter);
    }
  }, [statusFilter, reactTable]);

  // Apply environment filter
  React.useEffect(() => {
    const environmentColumn = reactTable.getColumn("environment");
    if (environmentColumn) {
      environmentColumn.setFilterValue(environmentFilter);
    }
  }, [environmentFilter, reactTable]);

  // Apply tenant type filter
  React.useEffect(() => {
    const tenantTypeColumn = reactTable.getColumn("tenant_type");
    if (tenantTypeColumn) {
      tenantTypeColumn.setFilterValue(tenantTypeFilter);
    }
  }, [tenantTypeFilter, reactTable]);

  // Apply owner filter
  React.useEffect(() => {
    const ownerColumn = reactTable.getColumn("virgo_user_owner_user_id");
    if (ownerColumn) {
      ownerColumn.setFilterValue(ownerFilter);
    }
  }, [ownerFilter, reactTable]);

  // Resolve related entity names
  const tenantData = React.useMemo(
    () => tableQuery.data?.data || [],
    [tableQuery.data?.data]
  );

  const usersQuery = useMany({
    resource: "users",
    ids: tenantData
      .map((tenant: any) => tenant.virgo_user_owner_user_id)
      .filter(Boolean),
    queryOptions: {
      enabled: tenantData.length > 0,
    },
  });

  const enterprisesQuery = useMany({
    resource: "customers/enterprises",
    ids: tenantData.map((tenant: any) => tenant.enterprise_id).filter(Boolean),
    queryOptions: {
      enabled: tenantData.length > 0,
    },
  });

  const usersData = React.useMemo(
    () => usersQuery.result.data || [],
    [usersQuery.result.data]
  );
  const enterprisesData = React.useMemo(
    () => enterprisesQuery.result.data || [],
    [enterprisesQuery.result.data]
  );

  // Get tenant IDs from the currently loaded rows for BTG lookup
  const tenantIds = React.useMemo(
    () => tenantData.map((t: any) => t.id).filter(Boolean) as string[],
    [tenantData]
  );

  // Fetch active BTG requests for the visible page tenants in a single query
  const activeBtgQuery = useList({
    resource: "btg_requests",
    filters: [
      { field: "tenant_id", operator: "in", value: tenantIds },
      {
        field: "status",
        operator: "in",
        value: ["ACTIVE", "PENDING", "APPROVED"],
      },
    ],
    pagination: { pageSize: 100 },
    queryOptions: { enabled: tenantIds.length > 0 },
  });

  const activeBtgTenantIds = React.useMemo(
    () =>
      new Set(
        (activeBtgQuery.result?.data ?? []).map((r: any) => r.tenant_id as string)
      ),
    [activeBtgQuery.result?.data]
  );

  // Set table meta with related data and handlers
  React.useEffect(() => {
    reactTable.options.meta = {
      users: usersData,
      enterprises: enterprisesData,
      activeBtgTenantIds,
      handleDelete,
    };
  }, [usersData, enterprisesData, activeBtgTenantIds, handleDelete, reactTable]);

  // Bulk delete handler
  const handleBulkDelete = (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to delete ${ids.length} tenant${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    deleteManyTenants(
      {
        resource: "tenants",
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
      "tenants-export"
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
            placeholder="Search tenants..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <MultiSelectFilter
          title="Status"
          options={[
            { label: "Requested", value: "Requested" },
            { label: "Under Construction", value: "Under Construction" },
            { label: "Active", value: "Active" },
            { label: "Inactive", value: "Inactive" },
            { label: "Expired", value: "Expired" },
            { label: "Deleted", value: "Deleted" },
            { label: "Under Maintenance", value: "Under Maintenance" },
          ]}
          selectedValues={statusFilter || []}
          onSelectionChange={setStatusFilter}
        />
        <MultiSelectFilter
          title="Environment"
          options={[
            { label: "Production", value: "Production" },
            { label: "Development", value: "Development" },
            { label: "Testing", value: "Testing" },
            { label: "Staging", value: "Staging" },
          ]}
          selectedValues={environmentFilter || []}
          onSelectionChange={setEnvironmentFilter}
        />
        <MultiSelectFilter
          title="Type"
          options={[
            { label: "Customer", value: "Customer" },
            { label: "Partner", value: "Partner" },
            { label: "Internal", value: "Internal" },
          ]}
          selectedValues={tenantTypeFilter || []}
          onSelectionChange={setTenantTypeFilter}
        />
        {ownerOptions.length > 0 && (
          <MultiSelectFilter
            title="Owner"
            options={ownerOptions}
            selectedValues={ownerFilter || []}
            onSelectionChange={handleOwnerFilterChange}
          />
        )}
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
      const id = row.original.id;
      return (
        <Link
          to={`/tenants/show/${id}`}
          className="font-medium text-primary hover:underline"
        >
          {name}
        </Link>
      );
    },
    meta: {
      pinned: "left",
    },
  },
  // Status column
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row, table }) => {
      const status = row.getValue("status") as string;
      const tenantId = row.original.id as string;
      const meta = table.options.meta as any;
      const hasBtg = meta?.activeBtgTenantIds?.has(tenantId);
      return (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={status} />
          {hasBtg && (
            <Tooltip>
              <TooltipTrigger asChild>
                <ShieldAlert
                  className="h-3.5 w-3.5 text-green-600 dark:text-green-400"
                  aria-label="BTG access active"
                />
              </TooltipTrigger>
              <TooltipContent>Break-the-Glass access active</TooltipContent>
            </Tooltip>
          )}
        </div>
      );
    },
    size: 160,
  },
  // Environment column
  {
    accessorKey: "environment",
    header: "Environment",
    cell: ({ row }) => {
      const environment = row.getValue("environment") as string;
      return <StatusBadge status={environment} />;
    },
    size: 140,
  },
  // Tenant Type column
  {
    accessorKey: "tenant_type",
    header: "Type",
    cell: ({ row }) => {
      const type = row.getValue("tenant_type") as string;
      return <span>{type}</span>;
    },
    size: 120,
  },
  // Platform ID column
  {
    accessorKey: "platform_id",
    header: "Platform ID",
    cell: ({ row }) => {
      const platformId = row.getValue("platform_id") as string;
      return (
        <span title={platformId} className="truncate block">
          {platformId}
        </span>
      );
    },
    size: 160,
  },
  // Ailevate Owner column
  {
    accessorKey: "virgo_user_owner_user_id",
    header: "Owner",
    cell: ({ row, table }) => {
      const ownerId = row.getValue("virgo_user_owner_user_id") as string;
      // Access users data from table meta (will be set via useMany)
      const users = (table.options.meta as any)?.users || [];
      const owner = users.find((u: any) => u.id === ownerId);
      return <span>{owner?.name || ownerId || "N/A"}</span>;
    },
    filterFn: (row, columnId, filterValue) => {
      if (!filterValue || filterValue.length === 0) return true;
      const ownerId = row.getValue(columnId) as string;
      return filterValue.includes(ownerId);
    },
    size: 150,
  },
  // Enterprise column
  {
    accessorKey: "enterprise_id",
    header: "Enterprise",
    cell: ({ row, table }) => {
      const enterpriseId = row.getValue("enterprise_id") as string;
      // Access enterprises data from table meta
      const enterprises = (table.options.meta as any)?.enterprises || [];
      const enterprise = enterprises.find((e: any) => e.id === enterpriseId);
      if (!enterpriseId) return <span>N/A</span>;
      return (
        <Link
          to={`/enterprises/show/${enterpriseId}`}
          className="text-primary hover:underline"
        >
          {enterprise?.name || enterpriseId}
        </Link>
      );
    },
    size: 150,
  },
  // Expiration Date column
  {
    accessorKey: "expiration_date",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Expiration</span>
        <DataTableSorter column={column} />
      </div>
    ),
    cell: ({ row }) => {
      const date = row.getValue("expiration_date") as string;
      if (!date) return <span className="text-muted-foreground">N/A</span>;
      return <span>{new Date(date).toLocaleDateString()}</span>;
    },
    size: 130,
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
  // Actions column
  {
    id: "actions",
    header: "",
    cell: ({ row, table }) => {
      const tenant = row.original;
      const id = tenant.id;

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
            <DropdownMenuItem asChild>
              <Link to={`/tenants/show/${id}`}>View details</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={`/tenants/edit/${id}`}>Edit</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                if (
                  confirm(`Are you sure you want to delete tenant "${tenant.name}"?`)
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
