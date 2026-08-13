import { useNavigate, useParams, useOutletContext } from "react-router";
import { ShieldAlert, AlertTriangle, Ship } from "lucide-react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePermissions } from "@/hooks/use-permissions";
import {
  LogsRetrievalCard,
  ServiceRestartCard,
  SupportTicketsCard,
} from "@/components/custom/coming-soon-tool-card";

const DEPLOY2DEV_ALLOWED_PLATFORM_ID = "ailevate-dev";

type ToolsOutletContext = {
  status?: string | null;
  platform_id?: string | null;
};

export function ToolsGrid() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { status, platform_id } = useOutletContext<ToolsOutletContext>();
  const { canAccessBTGTool, isLoading: permissionsLoading } = usePermissions();

  const isActive = status === "Active";
  const canShowDeploy2Dev = platform_id === DEPLOY2DEV_ALLOWED_PLATFORM_ID;

  const handleBtgClick = () => {
    if (!isActive) return;
    navigate(`/tenants/show/${id}/tools/btg`);
  };

  const handleDeploy2DevClick = () => {
    if (!isActive) return;
    navigate(`/tenants/show/${id}/tools/deploy2dev`);
  };

  return (
    <div className="flex flex-col gap-4">
      {!isActive && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Tools unavailable</AlertTitle>
          <AlertDescription>
            {`Tools are only available for Active tenants. This tenant's current status is "${status ?? "unknown"}".`}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {!permissionsLoading && canAccessBTGTool && (
          <Card
            className={
              isActive
                ? "hover:border-primary/50 transition-colors cursor-pointer h-full"
                : "opacity-50 cursor-not-allowed h-full"
            }
            onClick={handleBtgClick}
          >
            <CardHeader className="flex flex-row items-center gap-3">
              <ShieldAlert className="h-20 w-20 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">Break the Glass</CardTitle>
                <CardDescription className="mt-1">
                  Request temporary elevated access to production Kubernetes resources
                  with manager approval and full audit trail.
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        )}

        {canShowDeploy2Dev && (
          <Card
            className={
              isActive
                ? "hover:border-primary/50 transition-colors cursor-pointer h-full"
                : "opacity-50 cursor-not-allowed h-full"
            }
            onClick={handleDeploy2DevClick}
          >
            <CardHeader className="flex flex-row items-center gap-3">
              <Ship className="h-20 w-20 text-muted-foreground" />
              <div>
                <CardTitle className="text-base">Deploy to Dev</CardTitle>
                <CardDescription className="mt-1">
                  Trigger pipeline deployments of one or more platform services to the
                  dev cluster from any open pull request, with automatic rollback on
                  failure.
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        )}

        {/* Coming soon tools */}
        <LogsRetrievalCard />
        <ServiceRestartCard />
        <SupportTicketsCard />
      </div>
    </div>
  );
}
