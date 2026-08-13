import { useDataProvider, useInvalidate, useMany } from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import type { BaseRecord } from "@refinedev/core";
import { Check, ClipboardCheck, XIcon } from "lucide-react";
import * as React from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { ApprovalDetailDrawer } from "@/components/custom/approval-detail-drawer";
import { BulkActionToolbar } from "@/components/custom/bulk-action-toolbar";
import { StatusBadge } from "@/components/custom/status-badge";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { DataTableSorter } from "@/components/refine-ui/data-table/data-table-sorter";
import { ListView, ListViewHeader } from "@/components/refine-ui/views/list-view";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/use-permissions";
import { formatDate } from "@/lib/format-date";

type ActiveTab = "pending" | "all";

// Context for lookup maps — lets cell components re-render when maps update
const LookupContext = React.createContext<{
  userMap: Map<string, string>;
  tenantMap: Map<string, string>;
}>({ userMap: new Map(), tenantMap: new Map() });

/** Cell component that resolves requester UUID to display name via context */
function RequesterCell({ userId }: { userId: string }) {
  const { userMap } = React.useContext(LookupContext);
  return <span>{userMap.get(userId) || userId || "Unknown"}</span>;
}

/** Cell component that resolves tenant UUID to display name via context */
function TenantCell({ tenantId }: { tenantId: string }) {
  const { tenantMap } = React.useContext(LookupContext);
  return <span>{tenantMap.get(tenantId) || tenantId || "\u2014"}</span>;
}

// Column definitions — module-level const, outside component
const columns: ColumnDef<BaseRecord>[] = [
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
  {
    id: "short_id",
    accessorKey: "short_id",
    header: "Request ID",
    size: 140,
    cell: ({ row, table: tbl }) => {
      const meta = tbl.options.meta as
        | { onRowClick?: (row: BaseRecord) => void }
        | undefined;
      return (
        <button
          type="button"
          className="font-mono text-xs text-primary hover:underline cursor-pointer"
          onClick={() => meta?.onRowClick?.(row.original)}
        >
          {String(row.getValue("short_id") || "\u2014")}
        </button>
      );
    },
  },
  {
    id: "requester_user_id",
    accessorKey: "requester_user_id",
    header: "Requester",
    size: 180,
    cell: ({ row }) => (
      <RequesterCell userId={row.original.requester_user_id as string} />
    ),
  },
  {
    id: "tenant_id",
    accessorKey: "tenant_id",
    header: "Tenant",
    size: 180,
    cell: ({ row }) => <TenantCell tenantId={row.original.tenant_id as string} />,
  },
  {
    id: "priority",
    accessorKey: "priority",
    header: "Priority",
    size: 100,
    cell: ({ getValue }) => <span>{String(getValue() || "\u2014")}</span>,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    size: 130,
    cell: ({ getValue }) => <StatusBadge status={String(getValue())} />,
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    header: ({ column }) => (
      <div className="flex items-center gap-1">
        <span>Submitted</span>
        <DataTableSorter column={column} />
      </div>
    ),
    size: 140,
    cell: ({ getValue }) => (
      <span className="text-sm text-muted-foreground">
        {formatDate(String(getValue() || ""))}
      </span>
    ),
  },
  {
    id: "view",
    header: () => null,
    size: 60,
    enableSorting: false,
    cell: ({ row, table: tbl }) => (
      <button
        type="button"
        className="text-xs text-primary hover:underline cursor-pointer"
        onClick={() => {
          const meta = tbl.options.meta as
            | { onRowClick?: (row: BaseRecord) => void }
            | undefined;
          meta?.onRowClick?.(row.original);
        }}
      >
        View
      </button>
    ),
  },
];

