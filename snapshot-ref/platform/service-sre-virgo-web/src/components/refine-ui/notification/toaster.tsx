import { useTheme } from "@/components/refine-ui/theme/theme-provider";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="top-right"
      visibleToasts={4}
      richColors
      closeButton
      expand={false}
      gap={8}
      toastOptions={{
        duration: 5000, // Default 5s (info). Override per-type at call site: toast.success('...', { duration: 3000 })
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}
