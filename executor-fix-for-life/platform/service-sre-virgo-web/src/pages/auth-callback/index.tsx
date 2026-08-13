import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authProvider } from "@/providers/authentication";

/**
 * Auth callback page - shown after OAuth redirect from backend.
 *
 * The backend completes the entire OAuth flow server-side and redirects here
 * with a session cookie already set. This page waits to confirm the session
 * is recognized before redirecting to the app, preventing the race condition
 * where the Authenticated guard checks auth before the session is ready.
 */
export const AuthCallback = () => {
  const navigate = useNavigate();
  const hasChecked = useRef(false);

  useEffect(() => {
    // Prevent double execution in React Strict Mode
    if (hasChecked.current) {
      return;
    }
    hasChecked.current = true;

    const verifySessionAndRedirect = async () => {
      // Check for error parameters first
      const params = new URLSearchParams(window.location.search);
      const error = params.get("error");

      if (error === "account_inactive") {
        toast.error("Your account is inactive. Please contact an administrator.", {
          position: "top-right",
          duration: 6000,
        });
        navigate("/login", { replace: true });
        return;
      } else if (error) {
        toast.error("Authentication failed. Please try again.", {
          position: "top-right",
          duration: 6000,
        });
        navigate("/login", { replace: true });
        return;
      }

      // Wait a brief moment to ensure session cookie is fully processed by browser
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Verify session is established
      const authResult = await authProvider.check();

      if (authResult.authenticated) {
        // Session confirmed, redirect to app
        navigate("/", { replace: true });
      } else {
        // Session not established, redirect to login
        navigate("/login", { replace: true });
      }
    };

    verifySessionAndRedirect();
  }, [navigate]);

  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ background: "var(--gradient-night-ops)" }}
    >
      <div className="text-center space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <p className="text-sm text-muted-foreground">Completing sign in...</p>
      </div>
    </div>
  );
};
