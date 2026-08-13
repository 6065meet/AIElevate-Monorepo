import { XCircle, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { FieldError } from "../utils/errorMapping";

interface ErrorSummaryProps {
  errors: FieldError[];
  onNavigateToField: (step: number, field: string) => void;
  onDismiss: () => void;
}

/**
 * Error summary component that displays validation errors with clickable links
 * to navigate to the errored field's step.
 */
export function ErrorSummary({
  errors,
  onNavigateToField,
  onDismiss,
}: ErrorSummaryProps) {
  if (errors.length === 0) return null;

  return (
    <Alert variant="destructive" className="mb-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2">
          <XCircle className="h-5 w-5 mt-0.5" />
          <div>
            <AlertTitle className="mb-2">Please fix the following errors</AlertTitle>
            <AlertDescription>
              <ul className="space-y-1">
                {errors.map((error, index) => (
                  <li key={index}>
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-destructive underline"
                      onClick={() => onNavigateToField(error.step, error.field)}
                    >
                      {error.label}: {error.message}
                    </Button>
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="shrink-0"
        >
          Dismiss
        </Button>
      </div>
    </Alert>
  );
}

interface NonFieldErrorProps {
  error: string;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * Non-field error banner with Retry button for network/server errors.
 */
export function NonFieldError({ error, onRetry, onDismiss }: NonFieldErrorProps) {
  return (
    <Alert variant="destructive" className="mb-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2">
          <AlertCircle className="h-5 w-5 mt-0.5" />
          <div>
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error} Please try again.</AlertDescription>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>
      </div>
    </Alert>
  );
}
