import * as React from "react";
import { useNavigate, useLocation, useParams, useOutletContext } from "react-router";
import {
  useCustom,
  useDataProvider,
  useGetIdentity,
  useInvalidate,
} from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import type { BaseRecord } from "@refinedev/core";
import {
  Ship,
  Plus,
  Search,
  MoreHorizontal,
  Eye,
  Trash2,
  GitBranch,
  ExternalLink,
  AlertTriangle,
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { MultiSelectFilter } from "@/components/custom/multi-select-filter";
import { StatusBadge } from "@/components/custom/status-badge";
import { Deploy2DevSheet } from "@/components/custom/deploy2dev-sheet";
import { Deploy2DevDetailDrawer } from "@/components/custom/deploy2dev-detail-drawer";
import { formatDate } from "@/lib/format-date";
import { usePermissions } from "@/hooks/use-permissions";

const DEPLOY2DEV_ALLOWED_PLATFORM_ID = "ailevate-dev";

type ToolsOutletContext = {
  status?: string | null;
  platform_id?: string | null;
};

const columns: ColumnDef<BaseRecord>[] = [
  {
    id: "requester_email",
    accessorKey: "requester_email",
    header: "Requester",
    size: 200,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.original.requester_email));
    },
    cell: ({ row, table: tbl }) => {
      const meta = tbl.options.meta as
        | { onRowClick?: (row: BaseRecord) => void }
        | undefined;
      return (
        <button
          type="button"
          className="text-left font-medium text-primary hover:underline"
          onClick={() => meta?.onRowClick?.(row.original)}
        >
          {String(
            row.original.requester_email || row.original.requester_user_id || "—"
          )}
        </button>
      );
    },
  },
  {
    id: "services",
    accessorKey: "services",
    header: "Services",
    size: 280,
    enableSorting: false,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      const services = (row.original.services as string[]) || [];
      return filterValue.some((v) => services.includes(v));
    },
    cell: ({ row }) => {
      const services = (row.original.services as string[]) || [];
      const visible = services.slice(0, 2);
      const remaining = services.length - visible.length;
      return (
        <div className="flex flex-wrap items-center gap-1">
          {visible.map((s) => (
            <span key={s} className="text-xs px-1.5 py-0.5 bg-muted rounded font-mono">
              {s}
            </span>
          ))}
          {remaining > 0 && (
            <span className="text-xs text-muted-foreground">+{remaining} more</span>
          )}
        </div>
      );
    },
  },
  {
    id: "pr_number",
    accessorKey: "pr_number",
    header: "PR",
    size: 110,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.getValue("pr_number")));
    },
    cell: ({ getValue }) => {
      const pr = String(getValue() || "");
      if (pr === "main") {
        return (
          <span className="inline-flex items-center gap-1 font-mono text-xs">
            <GitBranch className="h-3 w-3" /> main
          </span>
        );
      }
      return (
        <a
          href={`https://github.com/Ailevate-LLC/platform/pull/${pr}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          #{pr} <ExternalLink className="h-3 w-3" />
        </a>
      );
    },
  },
  {
    id: "branch_name",
    accessorKey: "branch_name",
    header: "Branch",
    size: 180,
    filterFn: "includesString",
    cell: ({ getValue }) => (
      <span className="font-mono text-xs">{String(getValue() || "—")}</span>
    ),
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    size: 200,
    filterFn: (row, _columnId, filterValue: string[]) => {
      if (!filterValue || filterValue.length === 0) return true;
      return filterValue.includes(String(row.getValue("status")));
    },
    cell: ({ getValue }) => <StatusBadge status={String(getValue())} />,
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
            onDeleteRequest?: (row: BaseRecord) => void;
            isAdmin?: boolean;
          }
        | undefined;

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
            {meta?.isAdmin && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => meta?.onDeleteRequest?.(row.original)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export function Deploy2DevToolView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const outletContext = useOutletContext<ToolsOutletContext | undefined>();
  const { isAdmin } = usePermissions();
  const { data: _identity } = useGetIdentity<{ user_id?: string }>();
  const dataProvider = useDataProvider()();
  const invalidate = useInvalidate();

  const [selected, setSelected] = React.useState<BaseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<BaseRecord | null>(null);
  const [search, setSearch] = React.useState("");
  const [requesterFilter, setRequesterFilter] = React.useState<string[] | undefined>();
  const [statusFilter, setStatusFilter] = React.useState<string[] | undefined>();
  const [createdFilter, setCreatedFilter] = React.useState<string[] | undefined>();

  // Route guard: redirect to /tools when platform_id mismatch
  React.useEffect(() => {
    if (
      outletContext?.platform_id &&
      outletContext.platform_id !== DEPLOY2DEV_ALLOWED_PLATFORM_ID
    ) {
      navigate(`/tenants/show/${id}/tools`, { replace: true });
    }
  }, [outletContext?.platform_id, navigate, id]);

  const isNewRoute = location.pathname.endsWith("/new");
  const [sheetOpen, setSheetOpen] = React.useState(isNewRoute);

  React.useEffect(() => {
    if (isNewRoute && !sheetOpen) {
      setSheetOpen(true);
    }
  }, [isNewRoute, sheetOpen]);

  const handleSheetChange = (open: boolean) => {
    setSheetOpen(open);
    if (!open && isNewRoute) {
      navigate(`/tenants/show/${id}/tools/deploy2dev`, { replace: true });
    }
  };

  const activeQuery = useCustom<{ id?: string }>({
    url: "/api/v1/deploy2dev/active",
    method: "get",
    queryOptions: { refetchInterval: 5000 },
  });
  const hasActive = !!activeQuery.result?.data?.id;

  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "deploy2dev_deployment_groups",
      pagination: { pageSize: 25 },
      filters: {
        permanent: [{ field: "tenant_id", operator: "eq", value: id }],
      },
      sorters: { initial: [{ field: "created_at", order: "desc" }] },
    },
    meta: {
      onRowClick: (row: BaseRecord) => setSelected(row),
      onDeleteRequest: (row: BaseRecord) => setDeleteTarget(row),
      isAdmin,
    },
  });

  const { reactTable } = table;

  React.useEffect(() => {
    reactTable.getColumn("branch_name")?.setFilterValue(search || undefined);
  }, [search, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("requester_email")?.setFilterValue(requesterFilter);
  }, [requesterFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("status")?.setFilterValue(statusFilter);
  }, [statusFilter, reactTable]);

  React.useEffect(() => {
    reactTable.getColumn("created_at")?.setFilterValue(createdFilter);
  }, [createdFilter, reactTable]);

  const allRows = React.useMemo(
    () => (table.refineCore.tableQuery?.data?.data as BaseRecord[] | undefined) || [],
    [table.refineCore.tableQuery?.data?.data]
  );

  const requesterOptions = React.useMemo(() => {
    const emails = Array.from(
      new Set(allRows.map((r) => String(r.requester_email || "")).filter(Boolean))
    );
    return emails.map((e) => ({ label: e, value: e }));
  }, [allRows]);

  const handleDelete = async (group: BaseRecord) => {
    try {
      await dataProvider.deleteOne!({
        resource: "deploy2dev_deployment_groups",
        id: String(group.id),
      });
      toast.success("Deployment group deleted");
      await invalidate({
        resource: "deploy2dev_deployment_groups",
        invalidates: ["list"],
      });
    } catch {
      toast.error("Failed to delete group");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Deploy to Dev</h2>
        <p className="text-sm text-muted-foreground">
          Trigger pipeline deployments of one or more services to the dev cluster from a
          pull request. Failures roll every previously-triggered service back.
        </p>
      </div>

      {hasActive && (
        <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Deployment in progress</AlertTitle>
          <AlertDescription>
            A Deploy2Dev group is currently running. New submissions are disabled until
            it reaches a terminal state.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by branch..."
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
            { label: "In progress", value: "IN_PROGRESS" },
            { label: "Triggered", value: "TRIGGERED" },
            { label: "Failed", value: "FAILED" },
            { label: "Rolled back", value: "PARTIAL_FAILURE_ROLLED_BACK" },
            { label: "Rollback failed", value: "ROLLBACK_FAILED" },
            { label: "Expired", value: "EXPIRED" },
          ]}
          selectedValues={statusFilter || []}
          onSelectionChange={setStatusFilter}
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
        <Button
          className="ml-auto"
          onClick={() => setSheetOpen(true)}
          disabled={hasActive}
        >
          <Plus className="mr-2 h-4 w-4" />
          {hasActive ? "Deployment running..." : "New deployment"}
        </Button>
      </div>

      <DataTable table={table} />

      {allRows.length === 0 && !table.refineCore.tableQuery?.isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          <Ship className="mx-auto h-10 w-10 mb-2 opacity-50" />
          <p>No deployments yet for this tenant.</p>
          <p className="text-sm">Click "New deployment" to deploy from a PR.</p>
        </div>
      )}

      <Deploy2DevSheet
        tenantId={id || ""}
        open={sheetOpen}
        onOpenChange={handleSheetChange}
      />

      <Deploy2DevDetailDrawer
        group={selected}
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete deployment group</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this deployment group and all of its
              per-service deployment rows. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
