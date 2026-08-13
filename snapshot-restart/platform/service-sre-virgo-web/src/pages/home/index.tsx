import { useGetIdentity, useList } from "@refinedev/core";
import { useNavigate } from "react-router";
import { StatusBadge } from "@/components/custom/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Building2, CheckCircle2, Globe, Sparkles, Shield, Zap } from "lucide-react";

// Get status color for card accent stripe
function getStatusColor(status: string): string {
  const normalized = status.toLowerCase().trim();
  if (normalized === "active") return "bg-green-500";
  if (
    normalized === "requested" ||
    normalized === "under construction" ||
    normalized === "under maintenance"
  )
    return "bg-amber-500";
  if (normalized === "expired" || normalized === "deleted") return "bg-red-500";
  return "bg-gray-400";
}

// Stats bar variants for stagger animation
const statsContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const statsItemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
    },
  },
};

// Card grid variants for stagger animation
const gridContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const gridItemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.3,
    },
  },
};

// Empty state SVG float animation
const floatVariants = {
  animate: {
    y: [-6, 6, -6],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: "easeInOut" as const,
    },
  },
};

export const HomePage = () => {
  const navigate = useNavigate();
  const { data: identity } = useGetIdentity();

  // Look up current user's UUID by email
  const {
    query: { data: usersData, isLoading: isLoadingUser },
  } = useList({
    resource: "users",
    pagination: { pageSize: 1 },
    filters: identity?.email
      ? [{ field: "email", operator: "eq", value: identity.email }]
      : [],
    queryOptions: { enabled: !!identity?.email },
  });

  const currentUserId = usersData?.data?.[0]?.id;

  // Fetch only tenants owned by current user
  const {
    query: { data: tenantsData, isLoading: isLoadingTenants },
  } = useList({
    resource: "tenants",
    pagination: { pageSize: 50 },
    filters: currentUserId
      ? [
          {
            field: "virgo_user_owner_user_id",
            operator: "eq",
            value: currentUserId,
          },
        ]
      : [],
    queryOptions: { enabled: !!currentUserId },
  });

  const isLoading = isLoadingUser || isLoadingTenants;
  const tenants = tenantsData?.data || [];

  // Extract first name from full name
  const firstName = identity?.name ? identity.name.split(" ")[0] : "User";

  // Format current date
  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Calculate stats
  const totalTenants = tenants.length;
  const activeTenants = tenants.filter(
    (t: any) => t.status?.toLowerCase() === "active"
  ).length;
  const environments = new Set(tenants.map((t: any) => t.environment)).size;
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentlyCreated = tenants.filter(
    (t: any) => new Date(t.created_at) > thirtyDaysAgo
  ).length;

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        {/* Header skeleton */}
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-64" />
        </div>

        {/* Stats skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>

        {/* Cards skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  // Empty state
  if (tenants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 space-y-6">
        <motion.div variants={floatVariants} animate="animate">
          <svg
            width="200"
            height="160"
            viewBox="0 0 200 160"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="mb-4"
          >
            {/* Building 1 */}
            <rect
              x="20"
              y="60"
              width="40"
              height="80"
              className="fill-muted-foreground/30"
            />
            <rect x="30" y="70" width="8" height="8" className="fill-muted" />
            <rect x="45" y="70" width="8" height="8" className="fill-muted" />
            <rect x="30" y="85" width="8" height="8" className="fill-muted" />
            <rect x="45" y="85" width="8" height="8" className="fill-muted" />
            <rect x="30" y="100" width="8" height="8" className="fill-muted" />
            <rect x="45" y="100" width="8" height="8" className="fill-muted" />

            {/* Building 2 (taller) */}
            <rect
              x="70"
              y="30"
              width="50"
              height="110"
              className="fill-muted-foreground/40"
            />
            <rect x="80" y="45" width="10" height="10" className="fill-muted" />
            <rect x="100" y="45" width="10" height="10" className="fill-muted" />
            <rect x="80" y="65" width="10" height="10" className="fill-muted" />
            <rect x="100" y="65" width="10" height="10" className="fill-muted" />
            <rect x="80" y="85" width="10" height="10" className="fill-muted" />
            <rect x="100" y="85" width="10" height="10" className="fill-muted" />
            <rect x="80" y="105" width="10" height="10" className="fill-muted" />
            <rect x="100" y="105" width="10" height="10" className="fill-muted" />

            {/* Building 3 */}
            <rect
              x="130"
              y="50"
              width="45"
              height="90"
              className="fill-muted-foreground/35"
            />
            <rect x="140" y="60" width="9" height="9" className="fill-muted" />
            <rect x="157" y="60" width="9" height="9" className="fill-muted" />
            <rect x="140" y="77" width="9" height="9" className="fill-muted" />
            <rect x="157" y="77" width="9" height="9" className="fill-muted" />
            <rect x="140" y="94" width="9" height="9" className="fill-muted" />
            <rect x="157" y="94" width="9" height="9" className="fill-muted" />

            {/* Sparkle accent */}
            <circle cx="95" cy="18" r="3" className="fill-primary" />
            <path d="M95 10 L96 15 L95 20 L94 15 Z" className="fill-primary" />
            <path d="M87 18 L92 19 L97 18 L92 17 Z" className="fill-primary" />

            {/* Ground line */}
            <rect
              x="0"
              y="140"
              width="200"
              height="2"
              className="fill-muted-foreground/20"
            />
          </svg>
        </motion.div>

        <div className="text-center space-y-2">
          <h2 className="text-2xl font-heading font-bold">No tenants yet</h2>
          <p className="text-muted-foreground max-w-md">
            Get started by requesting your first tenant. We'll set everything up for
            you.
          </p>
        </div>

        <Button size="lg" onClick={() => navigate("/tenants/wizard")}>
          Request Your First Tenant
        </Button>

        <div className="flex items-center gap-6 mt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>Quick Setup</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="h-4 w-4 text-primary" />
            <span>Enterprise Security</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Zap className="h-4 w-4 text-primary" />
            <span>Instant Deployment</span>
          </div>
        </div>
      </div>
    );
  }

  // Main homepage with tenants
  return (
    <div className="space-y-6 p-6">
      {/* Welcome Header Section */}
      <div className="space-y-1">
        <h1 className="text-4xl font-heading font-bold">Welcome back, {firstName}</h1>
        <p className="text-muted-foreground">{currentDate}</p>
        <div
          className="h-1 w-24 mt-3 rounded-full"
          style={{ background: "var(--gradient-dawn-flow)" }}
        />
      </div>

      {/* Stats Summary Bar */}
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        variants={statsContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={statsItemVariants}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total Tenants
                </CardTitle>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalTenants}</div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={statsItemVariants}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Active
                </CardTitle>
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeTenants}</div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={statsItemVariants}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Environments
                </CardTitle>
                <Globe className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{environments}</div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={statsItemVariants}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Recently Created
                </CardTitle>
                <Sparkles className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{recentlyCreated}</div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Tenant Cards Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-heading font-semibold">Your Tenants</h2>
          <Button onClick={() => navigate("/tenants/wizard")}>
            Request New Tenant
          </Button>
        </div>

        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          variants={gridContainerVariants}
          initial="hidden"
          animate="visible"
        >
          {tenants.map((tenant: any) => (
            <motion.div key={tenant.id} variants={gridItemVariants}>
              <Card
                className={cn(
                  "cursor-pointer overflow-hidden",
                  "hover:-translate-y-0.5 hover:shadow-lg",
                  "transition-all",
                  "duration-[var(--duration-normal)]"
                )}
                onClick={() => navigate(`/tenants/show/${tenant.id}`)}
              >
                {/* Status accent stripe */}
                <div className={cn("h-1 w-full", getStatusColor(tenant.status))} />

                <CardHeader className="pb-3">
                  <CardTitle className="truncate text-lg font-heading">
                    {tenant.name}
                  </CardTitle>
                  <div className="pt-1">
                    <StatusBadge status={tenant.status} />
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="space-y-1">
                      <div className="text-muted-foreground text-xs">Environment</div>
                      <div className="font-medium truncate">
                        {tenant.environment || "N/A"}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-muted-foreground text-xs">Type</div>
                      <div className="font-medium truncate">
                        {tenant.tenant_type || "N/A"}
                      </div>
                    </div>
                    <div className="space-y-1 col-span-2">
                      <div className="text-muted-foreground text-xs">Platform ID</div>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="font-mono text-xs truncate cursor-help">
                              {tenant.platform_id || "N/A"}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="font-mono text-xs">{tenant.platform_id}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <div className="space-y-1 col-span-2">
                      <div className="text-muted-foreground text-xs">Created</div>
                      <div className="text-xs">{formatDate(tenant.created_at)}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        <div className="flex justify-center pt-4">
          <Button variant="outline" onClick={() => navigate("/tenants")}>
            View all tenants
          </Button>
        </div>
      </div>
    </div>
  );
};
