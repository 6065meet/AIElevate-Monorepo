import type { AuthProvider } from "@refinedev/core";
import { config } from "../config";

export type TeamMembership = {
  team_id: string;
  team_name: string;
  is_manager: boolean;
  roles: string[];
  manager_name: string | null;
};

export type IdentityType = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  user_id: string | null;
  teams: TeamMembership[];
};

export const authProvider: AuthProvider = {
  login: async () => {
    // Redirect to backend which will handle the full OAuth flow
    window.location.href = `${config.API_URL}/auth/login`;

    // Return success to prevent error toast while redirecting
    return {
      success: true,
    };
  },

  logout: async () => {
    // Call backend logout endpoint
    try {
      await fetch(`${config.API_URL}/auth/logout`, {
        method: "GET",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout failed:", error);
    }

    localStorage.removeItem(config.AUTH_TOKEN_KEY);

    return {
      success: true,
      redirectTo: "/login",
    };
  },

  check: async () => {
    // Check authentication status with backend
    try {
      const response = await fetch(`${config.API_URL}/auth/me`, {
        credentials: "include", // Include cookies
      });

      if (response.ok) {
        const data = await response.json();
        if (data.authenticated) {
          return { authenticated: true };
        }
      }
    } catch (error) {
      console.error("Auth check failed:", error);
    }

    return {
      authenticated: false,
      redirectTo: "/login",
    };
  },

  getIdentity: async () => {
    try {
      const response = await fetch(`${config.API_URL}/auth/me`, {
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        if (data.authenticated && data.email) {
          return {
            id: data.email,
            name: data.name || data.email,
            email: data.email,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(data.name || data.email)}`,
            user_id: data.user_id ?? null,
            teams: data.teams ?? [],
          };
        }
      }
    } catch (error) {
      console.error("Get identity failed:", error);
    }

    return null;
  },

  onError: async (error) => {
    console.error(error);

    if (error?.status === 401 || error?.status === 403) {
      return {
        logout: true,
        redirectTo: "/login",
        error,
      };
    }

    return { error };
  },
};
