import * as React from "react";
import { useCreate, useCustom, useGetIdentity, useInvalidate } from "@refinedev/core";
import { Loader2, AlertTriangle, Check, GitBranch, Ship } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface OpenPr {
  number: string;
  title: string;
  branch: string;
}

interface PrImpactResponse {
  pr_number: string;
  branch: string;
  files: string[];
  services: string[];
}

interface BuildInfoResponse {
  service: string;
  pr_number: string;
  build_id: string;
  commit_sha: string;
  branch_name: string;
  pipeline_run_url: string;
  used_fallback: boolean;
  resolution: "pr_build" | "main_fallback" | "no_pipeline" | "no_build";
}

interface Deploy2DevSheetProps {
  tenantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function Deploy2DevSheet({
  tenantId,
  open,
  onOpenChange,
  onSuccess,
}: Deploy2DevSheetProps) {
  const [prFilter, setPrFilter] = React.useState("");
  const [selectedPr, setSelectedPr] = React.useState<string>("");
  const [selectedServices, setSelectedServices] = React.useState<string[]>([]);
  const { data: identity } = useGetIdentity<{ email?: string }>();
  const invalidate = useInvalidate();
  const { mutate: createGroup, mutation: createMutation } = useCreate();

  React.useEffect(() => {
    if (open) {
      setPrFilter("");
      setSelectedPr("");
      setSelectedServices([]);
    }
  }, [open]);

  const prsQuery = useCustom<{ items: OpenPr[]; total: number }>({
    url: "/api/v1/deploy2dev/prs",
    method: "get",
    queryOptions: { enabled: open },
  });

  const impactQuery = useCustom<PrImpactResponse>({
    url: "/api/v1/deploy2dev/pr_impact",
    method: "get",
    config: { query: { pr_number: selectedPr } },
    queryOptions: { enabled: open && !!selectedPr },
  });

  // Pre-check all impacted services when impact query resolves
  React.useEffect(() => {
    const services = impactQuery.result?.data?.services;
    if (services) {
      setSelectedServices(services);
    }
  }, [impactQuery.result?.data?.services]);

  const activeQuery = useCustom<{ id?: string }>({
    url: "/api/v1/deploy2dev/active",
    method: "get",
    queryOptions: { enabled: open, refetchInterval: 5000 },
  });

  const filteredPrs = React.useMemo(() => {
    const items = prsQuery.result?.data?.items || [];
    if (!prFilter) return items;
    const f = prFilter.toLowerCase();
    return items.filter(
      (pr) =>
        pr.number.toLowerCase().includes(f) ||
        pr.title.toLowerCase().includes(f) ||
        pr.branch.toLowerCase().includes(f)
    );
  }, [prsQuery.result?.data?.items, prFilter]);

  const impact = impactQuery.result?.data;
  const allImpactedServices = impact?.services || [];
  const hasActive = !!activeQuery.result?.data?.id;
  const isSubmitting = createMutation.isPending;

  const toggleService = (svc: string) => {
    setSelectedServices((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  };

  const handleAvailabilityChange = React.useCallback(
    (svc: string, available: boolean) => {
      if (!available) {
        setSelectedServices((prev) => prev.filter((s) => s !== svc));
      }
    },
    []
  );

  const handleSubmit = () => {
    if (!selectedPr || selectedServices.length === 0) return;
    createGroup(
      {
        resource: "deploy2dev_deployment_groups",
        values: {
          tenant_id: tenantId,
          pr_number: selectedPr,
          services: selectedServices,
        },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: async () => {
          toast.success("Deployment triggered", { position: "top-right" });
          await invalidate({
            resource: "deploy2dev_deployment_groups",
            invalidates: ["list"],
          });
          onOpenChange(false);
          onSuccess?.();
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to start deployment", {
            position: "top-right",
          });
        },
      }
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Deploy to Dev</SheetTitle>
          <SheetDescription>
            Pick a pull request and the services you want to deploy. Pipelines run in
            parallel; on failure, every previously-triggered service is rolled back.
          </SheetDescription>
        </SheetHeader>

        {hasActive && (
          <Alert variant="destructive" className="mx-4 mt-4 w-auto">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Deployment in progress</AlertTitle>
            <AlertDescription>
              Wait for the in-flight Deploy2Dev group to finish before submitting a new
              one.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4 px-4 py-4">
          <div className="space-y-2">
            <Label>Pull Request</Label>
            <Input
              placeholder="Filter by number, branch, or title..."
              value={prFilter}
              onChange={(e) => setPrFilter(e.target.value)}
              disabled={hasActive || prsQuery.query.isLoading}
            />
            <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
              {prsQuery.query.isLoading && (
                <div className="p-3 flex items-center text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading open PRs...
                </div>
              )}
              {!prsQuery.query.isLoading && filteredPrs.length === 0 && (
                <div className="p-3 text-sm text-muted-foreground">
                  No matching pull requests.
                </div>
              )}
              {filteredPrs.map((pr) => {
                const isSelected = selectedPr === pr.number;
                return (
                  <button
                    type="button"
                    key={pr.number}
                    className={`w-full text-left p-3 hover:bg-accent flex items-start gap-3 ${
                      isSelected ? "bg-accent" : ""
                    }`}
                    onClick={() => setSelectedPr(pr.number)}
                    disabled={hasActive}
                  >
                    {isSelected ? (
                      <Check className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                    ) : (
                      <GitBranch className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {pr.number === "main" ? "main branch" : `#${pr.number}`}
                        {pr.title && pr.number !== "main" ? ` — ${pr.title}` : ""}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {pr.branch}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedPr && (
            <div className="space-y-2">
              <Label>Services</Label>
              {impactQuery.query.isLoading && (
                <div className="text-sm text-muted-foreground flex items-center">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Computing impacted services...
                </div>
              )}
              {!impactQuery.query.isLoading && allImpactedServices.length === 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>No impacted services</AlertTitle>
                  <AlertDescription>
                    PR #{selectedPr} does not modify any service tracked by AzDO PR
                    triggers.
                  </AlertDescription>
                </Alert>
              )}
              {allImpactedServices.length > 0 && (
                <div className="border rounded-md divide-y">
                  {allImpactedServices.map((svc) => (
                    <ServiceRow
                      key={svc}
                      service={svc}
                      prNumber={selectedPr}
                      checked={selectedServices.includes(svc)}
                      disabled={hasActive}
                      onToggle={() => toggleService(svc)}
                      onAvailabilityChange={handleAvailabilityChange}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {identity?.email && (
            <p className="text-xs text-muted-foreground">
              Submitting as <span className="font-mono">{identity.email}</span>
            </p>
          )}
        </div>

        <SheetFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              hasActive || !selectedPr || selectedServices.length === 0 || isSubmitting
            }
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Triggering...
              </>
            ) : (
              <>
                <Ship className="mr-2 h-4 w-4" />
                Deploy {selectedServices.length || ""} service
                {selectedServices.length === 1 ? "" : "s"}
              </>
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

interface ServiceRowProps {
  service: string;
  prNumber: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onAvailabilityChange: (service: string, available: boolean) => void;
}

function ServiceRow({
  service,
  prNumber,
  checked,
  disabled,
  onToggle,
  onAvailabilityChange,
}: ServiceRowProps) {
  const buildQuery = useCustom<BuildInfoResponse>({
    url: "/api/v1/deploy2dev/build_info",
    method: "get",
    config: { query: { service, pr_number: prNumber } },
  });

  const info = buildQuery.result?.data;
  const resolution = info?.resolution;
  const isMainFallback = resolution === "main_fallback";
  const isUnavailable = resolution === "no_pipeline" || resolution === "no_build";

  React.useEffect(() => {
    if (resolution) {
      onAvailabilityChange(service, !isUnavailable);
    }
  }, [resolution, isUnavailable, service, onAvailabilityChange]);

  return (
    <div className="flex items-start gap-3 p-3">
      <Checkbox
        checked={checked}
        disabled={disabled || isUnavailable}
        onCheckedChange={onToggle}
        aria-label={`Toggle ${service}`}
        className="mt-0.5"
      />
      <div className="flex-1 min-w-0">
        <div className="font-medium">{service}</div>
        {buildQuery.query.isLoading && (
          <div className="text-xs text-muted-foreground flex items-center">
            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            Resolving build...
          </div>
        )}
        {info && !isUnavailable && (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <div>
              build <span className="font-mono">{info.build_id}</span> · branch{" "}
              <span className="font-mono">{info.branch_name}</span>
            </div>
            <div>
              commit{" "}
              <span className="font-mono">
                {String(info.commit_sha || "—").slice(0, 8)}
              </span>
            </div>
          </div>
        )}
        {isMainFallback && (
          <div className="text-xs text-amber-600 dark:text-amber-400 flex items-center mt-1">
            <AlertTriangle className="mr-1 h-3 w-3" />
            No PR build yet — will deploy latest{" "}
            <span className="font-mono mx-1">main</span> build
          </div>
        )}
        {resolution === "no_pipeline" && (
          <div className="text-xs text-destructive flex items-center mt-1">
            <AlertTriangle className="mr-1 h-3 w-3" />
            No Azure DevOps pipeline found for this service
          </div>
        )}
        {resolution === "no_build" && (
          <div className="text-xs text-destructive flex items-center mt-1">
            <AlertTriangle className="mr-1 h-3 w-3" />
            No successful build available on PR or{" "}
            <span className="font-mono mx-1">main</span>
          </div>
        )}
      </div>
    </div>
  );
}
