import * as React from "react";
import type { BaseRecord } from "@refinedev/core";
import { useList } from "@refinedev/core";
import { ExternalLink, GitBranch, RotateCcw, ArrowRight } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { StatusBadge } from "@/components/custom/status-badge";
import { formatDate } from "@/lib/format-date";

interface Deploy2DevDetailDrawerProps {
  group: BaseRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function Deploy2DevDetailDrawer({
  group,
  open,
  onOpenChange,
}: Deploy2DevDetailDrawerProps) {
  const groupId = group?.id ? String(group.id) : "";

  const deploymentsQuery = useList({
    resource: "deploy2dev_deployments",
    filters: [{ field: "group_id", operator: "eq", value: groupId }],
    sorters: [{ field: "created_at", order: "asc" }],
    pagination: { pageSize: 200 },
    queryOptions: { enabled: open && !!groupId },
  });

  const deployments = (deploymentsQuery.result?.data || []) as BaseRecord[];
  const services = (group?.services as string[] | undefined) || [];
  const status = String(group?.status || "");
  const errorMessage = (group?.error_message as string | null) || null;

  const bannerVariant: "success" | "warning" | "error" | null =
    status === "TRIGGERED"
      ? "success"
      : status === "PARTIAL_FAILURE_ROLLED_BACK"
        ? "warning"
        : status === "ROLLBACK_FAILED" || status === "FAILED"
          ? "error"
          : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Deployment Group</SheetTitle>
          <SheetDescription>
            {group?.pr_number === "main"
              ? "main branch"
              : `PR #${String(group?.pr_number || "")}`}{" "}
            · {services.length} service{services.length === 1 ? "" : "s"}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 py-4">
          {bannerVariant && (
            <Alert
              className={
                bannerVariant === "success"
                  ? "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400"
                  : bannerVariant === "warning"
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "border-destructive/30 bg-destructive/10 text-destructive"
              }
            >
              <AlertTitle>
                {bannerVariant === "success" && "All services triggered"}
                {bannerVariant === "warning" &&
                  "Some services failed — rollback completed"}
                {bannerVariant === "error" &&
                  (status === "FAILED"
                    ? "Deployment failed"
                    : "Rollback failed — manual intervention required")}
              </AlertTitle>
              {errorMessage && <AlertDescription>{errorMessage}</AlertDescription>}
            </Alert>
          )}

          <section>
            <h3 className="text-sm font-semibold mb-2">Group</h3>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="col-span-2">
                <StatusBadge status={status} />
              </dd>

              <dt className="text-muted-foreground">Requester</dt>
              <dd className="col-span-2 font-mono text-xs">
                {String(group?.requester_email || group?.requester_user_id || "—")}
              </dd>

              <dt className="text-muted-foreground">PR</dt>
              <dd className="col-span-2 flex items-center gap-1">
                {group?.pr_number === "main" ? (
                  <span className="inline-flex items-center gap-1">
                    <GitBranch className="h-3 w-3" /> main
                  </span>
                ) : (
                  <a
                    href={`https://github.com/Ailevate-LLC/platform/pull/${String(group?.pr_number || "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline inline-flex items-center gap-1"
                  >
                    #{String(group?.pr_number || "")}{" "}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </dd>

              <dt className="text-muted-foreground">Branch</dt>
              <dd className="col-span-2 font-mono text-xs">
                {String(group?.branch_name || "—")}
              </dd>

              <dt className="text-muted-foreground">Created</dt>
              <dd className="col-span-2">
                {formatDate(String(group?.created_at || ""))}
              </dd>

              <dt className="text-muted-foreground">Services</dt>
              <dd className="col-span-2 font-mono text-xs">
                {services.length ? services.join(", ") : "—"}
              </dd>
            </dl>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-2">Per-service timeline</h3>
            {deploymentsQuery.query.isLoading && (
              <p className="text-sm text-muted-foreground">Loading deployments...</p>
            )}
            {!deploymentsQuery.query.isLoading && deployments.length === 0 && (
              <p className="text-sm text-muted-foreground">No deployment rows found.</p>
            )}
            <div className="space-y-3">
              {deployments.map((d) => (
                <DeploymentRow key={String(d.id)} deployment={d} />
              ))}
            </div>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DeploymentRow({ deployment }: { deployment: BaseRecord }) {
  const kind = String(deployment.kind || "INITIAL");
  const status = String(deployment.status || "");
  const url = String(deployment.pipeline_run_url || "");
  const errorMessage = (deployment.error_message as string | null) || null;

  return (
    <div className="border rounded-md p-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {kind === "ROLLBACK" ? (
            <RotateCcw className="h-4 w-4 text-amber-600" />
          ) : (
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="font-medium">{String(deployment.service)}</span>
          <span
            className={`text-xs px-1.5 py-0.5 rounded ${
              kind === "ROLLBACK"
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {kind}
          </span>
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="grid grid-cols-3 gap-1 mt-2 text-xs text-muted-foreground">
        <dt>Branch</dt>
        <dd className="col-span-2 font-mono">
          {String(deployment.branch_name || "—")}
        </dd>

        <dt>Build</dt>
        <dd className="col-span-2 font-mono">{String(deployment.build_id || "—")}</dd>

        <dt>Commit</dt>
        <dd className="col-span-2 font-mono">
          {String(deployment.commit_sha || "—").slice(0, 12)}
        </dd>

        <dt>Created</dt>
        <dd className="col-span-2">
          {formatDate(String(deployment.created_at || ""))}
        </dd>

        {url && (
          <>
            <dt>AzDO</dt>
            <dd className="col-span-2">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Pipeline run <ExternalLink className="h-3 w-3" />
              </a>
            </dd>
          </>
        )}
      </dl>

      {errorMessage && <p className="mt-2 text-xs text-destructive">{errorMessage}</p>}
    </div>
  );
}
