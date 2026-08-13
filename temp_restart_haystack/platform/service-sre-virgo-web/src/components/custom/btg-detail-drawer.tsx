import { useState } from "react";
import { useList, useDataProvider, useInvalidate } from "@refinedev/core";
import type { BaseRecord } from "@refinedev/core";
import { Clock, Shield, AlertTriangle, User } from "lucide-react";
import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/custom/status-badge";
import { formatDate } from "@/lib/format-date";

type BtgDetailDrawerProps = {
  request: BaseRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Detail drawer showing full BTG request info and audit trail timeline. */
export function BtgDetailDrawer({ request, open, onOpenChange }: BtgDetailDrawerProps) {
  const dataProvider = useDataProvider()();
  const invalidate = useInvalidate();
  const [isClosing, setIsClosing] = useState(false);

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
        onOpenChange(false);
      } else if (data?.error) {
        toast.error(data.error);
      }
    } catch {
      toast.error("Failed to close access. Please try again.");
    } finally {
      setIsClosing(false);
    }
  };

  const auditQuery = useList({
    resource: "btg_audit_logs",
    filters: [{ field: "btg_request_id", operator: "eq", value: request?.id || "" }],
    sorters: [{ field: "created_at", order: "asc" }],
    pagination: { pageSize: 50 },
    queryOptions: { enabled: !!request?.id },
  });

  const requesterQuery = useList({
    resource: "users",
    filters: [{ field: "id", operator: "eq", value: request?.requester_user_id || "" }],
    queryOptions: { enabled: !!request?.requester_user_id },
  });
  const requester = requesterQuery.result?.data?.[0];

  const durationMins = Number(request?.duration_minutes);
  const formattedDuration =
    durationMins >= 60 ? `${durationMins / 60}h` : `${durationMins}m`;

  const kubectlCommands = request?.kubectl_commands as string[] | undefined;
  const serviceIds = request?.kubernetes_services as string[] | undefined;
  const auditEntries = auditQuery.result?.data || [];

  const servicesQuery = useList({
    resource: "btg_services",
    pagination: { pageSize: 100 },
    queryOptions: { enabled: !!serviceIds && serviceIds.length > 0 },
  });
  const serviceMap = new Map(
    (servicesQuery.result?.data || []).map((s) => [
      String(s.id),
      String(s.name || s.id),
    ])
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>BTG Request Details</SheetTitle>
          <SheetDescription>
            {request?.id ? `BTG-${String(request.id).slice(0, 8)}` : "\u2014"}
          </SheetDescription>
        </SheetHeader>

        {request && (
          <div className="flex flex-col gap-5 px-4 pb-6">
            {/* Requester + status + priority row */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">
                  {(requester?.name as string) ||
                    (requester?.email as string) ||
                    String(request.requester_user_id)}
                </span>
              </div>
              <StatusBadge status={String(request.status)} />
              {request.priority && (
                <span className="rounded-full border border-muted-foreground/20 bg-muted px-2.5 py-0.5 text-xs font-medium">
                  {String(request.priority)}
                </span>
              )}
            </div>

            <Separator />

            {/* Reason */}
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold">Reason</h3>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {String(request.reason || "\u2014")}
              </p>
            </div>

            <Separator />

            {/* Access Scope */}
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Access Scope</h3>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Shield className="h-3.5 w-3.5" />
                  Kubectl Commands
                </div>
                {kubectlCommands && kubectlCommands.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {kubectlCommands.map((cmd) => (
                      <span
                        key={cmd}
                        className="rounded bg-muted px-2 py-0.5 font-mono text-xs"
                      >
                        {cmd}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">None specified</span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Pods
                </div>
                {serviceIds && serviceIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {serviceIds.map((id) => (
                      <span
                        key={id}
                        className="rounded bg-muted px-2 py-0.5 font-mono text-xs"
                      >
                        {serviceMap.get(id) || id}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">None specified</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-sm">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Duration:</span>
                <span className="font-medium">{formattedDuration}</span>
              </div>
            </div>

            <Separator />

            {/* Audit Trail Timeline */}
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Audit Trail</h3>
              <div className="relative ml-2 space-y-4 border-l-2 border-muted pl-4">
                {auditEntries.length > 0 ? (
                  auditEntries.map((entry: BaseRecord) => {
                    const fromStatus = entry.from_status
                      ? String(entry.from_status)
                      : null;
                    const toStatus = entry.to_status ? String(entry.to_status) : null;
                    const actor = String(entry.performed_by_user_id || "System");
                    const isInitial = !fromStatus;

                    return (
                      <div
                        key={String(entry.id)}
                        className="relative flex flex-col gap-0.5"
                      >
                        {/* Timeline dot */}
                        <span className="absolute -left-[1.375rem] mt-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-muted-foreground/50" />
                        <span className="text-sm font-medium">
                          {isInitial
                            ? `Request submitted by ${actor}`
                            : `${actor} changed status from ${fromStatus} to ${toStatus}`}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(String(entry.created_at))}
                        </span>
                        {entry.context && (
                          <span className="text-xs italic text-muted-foreground">
                            {typeof entry.context === "object"
                              ? JSON.stringify(entry.context, null, 2)
                              : String(entry.context)}
                          </span>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No audit entries yet.
                  </span>
                )}
              </div>
            </div>

            {/* Close Access action — only for ACTIVE requests */}
            {request.status === "ACTIVE" && (
              <>
                <Separator />
                <div className="flex justify-end">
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
                          onClick={() => handleCloseAccess(String(request.id))}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Close Access
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
