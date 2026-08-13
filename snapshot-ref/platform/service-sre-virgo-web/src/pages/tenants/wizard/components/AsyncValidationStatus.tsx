import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AsyncValidationStatusProps {
  status: "idle" | "checking" | "available" | "taken" | "error";
  errorMessage?: string;
  onRetry?: () => void;
}

export function AsyncValidationStatus({
  status,
  errorMessage,
  onRetry,
}: AsyncValidationStatusProps) {
  if (status === "idle") {
    return <div className="min-h-[24px]" />;
  }

  return (
    <div className="min-h-[24px] flex items-center gap-2 text-sm">
      {status === "checking" && (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Checking availability...</span>
        </>
      )}

      {status === "available" && (
        <>
          <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
          <span className="text-green-600 dark:text-green-400">Available</span>
        </>
      )}

      {status === "taken" && (
        <>
          <XCircle className="h-4 w-4 text-destructive" />
          <span className="text-destructive">
            {errorMessage ||
              "This name is already in use. Try adding a suffix like '-dev' or '-2'"}
          </span>
        </>
      )}

      {status === "error" && (
        <>
          <XCircle className="h-4 w-4 text-destructive" />
          <span className="text-destructive">
            Verification failed - please try again
          </span>
          {onRetry && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onRetry}
              className="ml-2"
            >
              Retry
            </Button>
          )}
        </>
      )}
    </div>
  );
}
