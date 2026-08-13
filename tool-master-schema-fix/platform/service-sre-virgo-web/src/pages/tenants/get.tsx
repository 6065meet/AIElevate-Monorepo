import { useDelete, useList, useOne } from "@refinedev/core";
import { Link, useParams, useNavigate, Outlet, useLocation } from "react-router";
import * as React from "react";
import { BtgStatusBadge } from "@/components/custom/btg-status-badge";
import { StatusBadge } from "@/components/custom/status-badge";
import { TenantFormSheet } from "@/components/custom/tenant-form-sheet";
import { ShowView, ShowViewHeader } from "@/components/refine-ui/views/show-view";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { Building2, Globe, Calendar, Mail, User } from "lucide-react";

function getExpirationColor(dateString: string | null | undefined): string {
  if (!dateString) return "";
  const expirationDate = new Date(dateString);
  const now = new Date();
  if (expirationDate < now) return "text-red-500";
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (expirationDate < thirtyDaysFromNow) return "text-amber-500";
  return "";
}

export const GetTenant = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { mutate: deleteTenant, mutation: deleteMutation } = useDelete();
  const {
    result,
    query: { isLoading, refetch },
  } = useOne({ resource: "tenants", id });

  const ownerUserId = result?.virgo_user_owner_user_id;
  const enterpriseId = result?.enterprise_id;
  const contactId = result?.customer_contact_tenant_admin_contact_id;

  const { result: ownerResult } = useOne({
    resource: "users",
    id: ownerUserId || "",
    queryOptions: { enabled: !!ownerUserId },
  });

  const { result: enterpriseResult } = useOne({
    resource: "customers/enterprises",
    id: enterpriseId || "",
    queryOptions: { enabled: !!enterpriseId },
  });

  const { result: contactResult } = useOne({
    resource: "customers/contacts",
    id: contactId || "",
    queryOptions: { enabled: !!contactId },
  });

  // Fetch active/pending/approved BTG requests for this tenant
  const activeBtgQuery = useList({
    resource: "btg_requests",
    filters: [
      { field: "tenant_id", operator: "eq", value: id },
      {
        field: "status",
        operator: "in",
        value: ["ACTIVE", "PENDING", "APPROVED"],
      },
    ],
    pagination: { pageSize: 1 },
    queryOptions: { enabled: !!id },
  });
  const activeBtgRequest = activeBtgQuery.result?.data?.[0] ?? null;

  const isToolsRoute = location.pathname.includes("/tools");
  const activeTab = isToolsRoute ? "tools" : "overview";

  const handleTabChange = (value: string) => {
    if (value === "tools") {
      navigate(`/tenants/show/${id}/tools`);
    } else {
      navigate(`/tenants/show/${id}`);
    }
  };

  const handleDelete = () => {
    deleteTenant(
      { resource: "tenants", id: id! },
      {
        onSuccess: () => {
          navigate("/tenants");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <ShowView>
        <ShowViewHeader resource="tenants" onEdit={() => setEditOpen(true)} />

        {/* Header skeleton */}
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-6 w-24" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-32" />
        </div>

        {/* Tab bar skeleton */}
        <div className="mt-6 flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
        </div>

        {/* Info sections skeleton */}
        <Separator className="my-6" />
        <div className="space-y-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-4 w-3/4" />
          ))}
        </div>
      </ShowView>
    );
  }

  const tenant = result;

  return (
    <ShowView>
      <ShowViewHeader
        resource="tenants"
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      />

      {/* Persistent page header above tabs */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold">{tenant?.name}</h1>
          <StatusBadge status={tenant?.status || "Unknown"} />
          {activeBtgRequest && (
            <BtgStatusBadge btgState={activeBtgRequest.status as string} />
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {tenant?.tenant_type && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-secondary text-secondary-foreground">
              <Building2 className="h-3.5 w-3.5" />
              {tenant.tenant_type}
            </span>
          )}
          {tenant?.environment && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-secondary text-secondary-foreground">
              <Globe className="h-3.5 w-3.5" />
              {tenant.environment}
            </span>
          )}
          {tenant?.platform_id && (
            <span className="inline-flex items-center gap-1.5">
              Platform ID: {tenant.platform_id}
            </span>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tools">Tools</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          {/* General information section */}
          <Separator className="my-6" />
          <div>
            <h2 className="text-lg font-semibold mb-4 pb-2 border-b">
              General Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Name</div>
                <div className="text-sm font-medium">{tenant?.name || "N/A"}</div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Description</div>
                <div className="text-sm font-medium">
                  {tenant?.description || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Platform ID</div>
                <div className="text-sm font-medium font-mono">
                  {tenant?.platform_id || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Platform DNS</div>
                <div className="text-sm font-medium font-mono">
                  {tenant?.platform_dns || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Tenant Type</div>
                <div className="text-sm font-medium">
                  {tenant?.tenant_type || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Status</div>
                <div className="text-sm font-medium">
                  <StatusBadge status={tenant?.status || "Unknown"} />
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Environment</div>
                <div className="text-sm font-medium">
                  {tenant?.environment || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Hosting Region</div>
                <div className="text-sm font-medium">
                  {tenant?.hosting_region || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">
                  Salesforce Opportunity
                </div>
                <div className="text-sm font-medium">
                  {tenant?.salesforce_opportunity || "N/A"}
                </div>
              </div>
            </div>
          </div>

          {/* Ownership & contact section */}
          <Separator className="my-6" />
          <div>
            <h2 className="text-lg font-semibold mb-4 pb-2 border-b">
              Ownership & Contact
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Ailevate Owner</div>
                <div className="text-sm font-medium inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" />
                  {ownerResult?.name || tenant?.virgo_user_owner_user_id || "N/A"}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Enterprise</div>
                <div className="text-sm font-medium">
                  {enterpriseId ? (
                    <Link
                      to={`/enterprises/show/${enterpriseId}`}
                      className="text-primary hover:underline"
                    >
                      {enterpriseResult?.name || enterpriseId}
                    </Link>
                  ) : (
                    "N/A"
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Customer Contact</div>
                <div className="text-sm font-medium inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {contactResult
                    ? `${contactResult.first_name || ""} ${contactResult.last_name || ""}`.trim() ||
                      contactResult.email ||
                      contactId
                    : contactId || "N/A"}
                </div>
              </div>
            </div>
          </div>

          {/* Dates section */}
          <Separator className="my-6" />
          <div>
            <h2 className="text-lg font-semibold mb-4 pb-2 border-b">Timeline</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Created At
                </div>
                <div className="text-sm font-medium">
                  {formatDate(tenant?.created_at)}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Updated At
                </div>
                <div className="text-sm font-medium">
                  {formatDate(tenant?.updated_at)}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Expiration Date
                </div>
                <div
                  className={cn(
                    "text-sm font-medium",
                    getExpirationColor(tenant?.expiration_date)
                  )}
                >
                  {formatDate(tenant?.expiration_date)}
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="tools" className="mt-4">
          <Outlet
            context={{ status: tenant?.status, platform_id: tenant?.platform_id }}
          />
        </TabsContent>
      </Tabs>

      <TenantFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        tenant={tenant}
        onSuccess={() => refetch()}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Tenant</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{tenant?.name}</strong>? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ShowView>
  );
};
