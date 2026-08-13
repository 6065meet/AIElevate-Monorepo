import { useCreate, useUpdate } from "@refinedev/core";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const userSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters"),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  status: z.enum(["Active", "Inactive"], {
    required_error: "Status is required",
  }),
});

type UserFormValues = z.infer<typeof userSchema>;

type UserFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: any;
  isFirstAccount?: boolean;
  onSuccess?: () => void;
};

export function UserFormSheet({
  open,
  onOpenChange,
  user,
  isFirstAccount = false,
  onSuccess,
}: UserFormSheetProps) {
  const isEditMode = !!user;

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    mode: "onBlur",
    defaultValues: user
      ? {
          name: user.name || "",
          email: user.email || "",
          status: user.status || "Active",
        }
      : {
          name: "",
          email: "",
          status: "Active",
        },
  });

  const { mutate: createUser, mutation: createMutation } = useCreate();
  const { mutate: updateUser, mutation: updateMutation } = useUpdate();

  const isLoading = createMutation.isPending || updateMutation.isPending;

  const onSubmit = (data: UserFormValues) => {
    if (isEditMode) {
      updateUser(
        {
          resource: "users",
          id: user.id,
          values: data,
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: () => {
            toast.success("Employee updated successfully", {
              position: "top-right",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to update employee", {
              position: "top-right",
            });
          },
        }
      );
    } else {
      createUser(
        {
          resource: "users",
          values: data,
          successNotification: false,
          errorNotification: false,
        },
        {
          onSuccess: () => {
            toast.success("Employee created successfully", {
              position: "top-right",
            });
            onOpenChange(false);
          },
          onError: (error) => {
            toast.error(error?.message || "Failed to create employee", {
              position: "top-right",
            });
          },
        }
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {isEditMode ? "Edit Employee" : "Create New Employee"}
          </SheetTitle>
          <SheetDescription>
            {isEditMode
              ? "Update the employee information below"
              : "Fill in the details to create a new employee"}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 px-4">
            {/* Employee Information Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Employee Information
              </h3>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter employee name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="Enter email address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      disabled={isEditMode && isFirstAccount}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                    {isEditMode && isFirstAccount && (
                      <p className="text-xs text-muted-foreground">
                        The primary administrator account cannot be deactivated.
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Sticky Footer */}
            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.clearErrors();
                  onOpenChange(false);
                }}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? "Saving..."
                  : isEditMode
                    ? "Update Employee"
                    : "Create Employee"}
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