export function ApprovalsListPage() {
  const navigate = useNavigate();
  const { isManager, isLoading: permissionsLoading } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const dataProvider = useDataProvider();
  const invalidate = useInvalidate();

  const [activeTab, setActiveTab] = React.useState<ActiveTab>("pending");
  const [selectedRequestId, setSelectedRequestId] = React.useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [isBulkActioning, setIsBulkActioning] = React.useState(false);

  // Redirect non-managers
  React.useEffect(() => {
    if (!permissionsLoading && !isManager) {
      navigate("/", { replace: true });
    }
  }, [permissionsLoading, isManager, navigate]);

  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "btg_requests",
      pagination: { pageSize: 25 },
      sorters: { initial: [{ field: "created_at", order: "desc" }] },
      filters: {
        initial: [{ field: "status", operator: "eq", value: "PENDING" }],
      },
    },
    meta: {
      onRowClick: (row: BaseRecord) => {
        setSelectedRequestId(String(row.id));
        setIsDrawerOpen(true);
      },
    },
  });

  const {
    reactTable,
    refineCore: { tableQuery, setFilters },
  } = table;

  // Apply tab filter — server-side via setFilters
  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    reactTable.resetRowSelection();
    if (tab === "pending") {
      setFilters([{ field: "status", operator: "eq", value: "PENDING" }], "replace");
    } else {
      setFilters([], "replace");
    }
  };

  // Resolve related entity names via useMany
  const tableData = React.useMemo(
    () => tableQuery.data?.data || [],
    [tableQuery.data?.data]
  );

  const requesterIds = React.useMemo(
    () => [
      ...new Set(tableData.map((r: BaseRecord) => r.requester_user_id).filter(Boolean)),
    ],
    [tableData]
  );

  const tenantIds = React.useMemo(
    () => [...new Set(tableData.map((r: BaseRecord) => r.tenant_id).filter(Boolean))],
    [tableData]
  );

  const usersQuery = useMany({
    resource: "users",
    ids: requesterIds as string[],
    queryOptions: { enabled: requesterIds.length > 0 },
  });

  const tenantsQuery = useMany({
    resource: "tenants",
    ids: tenantIds as string[],
    queryOptions: { enabled: tenantIds.length > 0 },
  });

  const userMap = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const u of usersQuery.result?.data || []) {
      m.set(String(u.id), (u.name as string) || (u.email as string) || "");
    }
    return m;
  }, [usersQuery.result?.data]);

  const tenantMap = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const t of tenantsQuery.result?.data || []) {
      m.set(String(t.id), (t.name as string) || "");
    }
    return m;
  }, [tenantsQuery.result?.data]);

  const lookupValue = React.useMemo(
    () => ({ userMap, tenantMap }),
    [userMap, tenantMap]
  );

  // Deep link handling — /approvals?request=BTG-XXXX
  React.useEffect(() => {
    const requestParam = searchParams.get("request");
    if (!requestParam) return;

    const fetchRequest = async () => {
      try {
        const result = await dataProvider().custom!({
          url: `/api/v1/btg_requests?btg_request_id=eq:${requestParam}&page_size=1`,
          method: "get",
        });
        const items = (result.data as any)?.items;
        const found = items?.[0];

        if (found) {
          const tab: ActiveTab = found.status === "PENDING" ? "pending" : "all";
          if (tab !== activeTab) {
            handleTabChange(tab);
          }
          setSelectedRequestId(String(found.id));
          setIsDrawerOpen(true);
        } else {
          toast.warning(`Request ${requestParam} not found`);
        }
      } catch {
        toast.warning(`Request ${requestParam} not found`);
      } finally {
        setSearchParams({}, { replace: true });
      }
    };

    fetchRequest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isReadOnly = activeTab === "all";

  const handleActionComplete = () => {
    tableQuery.refetch();
  };

  // Bulk approve handler — calls /approve for each selected request
  const handleBulkApprove = async (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to approve ${ids.length} request${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    setIsBulkActioning(true);
    const results = await Promise.allSettled(
      ids.map((id) =>
        dataProvider()!.custom!({
          url: `/api/v1/btg_requests/${id}/approve`,
          method: "post",
        })
      )
    );

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    if (failed === 0) {
      toast.success(`${succeeded} request${succeeded === 1 ? "" : "s"} approved`);
    } else {
      toast.warning(`${succeeded} approved, ${failed} failed`);
    }

    invalidate({ resource: "btg_requests", invalidates: ["list"] });
    tableQuery.refetch();
    clearSelection();
    setIsBulkActioning(false);
  };

  // Bulk decline handler — calls /decline for each selected request
  const handleBulkDecline = async (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to decline ${ids.length} request${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    setIsBulkActioning(true);
    const results = await Promise.allSettled(
      ids.map((id) =>
        dataProvider()!.custom!({
          url: `/api/v1/btg_requests/${id}/decline`,
          method: "post",
        })
      )
    );

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    if (failed === 0) {
      toast.success(`${succeeded} request${succeeded === 1 ? "" : "s"} declined`);
    } else {
      toast.warning(`${succeeded} declined, ${failed} failed`);
    }

    invalidate({ resource: "btg_requests", invalidates: ["list"] });
    tableQuery.refetch();
    clearSelection();
    setIsBulkActioning(false);
  };

  if (permissionsLoading) {
    return null;
  }

  if (!isManager) {
    return null;
  }

  return (
    <LookupContext.Provider value={lookupValue}>
      <ListView>
        <ListViewHeader title="Approvals" />

        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Review and act on pending access requests from your team.
          </span>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => handleTabChange(v as ActiveTab)}>
          <TabsList>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>

        <DataTable
          table={table}
          density="compact"
          renderBulkActions={
            !isReadOnly
              ? ({ selectedCount, clearSelection }) => (
                  <BulkActionToolbar
                    selectedCount={selectedCount}
                    onClearSelection={clearSelection}
                  >
                    <Button
                      variant="default"
                      size="sm"
                      className="h-8"
                      disabled={isBulkActioning}
                      onClick={() => handleBulkApprove(clearSelection)}
                    >
                      <Check className="mr-2 h-4 w-4" />
                      {isBulkActioning ? "Processing..." : "Approve"}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-8"
                      disabled={isBulkActioning}
                      onClick={() => handleBulkDecline(clearSelection)}
                    >
                      <XIcon className="mr-2 h-4 w-4" />
                      {isBulkActioning ? "Processing..." : "Decline"}
                    </Button>
                  </BulkActionToolbar>
                )
              : undefined
          }
        />

        <ApprovalDetailDrawer
          requestId={selectedRequestId}
          open={isDrawerOpen}
          onOpenChange={(open) => {
            setIsDrawerOpen(open);
            if (!open) setSelectedRequestId(null);
          }}
          onActionComplete={handleActionComplete}
          isReadOnly={isReadOnly}
        />
      </ListView>
    </LookupContext.Provider>
  );
}
