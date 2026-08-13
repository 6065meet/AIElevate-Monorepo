import type { AuthProvider } from "@refinedev/core";
import { config } from "../config";

export const authProvider: AuthProvider = {
  login: async () => {
    // Redirect to backend auth endpoint which will redirect to EntraID
    const authUrl = `${config.API_URL}/auth/login`;
    
    try {
      const response = await fetch(authUrl);
      const data = await response.json();
      
      if (data.auth_url && data.code_verifier) {
        // Store code_verifier in sessionStorage for callback
        sessionStorage.setItem('pkce_code_verifier', data.code_verifier);
        
        // Redirect to EntraID login - this will navigate away from the page
        window.location.href = data.auth_url;
        
        // Return success to prevent error toast while redirecting
        return {
          success: true,
        };
      }
    } catch (error) {
      console.error("Login initiation failed:", error);
      return {
        success: false,
        error: {
          name: "LoginError",
          message: "Failed to initiate login",
        },
      };
    }

    return {
      success: false,
      error: {
        name: "LoginError",
        message: "Failed to initiate login",
      },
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
