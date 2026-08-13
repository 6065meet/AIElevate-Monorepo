import { useNavigate, useParams, useOutletContext } from "react-router";
import { ShieldAlert, AlertTriangle } from "lucide-react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePermissions } from "@/hooks/use-permissions";
import {
  LogsRetrievalCard,
  ServiceRestartCard,
  SupportTicketsCard,
} from "@/components/custom/coming-soon-tool-card";

type ToolsOutletContext = {
  status?: string | null;
};

export function ToolsGrid() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { status } = useOutletContext<ToolsOutletContext>();
  const { canAccessBTGTool, isLoading: permissionsLoading } = usePermissions();

  const isActive = status === "Active";

  const handleBtgClick = () => {
    if (!isActive) return;
    navigate(`/tenants/show/${id}/tools/btg`);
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

        {/* Coming soon tools */}
        <LogsRetrievalCard />
        <ServiceRestartCard />
        <SupportTicketsCard />
      </div>
    </div>
  );
}
