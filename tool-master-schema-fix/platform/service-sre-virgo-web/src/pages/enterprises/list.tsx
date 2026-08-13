import { BulkActionToolbar } from "@/components/custom/bulk-action-toolbar";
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
import { useDeleteMany, useList } from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { Landmark, MoreHorizontal, Plus, Search } from "lucide-react";
import * as React from "react";
import { Link } from "react-router";
import { EnterpriseDeleteDialog } from "@/components/custom/enterprise-delete-dialog";

export const ListEnterprise = () => {
  // Search state
  const [search, setSearch] = React.useState("");

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = React.useState<{
    id: string;
    name: string;
  } | null>(null);

  // Table hook with TanStack Table integration
  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "customers/enterprises",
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

  // Get enterprise data for counts
  const enterpriseData = tableQuery.data?.data || [];

  // Fetch tenants to count by enterprise_id
  const tenantsQuery = useList({
    resource: "tenants",
    pagination: { pageSize: 100 },
    queryOptions: {
      enabled: enterpriseData.length > 0,
    },
  });

  // Fetch contacts to count by enterprise_id
  const contactsQuery = useList({
    resource: "customers/contacts",
    pagination: { pageSize: 100 },
    queryOptions: {
      enabled: enterpriseData.length > 0,
    },
  });

  // Build count maps
  const tenantCounts = React.useMemo(() => {
    const tenants = tenantsQuery.result?.data || [];
    const counts: Record<string, number> = {};
    tenants.forEach((tenant: any) => {
      if (tenant.enterprise_id) {
        counts[tenant.enterprise_id] = (counts[tenant.enterprise_id] || 0) + 1;
      }
    });
    return counts;
  }, [tenantsQuery.result?.data]);

  const contactCounts = React.useMemo(() => {
    const contacts = contactsQuery.result?.data || [];
    const counts: Record<string, number> = {};
    contacts.forEach((contact: any) => {
      if (contact.customer_enterprise_id) {
        counts[contact.customer_enterprise_id] =
          (counts[contact.customer_enterprise_id] || 0) + 1;
      }
    });
    return counts;
  }, [contactsQuery.result?.data]);

  // Set table meta with counts and delete handler (synchronous so cells read current values)
  reactTable.options.meta = {
    tenantCounts,
    contactCounts,
    setDeleteTarget,
  };

  // Delete mutation
  const { mutate: deleteManyEnterprises } = useDeleteMany();

  // Bulk delete handler
  const handleBulkDelete = (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to delete ${ids.length} enterprise${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    deleteManyEnterprises(
      {
        resource: "customers/enterprises",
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
      "enterprises-export"
    );
  };

  // Empty state - show when data is loaded, empty, and no search filter
  const showEmptyState =
    !tableQuery.isLoading && enterpriseData.length === 0 && !search;

  if (showEmptyState) {
    return (
      <ListView>
        <ListViewHeader canCreate={true} />
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="rounded-full bg-muted p-4">
            <Landmark className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-lg font-semibold">Create your first enterprise</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              Enterprises represent your customer organizations. Create one to start
              managing contacts and associating tenants.
            </p>
          </div>
          <Button asChild>
            <Link to="/enterprises/create">
              <Plus className="mr-2 h-4 w-4" />
              Create Enterprise
            </Link>
          </Button>
        </div>
      </ListView>
    );
  }

  return (
    <ListView>
      <ListViewHeader canCreate={true} />

      {/* Search toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search enterprises..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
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

      {/* Delete Dialog */}
      <EnterpriseDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        enterprise={deleteTarget}
        contactCount={deleteTarget ? contactCounts[deleteTarget.id] || 0 : 0}
        tenantCount={deleteTarget ? tenantCounts[deleteTarget.id] || 0 : 0}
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
          to={`/enterprises/show/${id}`}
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
  // Tenants count column
  {
    id: "tenant_count",
    header: "Tenants",
    cell: ({ row, table }) => {
      const id = row.original.id;
      const tenantCounts = (table.options.meta as any)?.tenantCounts || {};
      const count = tenantCounts[id] || 0;

      if (count > 0) {
        return (
          <Link
            to={`/enterprises/show/${id}#tenants`}
            className="text-primary hover:underline"
          >
            {count}
          </Link>
        );
      }

      return <span className="text-muted-foreground">0</span>;
    },
    enableSorting: false,
    size: 100,
  },
  // Contacts count column
  {
    id: "contact_count",
    header: "Contacts",
    cell: ({ row, table }) => {
      const id = row.original.id;
      const contactCounts = (table.options.meta as any)?.contactCounts || {};
      const count = contactCounts[id] || 0;

      if (count > 0) {
        return (
          <Link
            to={`/enterprises/show/${id}#contacts`}
            className="text-primary hover:underline"
          >
            {count}
          </Link>
        );
      }

      return <span className="text-muted-foreground">0</span>;
    },
    enableSorting: false,
    size: 100,
  },
  // CRM Ref column
  {
    accessorKey: "crm_external_ref",
    header: "CRM Ref",
    cell: ({ row }) => {
      const crmRef = row.getValue("crm_external_ref") as string;
      if (crmRef) {
        return <span className="truncate block">{crmRef}</span>;
      }
      return <span className="text-muted-foreground italic text-xs">Add from CRM</span>;
    },
    size: 150,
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
      const enterprise = row.original;
      const id = enterprise.id;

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
              <Link to={`/enterprises/show/${id}`}>View details</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={`/enterprises/edit/${id}`}>Edit</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                // Access delete handler from table meta
                const setDeleteTarget = (table.options.meta as any)?.setDeleteTarget;
                if (setDeleteTarget) {
                  setDeleteTarget({ id: String(id), name: enterprise.name });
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
