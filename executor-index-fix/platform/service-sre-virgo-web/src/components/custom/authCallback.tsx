import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { config } from "../../config";

export const AuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(true);
  const hasRun = useRef(false);

  useEffect(() => {
    // Prevent double execution in React Strict Mode
    if (hasRun.current) {
      return;
    }
    hasRun.current = true;

    const handleCallback = async () => {
      const code = searchParams.get("code");
      const errorParam = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");

      if (errorParam) {
        setError(errorDescription || errorParam);
        setIsProcessing(false);
        return;
      }

      if (!code) {
        setError("No authorization code received");
        setIsProcessing(false);
        return;
      }

      // Retrieve code_verifier from sessionStorage
      const codeVerifier = sessionStorage.getItem('pkce_code_verifier');
      if (!codeVerifier) {
        setError("PKCE code verifier not found. Please try logging in again.");
        setIsProcessing(false);
        return;
      }

      // Clear the code_verifier from storage (one-time use)
      sessionStorage.removeItem('pkce_code_verifier');

      try {
        // Send the authorization code and code_verifier to the backend callback endpoint
        const response = await fetch(
          `${config.API_URL}/auth/callback?code=${encodeURIComponent(code)}&code_verifier=${encodeURIComponent(codeVerifier)}`,
          {
            credentials: "include", // Include cookies for session
          }
        );

        if (response.ok) {
          // Authentication successful, redirect to home
          navigate("/", { replace: true });
        } else {
          const data = await response.json();
          setError(data.detail || "Authentication failed");
          setIsProcessing(false);
        }
      } catch (err) {
        console.error("Callback processing error:", err);
        setError("Failed to process authentication");
        setIsProcessing(false);
      }
    };

    handleCallback();
  }, [searchParams, navigate]);

  if (error) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        <h1>Authentication Error</h1>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={() => navigate("/login")}>
          Return to Login
        </button>
      </div>
    );
  }

  if (isProcessing) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        <h1>Authenticating...</h1>
        <p>Please wait while we complete your sign-in.</p>
      </div>
    );
  }

  return null;
};
