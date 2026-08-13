import { useState, useRef, useCallback } from "react";
import { useDebouncedCallback } from "use-debounce";

type ValidationStatus = "idle" | "checking" | "available" | "taken" | "error";

interface UseAsyncValidationOptions {
  debounceMs?: number;
  mode?: "onChange" | "onBlur";
}

interface UseAsyncValidationReturn {
  status: ValidationStatus;
  validate: (value: string) => void;
  validateImmediate: (value: string) => void;
  reset: () => void;
}

export function useAsyncValidation(
  validateFn: (value: string, signal: AbortSignal) => Promise<boolean>,
  options: UseAsyncValidationOptions = {}
): UseAsyncValidationReturn {
  const { debounceMs = 500, mode = "onChange" } = options;
  const [status, setStatus] = useState<ValidationStatus>("idle");
  const abortControllerRef = useRef<AbortController | null>(null);

  const validateImmediate = useCallback(
    async (value: string) => {
      // Abort previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      // Create new abort controller
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setStatus("checking");

      try {
        const isAvailable = await validateFn(value, controller.signal);
        // Only update state if this request wasn't aborted
        if (!controller.signal.aborted) {
          setStatus(isAvailable ? "available" : "taken");
        }
      } catch (error) {
        // Ignore abort errors (request was cancelled)
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        // Only update state if this request wasn't aborted
        if (!controller.signal.aborted) {
          setStatus("error");
        }
      }
    },
    [validateFn]
  );

  // Debounced version for onChange mode
  const validateDebounced = useDebouncedCallback(validateImmediate, debounceMs);

  const validate = useCallback(
    (value: string) => {
      if (mode === "onBlur") {
        validateImmediate(value);
      } else {
        validateDebounced(value);
      }
    },
    [mode, validateImmediate, validateDebounced]
  );

  const reset = useCallback(() => {
    // Cancel any pending debounced call (prevents stale partial-value
    // validation firing after a suggestion chip is clicked)
    validateDebounced.cancel();
    // Abort any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStatus("idle");
  }, [validateDebounced]);

  return {
    status,
    validate,
    validateImmediate,
    reset,
  };
}
