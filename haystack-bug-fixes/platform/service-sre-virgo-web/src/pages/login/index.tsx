import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { config } from "@/config";

export const Login = () => {
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleEntraIDLogin = () => {
    setIsRedirecting(true);
    // Direct browser redirect — bypass Refine's useLogin mutation to avoid
    // auth state invalidation that causes the Login component to remount
    // and flash "Sign in with Microsoft" before the page navigates away.
    window.location.href = `${config.API_URL}/auth/login`;
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center p-4"
      style={{ background: "var(--gradient-night-ops)" }}
    >
      <Card className="w-full max-w-sm shadow-xl border-0 bg-card/95 backdrop-blur-sm">
        <CardHeader className="items-center text-center space-y-4 pb-2">
          <div className="flex flex-col items-center gap-3">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-primary"
            >
              <path
                d="M3 4H8.2L12 16.5L15.8 4H21L14.2 22H9.8L3 4Z"
                fill="currentColor"
              />
            </svg>
          </div>
          <div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              Virgo Platform
            </CardTitle>
            <CardDescription className="mt-1">
              Sign in with your Ailevate account
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <Button
            onClick={handleEntraIDLogin}
            disabled={isRedirecting}
            className="w-full h-11 text-sm font-medium"
            size="lg"
          >
            {isRedirecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              <>
                <svg
                  className="mr-2 h-5 w-5"
                  viewBox="0 0 21 21"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="1"
                    y="1"
                    width="9"
                    height="9"
                    fill="currentColor"
                    opacity="0.8"
                  />
                  <rect
                    x="11"
                    y="1"
                    width="9"
                    height="9"
                    fill="currentColor"
                    opacity="0.6"
                  />
                  <rect
                    x="1"
                    y="11"
                    width="9"
                    height="9"
                    fill="currentColor"
                    opacity="0.6"
                  />
                  <rect
                    x="11"
                    y="11"
                    width="9"
                    height="9"
                    fill="currentColor"
                    opacity="0.4"
                  />
                </svg>
                Sign in with Microsoft
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
