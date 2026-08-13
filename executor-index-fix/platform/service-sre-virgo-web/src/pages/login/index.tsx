import { useLogin } from "@refinedev/core";

export const Login = () => {
  const { mutate: login, isPending } = useLogin();

  const handleEntraIDLogin = () => {
    login({});
  };

  return (
    <div style={{ 
      display: "flex", 
      justifyContent: "center", 
      alignItems: "center", 
      minHeight: "100vh",
      background: "#f5f5f5"
    }}>
      <div style={{ 
        background: "white", 
        padding: "2rem", 
        borderRadius: "8px", 
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        textAlign: "center",
        minWidth: "300px"
      }}>
        <h1 style={{ marginBottom: "1.5rem" }}>Virgo Web</h1>
        <p style={{ marginBottom: "2rem", color: "#666" }}>
          Sign in with your Ailevate account
        </p>
        <button
          onClick={handleEntraIDLogin}
          disabled={isPending}
          style={{
            width: "100%",
            padding: "0.75rem 1.5rem",
            background: "#0078d4",
            color: "white",
            border: "none",
            borderRadius: "4px",
            fontSize: "1rem",
            cursor: isPending ? "not-allowed" : "pointer",
            opacity: isPending ? 0.6 : 1,
          }}
        >
          {isPending ? "Redirecting..." : "Sign in with Microsoft"}
        </button>
      </div>
    </div>
  );
};
