import { useOne, useDataProvider, useList, useInvalidate } from "@refinedev/core";
import { AlertTriangle, Clock, Shield, User } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/custom/status-badge";
import { formatDate } from "@/lib/format-date";

type ApprovalDetailDrawerProps = {
  requestId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after approve/decline to trigger table refresh */
  onActionComplete: () => void;
  /** true when viewing from All tab — no action buttons shown */
  isReadOnly: boolean;
};

/** Detail drawer for a BTG request from the Approvals page. Shows full request
 * info and provides approve/decline actions for managers. */
export function ApprovalDetailDrawer({
  requestId,
  open,
  onOpenChange,
  onActionComplete,
  isReadOnly,
}: ApprovalDetailDrawerProps) {
  const dataProvider = useDataProvider();
  const invalidate = useInvalidate();

  const [isApproving, setIsApproving] = React.useState(false);
  const [isDeclining, setIsDeclining] = React.useState(false);
  const [declineReason, setDeclineReason] = React.useState("");
  const [isDecliningLoading, setIsDecliningLoading] = React.useState(false);

  // Reset decline state when drawer closes or request changes
  React.useEffect(() => {
    if (!open || !requestId) {
      setIsDeclining(false);
      setDeclineReason("");
    }
  }, [open, requestId]);

  const {
    result: request,
    query: { isLoading: isRequestLoading },
  } = useOne({
    resource: "btg_requests",
    id: requestId ?? "",
    queryOptions: {
      enabled: !!requestId && open,
    },
  });

  const requesterQuery = useList({
    resource: "users",
    filters: [{ field: "id", operator: "eq", value: request?.requester_user_id || "" }],
    queryOptions: { enabled: !!request?.requester_user_id },
  });
  const requester = requesterQuery.result?.data?.[0];

  const approverQuery = useList({
    resource: "users",
    filters: [
      {
        field: "id",
        operator: "eq",
        value: request?.approved_by_user_id || "",
      },
    ],
    queryOptions: { enabled: !!request?.approved_by_user_id },
  });
  const approver = approverQuery.result?.data?.[0];

  const { result: tenant } = useOne({
    resource: "tenants",
    id: request?.tenant_id ?? "",
    queryOptions: { enabled: !!request?.tenant_id },
  });

  const durationMins = Number(request?.duration_minutes);
  const formattedDuration =
    durationMins >= 60 ? `${durationMins / 60}h` : `${durationMins}m`;

  const kubectlCommands = request?.kubectl_commands as string[] | undefined;
  const serviceIds = request?.kubernetes_services as string[] | undefined;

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

  const handleApprove = async () => {
    if (!requestId) return;
    setIsApproving(true);
    try {
      await dataProvider()!.custom!({
        url: `/api/v1/btg_requests/${requestId}/approve`,
        method: "post",
      });
      toast.success("Request approved");
      invalidate({ resource: "btg_requests", invalidates: ["list"] });
      onActionComplete();
      onOpenChange(false);
    } catch (error: any) {
      if (error?.statusCode === 409) {
        toast.error(error.message || "This request was already acted on");
        invalidate({ resource: "btg_requests", invalidates: ["list"] });
        onActionComplete();
        onOpenChange(false);
      } else {
        toast.error("Failed to approve request");
      }
    } finally {
      setIsApproving(false);
    }
  };

  const handleConfirmDecline = async () => {
    if (!requestId) return;
    setIsDecliningLoading(true);
    try {
      await dataProvider()!.custom!({
        url: `/api/v1/btg_requests/${requestId}/decline`,
        method: "post",
        payload: declineReason ? { reason: declineReason } : undefined,
      });
      toast.success("Request declined");
      invalidate({ resource: "btg_requests", invalidates: ["list"] });
      onActionComplete();
      onOpenChange(false);
    } catch (error: any) {
      if (error?.statusCode === 409) {
        toast.error(error.message || "This request was already acted on");
        invalidate({ resource: "btg_requests", invalidates: ["list"] });
        onActionComplete();
        onOpenChange(false);
      } else {
        toast.error("Failed to decline request");
      }
    } finally {
      setIsDecliningLoading(false);
    }
  };

  const requestLabel = request?.btg_request_id
    ? String(request.btg_request_id)
    : requestId
      ? `BTG-${String(requestId).slice(0, 8)}`
      : "\u2014";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            Request {requestLabel}
            {request && <StatusBadge status={String(request.status)} />}
          </SheetTitle>
          <SheetDescription>BTG access request details</SheetDescription>
        </SheetHeader>

        {isRequestLoading && (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
            Loading request details...
          </div>
        )}

        {request && !isRequestLoading && (
          <div className="flex flex-col gap-5 px-4 pb-6">
            {/* Requester + Priority */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">
                  {(requester?.name as string) ||
                    (requester?.email as string) ||
                    String(request.requester_user_id || "\u2014")}
                </span>
              </div>
              {request.priority && (
                <span className="rounded-full border border-muted-foreground/20 bg-muted px-2.5 py-0.5 text-xs font-medium">
                  {String(request.priority)}
                </span>
              )}
            </div>

            <Separator />

            {/* Tenant */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Tenant
                </span>
                <span>
                  {(tenant?.name as string) || String(request.tenant_id || "\u2014")}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Submitted
                </span>
                <span>{formatDate(String(request.created_at || ""))}</span>
              </div>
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

            {/* Resolved info */}
            {request.approved_by_user_id && (
              <>
                <Separator />
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      {request.status === "APPROVED" ? "Approved by" : "Acted on by"}
                    </span>
                    <span>
                      {(approver?.name as string) ||
                        (approver?.email as string) ||
                        String(request.approved_by_user_id)}
                    </span>
                  </div>
                  {request.updated_at && (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-medium text-muted-foreground">
                        {request.status === "APPROVED" ? "Approved at" : "Acted on at"}
                      </span>
                      <span>{formatDate(String(request.updated_at))}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Action buttons — only shown when not read-only and request is PENDING */}
            {!isReadOnly && request.status === "PENDING" && (
              <>
                <Separator />
                <div className="flex flex-col gap-3">
                  {!isDeclining ? (
                    <div className="flex gap-2">
                      <Button
                        variant="default"
                        onClick={handleApprove}
                        disabled={isApproving || isDecliningLoading}
                      >
                        {isApproving ? "Approving..." : "Approve"}
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => setIsDeclining(true)}
                        disabled={isApproving}
                      >
                        Decline
                      </Button>
                    </div>
                  ) : (
                    <div className="animate__animated animate__fadeIn flex flex-col gap-2">
                      <Textarea
                        placeholder="Optional reason for declining..."
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                      <div className="flex gap-2">
                        <Button
                          variant="destructive"
                          onClick={handleConfirmDecline}
                          disabled={isDecliningLoading}
                        >
                          {isDecliningLoading ? "Declining..." : "Confirm Decline"}
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setIsDeclining(false);
                            setDeclineReason("");
                          }}
                          disabled={isDecliningLoading}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
