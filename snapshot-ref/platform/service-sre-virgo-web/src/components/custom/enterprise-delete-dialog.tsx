import { useDelete } from "@refinedev/core";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type EnterpriseDeleteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enterprise: { id: string; name: string } | null;
  contactCount: number;
  tenantCount: number;
};

export function EnterpriseDeleteDialog({
  open,
  onOpenChange,
  enterprise,
  contactCount,
  tenantCount,
}: EnterpriseDeleteDialogProps) {
  const [confirmText, setConfirmText] = React.useState("");
  const { mutate: deleteEnterprise, mutation } = useDelete();

  const isLoading = mutation.isPending;
  const isBlocked = tenantCount > 0;
  const canDelete = confirmText === enterprise?.name;

  // Reset confirm text when dialog closes
  React.useEffect(() => {
    if (!open) {
      setConfirmText("");
    }
  }, [open]);

  const handleDelete = () => {
    if (!enterprise || !canDelete) return;

    deleteEnterprise(
      {
        resource: "customers/enterprises",
        id: enterprise.id,
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: () => {
          toast.success("Enterprise deleted successfully", {
            position: "top-right",
          });
          onOpenChange(false);
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to delete enterprise", {
            position: "top-right",
          });
        },
      }
    );
  };

  // Blocked state - tenant count > 0
  if (isBlocked) {
    return (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <AlertDialogTitle>Cannot delete enterprise</AlertDialogTitle>
            </div>
            <AlertDialogDescription>
              This enterprise has {tenantCount} associated tenant
              {tenantCount !== 1 ? "s" : ""}. Remove all tenant associations before
              deleting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => onOpenChange(false)}>
              Close
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  // Deletion allowed - show destructive confirmation with type-to-confirm
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete enterprise</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                This will permanently delete <strong>{enterprise?.name}</strong>
                {contactCount > 0 && (
                  <>
                    {" "}
                    and{" "}
                    <strong>
                      {contactCount} contact{contactCount !== 1 ? "s" : ""}
                    </strong>{" "}
                    associated with it
                  </>
                )}
                .
              </p>
              <div className="space-y-2">
                <Label
                  htmlFor="confirm-name"
                  className="text-sm font-normal text-muted-foreground"
                >
                  Type <strong>{enterprise?.name}</strong> to confirm
                </Label>
                <Input
                  id="confirm-name"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={enterprise?.name}
                  className="font-mono"
                  autoComplete="off"
                />
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={!canDelete || isLoading}
            onClick={handleDelete}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
