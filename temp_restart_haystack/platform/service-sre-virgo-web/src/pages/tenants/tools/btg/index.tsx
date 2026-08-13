import * as React from "react";
import { useNavigate, useLocation, useParams } from "react-router";
import {
  useList,
  useOne,
  useDataProvider,
  useDeleteMany,
  useGetIdentity,
  useInvalidate,
} from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import type { BaseRecord } from "@refinedev/core";
import {
  ShieldAlert,
  Clock,
  Plus,
  Search,
  MoreHorizontal,
  Eye,
  XCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { BulkActionToolbar } from "@/components/custom/bulk-action-toolbar";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { MultiSelectFilter } from "@/components/custom/multi-select-filter";
import { StatusBadge } from "@/components/custom/status-badge";
import { BtgDetailDrawer } from "@/components/custom/btg-detail-drawer";
import { BtgRequestSheet } from "@/components/custom/btg-request-sheet";
import { exportAsCsv } from "@/lib/export-csv";
import { formatDate } from "@/lib/format-date";
import { usePermissions } from "@/hooks/use-permissions";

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
    id: "requester_user_id",
    accessorKey: "requester_user_id",
    header: "Requester",
    size: 180,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.original.requester_user_id));
    },
    cell: ({ row, table: tbl }) => {
      const meta = tbl.options.meta as
        | { users?: BaseRecord[]; onRowClick?: (row: BaseRecord) => void }
        | undefined;
      const users = meta?.users;
      const userId = row.original.requester_user_id;
      const user = users?.find((u) => u.id === userId);
      const name =
        (user?.name as string) ||
        (user?.email as string) ||
        (userId as string) ||
        "Unknown";
      return (
        <button
          type="button"
          className="text-left font-medium text-primary hover:underline cursor-pointer"
          onClick={() => meta?.onRowClick?.(row.original)}
        >
          {name}
        </button>
      );
    },
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    size: 130,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.getValue("status")));
    },
    cell: ({ getValue }) => <StatusBadge status={String(getValue())} />,
  },
  {
    id: "priority",
    accessorKey: "priority",
    header: "Priority",
    size: 100,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.getValue("priority")));
    },
  },
  {
    id: "duration_minutes",
    accessorKey: "duration_minutes",
    header: "Duration",
    size: 100,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.getValue("duration_minutes")));
    },
    cell: ({ getValue }) => {
      const mins = Number(getValue());
      if (mins >= 60) return `${mins / 60}h`;
      return `${mins}m`;
    },
  },
  {
    id: "reason",
    accessorKey: "reason",
    header: "Reason",
    size: 250,
    filterFn: "includesString",
    cell: ({ getValue }) => {
      const reason = String(getValue() || "");
      return reason.length > 80 ? `${reason.slice(0, 80)}...` : reason;
    },
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    header: "Created",
    size: 160,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      const date = new Date(String(row.getValue("created_at")));
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return filterValue.some((range) => {
        if (range === "today") return date >= startOfToday;
        if (range === "7d")
          return date >= new Date(startOfToday.getTime() - 6 * 86400000);
        if (range === "30d")
          return date >= new Date(startOfToday.getTime() - 29 * 86400000);
        return false;
      });
    },
    cell: ({ getValue }) => formatDate(String(getValue())),
  },
  {
    id: "actions",
    header: () => null,
    size: 60,
    enableSorting: false,
    cell: ({ row, table: tbl }) => {
      const meta = tbl.options.meta as
        | {
            onRowClick?: (row: BaseRecord) => void;
            onCancelRequest?: (row: BaseRecord) => void;
            onDeleteRequest?: (row: BaseRecord) => void;
            isAdmin?: boolean;
          }
        | undefined;
      const rowStatus = String(row.original.status || "");
      const canCancel = ["PENDING", "APPROVED", "ACTIVE"].includes(rowStatus);

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">Open menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => meta?.onRowClick?.(row.original)}>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            {canCancel && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => meta?.onCancelRequest?.(row.original)}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Cancel
              </DropdownMenuItem>
            )}
            {meta?.isAdmin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => meta?.onDeleteRequest?.(row.original)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export function BtgToolView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { canAccessBTGTool, isAdmin, isLoading: permissionsLoading } = usePermissions();
  const { data: identity } = useGetIdentity<{ user_id?: string }>();
  const dataProvider = useDataProvider()();
  const invalidate = useInvalidate();
  const { mutate: deleteManyRequests } = useDeleteMany();
  const [isClosing, setIsClosing] = React.useState(false);
  const [selectedRequest, setSelectedRequest] = React.useState<BaseRecord | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<BaseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<BaseRecord | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");
  const previousStatusRef = React.useRef<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [requesterFilter, setRequesterFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [statusFilter, setStatusFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [priorityFilter, setPriorityFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [durationFilter, setDurationFilter] = React.useState<string[] | undefined>(
    undefined
  );
  const [createdFilter, setCreatedFilter] = React.useState<string[] | undefined>(
    undefined
  );

  // Auto-open Sheet when navigating to /tools/btg/new
  const isNewRoute = location.pathname.endsWith("/new");
  const [sheetOpen, setSheetOpen] = React.useState(isNewRoute);

  // Redirect to tools grid if user lacks BTG access
  React.useEffect(() => {
    if (!permissionsLoading && !canAccessBTGTool) {
      navigate(`/tenants/show/${id}/tools`, { replace: true });
    }
  }, [permissionsLoading, canAccessBTGTool, navigate, id]);

  // Sync Sheet state with route
  React.useEffect(() => {
    if (isNewRoute && !sheetOpen) {
      setSheetOpen(true);
    }
  }, [isNewRoute, sheetOpen]);

  const handleSheetChange = (open: boolean) => {
    setSheetOpen(open);
    if (!open && isNewRoute) {
      // Navigate back to /tools/btg when Sheet closes
      navigate(`/tenants/show/${id}/tools/btg`, { replace: true });
    }
  };

  const usersQuery = useList({
    resource: "users",
    pagination: { pageSize: 100 },
  });

  const requesterOptions = React.useMemo(() => {
    const users = usersQuery.result?.data || [];
    return users.map((u) => ({
      label: String(u.name || u.email || u.id),
      value: String(u.id),
    }));
  }, [usersQuery.result?.data]);

  const activePendingQuery = useList({
    resource: "btg_requests",
    filters: [
      { field: "tenant_id", operator: "eq", value: id },
      { field: "status", operator: "in", value: "PENDING,ACTIVE" },
    ],
    pagination: { pageSize: 10 },
  });

  const activePendingItems = activePendingQuery.result?.data || [];
  const activeRequest = activePendingItems.find(
    (r: BaseRecord) => r.status === "ACTIVE"
  );
  const pendingRequest = activePendingItems.find(
    (r: BaseRecord) => r.status === "PENDING"
  );

  // Resolve requester name for the active session banner
  const activeRequesterQuery = useOne({
    resource: "users",
    id: activeRequest?.requester_user_id as string,
    queryOptions: { enabled: !!activeRequest?.requester_user_id },
  });
  const activeRequester = activeRequesterQuery.result;
  const activeRequesterName =
    (activeRequester?.name as string) ||
    (activeRequester?.email as string) ||
    String(activeRequest?.requester_user_id ?? "");

  // Derive the most prominent current status for screen reader announcements
  const currentStatus = activeRequest
    ? String(activeRequest.status)
    : pendingRequest
      ? String(pendingRequest.status)
      : null;

  // Announce status transitions to screen readers via aria-live region
  React.useEffect(() => {
    if (
      currentStatus &&
      previousStatusRef.current !== null &&
      currentStatus !== previousStatusRef.current
    ) {
      const formatted = currentStatus.toLowerCase().replace(/_/g, " ");
      setLiveAnnouncement(`BTG request status changed to ${formatted}`);
    }
    previousStatusRef.current = currentStatus;
  }, [currentStatus]);

  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "btg_requests",
      pagination: { pageSize: 25 },
      filters: {
        permanent: [{ field: "tenant_id", operator: "eq", value: id }],
      },
      sorters: {
        initial: [{ field: "created_at", order: "desc" }],
      },
    },
    meta: {
      users: usersQuery.result?.data || [],
      onRowClick: (row: BaseRecord) => setSelectedRequest(row),
      onCancelRequest: (row: BaseRecord) => setCancelTarget(row),
      onDeleteRequest: (row: BaseRecord) => setDeleteTarget(row),
      isAdmin,
    },
  });

  const { reactTable } = table;

  // Wire all filters to their respective columns
  React.useEffect(() => {
    reactTable.getColumn("reason")?.setFilterValue(search || undefined);
  }, [search, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("requester_user_id")?.setFilterValue(requesterFilter);
  }, [requesterFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("status")?.setFilterValue(statusFilter);
  }, [statusFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("priority")?.setFilterValue(priorityFilter);
  }, [priorityFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("duration_minutes")?.setFilterValue(durationFilter);
  }, [durationFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("created_at")?.setFilterValue(createdFilter);
  }, [createdFilter, reactTable]);

  const handleCloseAccess = async (requestId: string) => {
    setIsClosing(true);
    try {
      const response = await dataProvider.custom!({
        url: `/api/v1/btg_requests/${requestId}/close`,
        method: "post",
      });
      const data = response?.data as { status: string; error?: string };
      if (data?.status === "CLOSED") {
        toast.success("Production access closed successfully");
        await invalidate({ resource: "btg_requests", invalidates: ["list"] });
      } else if (data?.error) {
        toast.error(data.error);
      }
    } catch {
      toast.error("Failed to close access. Please try again.");
    } finally {
      setIsClosing(false);
    }
  };

  const handleCancelRequest = async (request: BaseRecord) => {
    const requestStatus = String(request.status || "");
    try {
      if (requestStatus === "ACTIVE") {
        await dataProvider.custom!({
          url: `/api/v1/btg_requests/${request.id}/close`,
          method: "post",
        });
      } else {
        await dataProvider.custom!({
          url: `/api/v1/btg_requests/${request.id}`,
          method: "patch",
          payload: {
            status: "CLOSED",
            actor_user_id: identity?.user_id || null,
          },
        });
      }
      toast.success("BTG request cancelled");
      await invalidate({ resource: "btg_requests", invalidates: ["list"] });
    } catch {
      toast.error("Failed to cancel request. Please try again.");
    } finally {
      setCancelTarget(null);
    }
  };

  const handleDeleteRequest = async (request: BaseRecord) => {
    try {
      await dataProvider.deleteOne!({
        resource: "btg_requests",
        id: String(request.id),
      });
      toast.success("BTG request deleted");
      await invalidate({ resource: "btg_requests", invalidates: ["list"] });
    } catch {
      toast.error("Failed to delete request. Please try again.");
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleBulkDelete = (clearSelection: () => void) => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const ids = selectedRows.map((row) => row.original.id as string);
    if (ids.length === 0) return;

    if (
      !confirm(
        `Are you sure you want to delete ${ids.length} BTG request${ids.length === 1 ? "" : "s"}?`
      )
    )
      return;

    deleteManyRequests(
      { resource: "btg_requests", ids },
      { onSuccess: () => clearSelection() }
    );
  };

  const handleBulkExport = () => {
    const selectedRows = reactTable.getFilteredSelectedRowModel().rows;
    const users = usersQuery.result?.data || [];
    const data = selectedRows.map((row) => {
      const r = row.original;
      const user = users.find((u) => u.id === r.requester_user_id);
      const requesterName =
        (user?.name as string) ||
        (user?.email as string) ||
        String(r.requester_user_id);
      return {
        short_id: r.short_id,
        requester: requesterName,
        status: r.status,
        priority: r.priority,
        duration_minutes: r.duration_minutes,
        reason: r.reason,
        created_at: r.created_at,
      };
    });
    exportAsCsv(data as Record<string, unknown>[], "btg-requests-export");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Screen reader announcements for BTG status transitions */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <div>
        <h2 className="text-lg font-semibold">Break the Glass</h2>
        <p className="text-sm text-muted-foreground">
          Request temporary elevated access to production resources.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <MultiSelectFilter
          title="Requester"
          options={requesterOptions}
          selectedValues={requesterFilter || []}
          onSelectionChange={setRequesterFilter}
        />
        <MultiSelectFilter
          title="Status"
          options={[
            { label: "Pending", value: "PENDING" },
            { label: "Approved", value: "APPROVED" },
            { label: "Active", value: "ACTIVE" },
            { label: "Declined", value: "DECLINED" },
            { label: "Expired", value: "EXPIRED" },
            { label: "Failed", value: "FAILED" },
            { label: "Closed", value: "CLOSED" },
            { label: "Auto expired", value: "AUTO_EXPIRED" },
          ]}
          selectedValues={statusFilter || []}
          onSelectionChange={setStatusFilter}
        />
        <MultiSelectFilter
          title="Priority"
          options={[
            { label: "Low", value: "Low" },
            { label: "Medium", value: "Medium" },
            { label: "High", value: "High" },
            { label: "Critical", value: "Critical" },
          ]}
          selectedValues={priorityFilter || []}
          onSelectionChange={setPriorityFilter}
        />
        <MultiSelectFilter
          title="Duration"
          options={[
            { label: "30 minutes", value: "30" },
            { label: "1 hour", value: "60" },
            { label: "2 hours", value: "120" },
            { label: "4 hours", value: "240" },
            { label: "8 hours", value: "480" },
          ]}
          selectedValues={durationFilter || []}
          onSelectionChange={setDurationFilter}
        />
        <MultiSelectFilter
          title="Created"
          options={[
            { label: "Today", value: "today" },
            { label: "Last 7 days", value: "7d" },
            { label: "Last 30 days", value: "30d" },
          ]}
          selectedValues={createdFilter || []}
          onSelectionChange={setCreatedFilter}
        />
        <Button className="ml-auto" onClick={() => setSheetOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Request
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {activeRequest && (
          <Alert className="border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400">
            <ShieldAlert className="h-4 w-4" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <AlertTitle>Active BTG Session</AlertTitle>
                <AlertDescription>
                  Access is currently active for this tenant. Requested by{" "}
                  {activeRequesterName}. Duration:{" "}
                  {Number(activeRequest.duration_minutes) >= 60
                    ? `${Number(activeRequest.duration_minutes) / 60}h`
                    : `${Number(activeRequest.duration_minutes)}m`}
                  .
                </AlertDescription>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" disabled={isClosing}>
                    {isClosing ? "Closing..." : "Close Access"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Close Production Access</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will immediately revoke your production access. Continue?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleCloseAccess(String(activeRequest.id))}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Close Access
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </Alert>
        )}
        {pendingRequest && (
          <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <Clock className="h-4 w-4" />
            <AlertTitle>Request Pending Approval</AlertTitle>
            <AlertDescription>
              A BTG request is waiting for manager approval. Submitted{" "}
              {formatDate(String(pendingRequest.created_at))}.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <DataTable
        table={table}
        renderBulkActions={({ selectedCount, clearSelection }) => (
          <BulkActionToolbar
            selectedCount={selectedCount}
            onExport={handleBulkExport}
            onDelete={isAdmin ? () => handleBulkDelete(clearSelection) : undefined}
            onClearSelection={clearSelection}
          />
        )}
      />

      <BtgDetailDrawer
        request={selectedRequest}
        open={!!selectedRequest}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null);
        }}
      />

      <BtgRequestSheet
        tenantId={id || ""}
        open={sheetOpen}
        onOpenChange={handleSheetChange}
      />

      <AlertDialog
        open={!!cancelTarget}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel BTG Request</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel the {String(cancelTarget?.status || "").toLowerCase()}{" "}
              BTG request. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Request</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => cancelTarget && handleCancelRequest(cancelTarget)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancel Request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete BTG Request</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this BTG request and all associated data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Request</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && handleDeleteRequest(deleteTarget)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
