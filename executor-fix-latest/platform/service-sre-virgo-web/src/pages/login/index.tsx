import { useLogin } from "@refinedev/core";
import { useState } from "react";

export const Login = () => {
  const { mutate: login } = useLogin();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleEntraIDLogin = () => {
    setIsRedirecting(true);
    login({});
  };

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
        background: "#f5f5f5",
      }}
    >
      <div
        style={{
          background: "white",
          padding: "2rem",
          borderRadius: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          textAlign: "center",
          minWidth: "300px",
        }}
      >
        <h1 style={{ marginBottom: "1.5rem" }}>Virgo Web</h1>
        <p style={{ marginBottom: "2rem", color: "#666" }}>
          Sign in with your Ailevate account
        </p>
        <button
          onClick={handleEntraIDLogin}
          disabled={isRedirecting}
          style={{
            width: "100%",
            padding: "0.75rem 1.5rem",
            background: "#0078d4",
            color: "white",
            border: "none",
            borderRadius: "4px",
            fontSize: "1rem",
            cursor: isRedirecting ? "not-allowed" : "pointer",
            opacity: isRedirecting ? 0.6 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
          }}
        >
          {isRedirecting && (
            <div
              style={{
                width: "16px",
                height: "16px",
                border: "2px solid #ffffff",
                borderTopColor: "transparent",
                borderRadius: "50%",
                animation: "spin 0.6s linear infinite",
              }}
            />
          )}
          {isRedirecting ? "Redirecting..." : "Sign in with Microsoft"}
        </button>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
};
