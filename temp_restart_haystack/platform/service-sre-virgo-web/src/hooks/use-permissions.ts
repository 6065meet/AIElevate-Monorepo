import { useGetIdentity } from "@refinedev/core";
import { useMemo } from "react";

interface TeamMembership {
  team_id: string;
  team_name: string;
  is_manager: boolean;
  roles: string[];
}

interface UserIdentity {
  user_id?: string | null;
  email?: string;
  name?: string;
  teams?: TeamMembership[];
  [key: string]: unknown;
}

interface UsePermissionsReturn {
  canSubmitBTG: boolean;
  canApproveBTG: boolean;
  canAccessBTGTool: boolean;
  isAdmin: boolean;
  isManager: boolean;
  teams: TeamMembership[];
  isLoading: boolean;
}

/**
 * Returns computed RBAC permission booleans derived from the current user's
 * team memberships and roles. Consumers must check `!isLoading` before
 * relying on the boolean values to avoid rendering before identity resolves.
 */
export function usePermissions(): UsePermissionsReturn {
  const { data: identity, isLoading } = useGetIdentity<UserIdentity>();

  const permissions = useMemo(() => {
    const teams = identity?.teams ?? [];

    const isManager = teams.some((t) => t.is_manager);
    const isAdmin = teams.some((t) => t.roles.includes("Administrator"));
    const canSubmitBTG =
      isAdmin || teams.some((t) => t.roles.includes("BTG Requester"));
    // Same-team managers can approve: canApproveBTG equals isManager
    const canApproveBTG = isAdmin || isManager;
    // Admins and teams with the BTG Requester role can access the BTG tool
    const canAccessBTGTool = isAdmin || canSubmitBTG;

    return { canSubmitBTG, canApproveBTG, canAccessBTGTool, isAdmin, isManager, teams };
  }, [identity]);

  return { ...permissions, isLoading };
}
