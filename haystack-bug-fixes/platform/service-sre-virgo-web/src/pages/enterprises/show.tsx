import { useOne, useList, useCreate, useUpdate, useDelete } from "@refinedev/core";
import { toast } from "sonner";
import { useParams } from "react-router";
import { ShowView, ShowViewHeader } from "@/components/refine-ui/views/show-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/custom/status-badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Landmark,
  Building2,
  Users,
  Plus,
  Calendar,
  Mail,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  ExternalLink,
  MoreHorizontal,
  UserMinus,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/format-date";
import * as React from "react";

// Type definitions
interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  enterprise_id: string;
}

interface Tenant {
  id: string;
  name: string;
  status: string;
  environment?: string;
  created_at: string;
  enterprise_id: string;
  virgo_user_owner_user_id?: string | null;
  customer_contact_tenant_admin_contact_id?: string | null;
}

interface User {
  id: string;
  name: string;
  email: string;
  status: string;
  last_sign_in_at: string | null;
}

// Helper to get status border color
function getStatusBorderColor(status: string): string {
  const normalizedStatus = status.toLowerCase();
  if (normalizedStatus === "active") return "border-l-green-500";
  if (normalizedStatus === "warning") return "border-l-amber-500";
  if (normalizedStatus === "error" || normalizedStatus === "critical")
    return "border-l-red-500";
  return "border-l-gray-400";
}

type SortDirection = "asc" | "desc" | null;

function cycleSortDirection(current: SortDirection): SortDirection {
  if (current === null) return "asc";
  if (current === "asc") return "desc";
  return null;
}

function getSortIcon(direction: SortDirection): React.ReactElement {
  if (direction === "asc") return <ArrowUp className="h-4 w-4" />;
  if (direction === "desc") return <ArrowDown className="h-4 w-4" />;
  return <ArrowUpDown className="h-4 w-4" />;
}

export const ShowEnterprise = () => {
  const { id } = useParams();

  // Search and sort state
  const [contactSearch, setContactSearch] = React.useState("");
  const [contactSortDir, setContactSortDir] = React.useState<SortDirection>(null);
  const [employeeSearch, setEmployeeSearch] = React.useState("");
  const [employeeSortDir, setEmployeeSortDir] = React.useState<SortDirection>(null);

  // Contact CRUD state
  const [contactSheetOpen, setContactSheetOpen] = React.useState(false);
  const [editingContact, setEditingContact] = React.useState<Contact | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletingContact, setDeletingContact] = React.useState<Contact | null>(null);

  // Employee create sheet state
  const [employeeSheetOpen, setEmployeeSheetOpen] = React.useState(false);
  const [empName, setEmpName] = React.useState("");
  const [empEmail, setEmpEmail] = React.useState("");
  const [empStatus, setEmpStatus] = React.useState<"Active" | "Inactive">("Active");
  const [empTenantId, setEmpTenantId] = React.useState("");

  // Remove employee confirm dialog state
  const [removeEmployeeDialogOpen, setRemoveEmployeeDialogOpen] = React.useState(false);
  const [removingEmployee, setRemovingEmployee] = React.useState<User | null>(null);

  // Contact form state
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");

  // Fetch enterprise data
  const {
    result: enterprise,
    query: { isLoading: enterpriseLoading },
  } = useOne({
    resource: "customers/enterprises",
    id,
  });

  // Fetch contacts for this enterprise
  const { result: contactsResult } = useList({
    resource: "customers/contacts",
    filters: [{ field: "customer_enterprise_id", operator: "eq", value: id }],
    pagination: { pageSize: 100 },
    queryOptions: {
      enabled: !!id,
    },
  });

  // Fetch tenants for this enterprise
  const { result: tenantsResult } = useList({
    resource: "tenants",
    filters: [{ field: "enterprise_id", operator: "eq", value: id }],
    pagination: { pageSize: 100 },
    queryOptions: {
      enabled: !!id,
    },
  });

  // Fetch users (employees)
  const { result: usersResult } = useList({
    resource: "users",
    pagination: { pageSize: 100 },
  });

  // Contact mutations
  const { mutate: createContact, mutation: createMutation } = useCreate();
  const { mutate: updateContact, mutation: updateMutation } = useUpdate();
  const { mutate: deleteContact, mutation: deleteMutation } = useDelete();

  // Employee mutations
  const { mutate: createEmployee, mutation: createEmployeeMutation } = useCreate();
  const { mutate: assignTenantOwner, mutation: assignTenantMutation } = useUpdate();
  const isCreatingEmployee =
    createEmployeeMutation.isPending || assignTenantMutation.isPending;

  const isCreating = createMutation.isPending;
  const isUpdating = updateMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  const contacts = React.useMemo(
    () => (contactsResult?.data as Contact[]) || [],
    [contactsResult?.data]
  );
  const tenants = React.useMemo(
    () => (tenantsResult?.data as Tenant[]) || [],
    [tenantsResult?.data]
  );
  const users = React.useMemo(
    () => (usersResult?.data as User[]) || [],
    [usersResult?.data]
  );

  // Count tenants owned by each user
  const tenantCountByUser = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const tenant of tenants) {
      if (tenant.virgo_user_owner_user_id) {
        counts.set(
          tenant.virgo_user_owner_user_id,
          (counts.get(tenant.virgo_user_owner_user_id) || 0) + 1
        );
      }
    }
    return counts;
  }, [tenants]);

  // Only show users who own at least one tenant in this enterprise
  const enterpriseUsers = React.useMemo(
    () => users.filter((u) => tenantCountByUser.has(u.id)),
    [users, tenantCountByUser]
  );

  // Set of contact IDs that are tenant admins in this enterprise
  const contactTenantAdminIds = React.useMemo(() => {
    return new Set(
      tenants
        .map((t) => t.customer_contact_tenant_admin_contact_id)
        .filter(Boolean) as string[]
    );
  }, [tenants]);

  // Filter employees based on search
  const filteredEmployees = React.useMemo(() => {
    if (!employeeSearch) return enterpriseUsers;

    const searchLower = employeeSearch.toLowerCase();
    return enterpriseUsers.filter((user) => {
      const name = (user.name || "").toLowerCase();
      const email = (user.email || "").toLowerCase();
      return name.includes(searchLower) || email.includes(searchLower);
    });
  }, [enterpriseUsers, employeeSearch]);

  // Sort employees
  const sortedEmployees = React.useMemo(() => {
    if (!employeeSortDir) return filteredEmployees;

    return [...filteredEmployees].sort((a, b) => {
      const nameA = (a.name || "").toLowerCase();
      const nameB = (b.name || "").toLowerCase();
      return employeeSortDir === "asc"
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });
  }, [filteredEmployees, employeeSortDir]);

  // Filter contacts based on search
  const filteredContacts = React.useMemo(() => {
    if (!contactSearch) return contacts;

    const searchLower = contactSearch.toLowerCase();
    return contacts.filter((contact) => {
      const fullName =
        `${contact.first_name || ""} ${contact.last_name || ""}`.toLowerCase();
      const email = (contact.email || "").toLowerCase();
      return fullName.includes(searchLower) || email.includes(searchLower);
    });
  }, [contacts, contactSearch]);

  // Sort contacts
  const sortedContacts = React.useMemo(() => {
    if (!contactSortDir) return filteredContacts;

    return [...filteredContacts].sort((a, b) => {
      const nameA = `${a.first_name || ""} ${a.last_name || ""}`.toLowerCase();
      const nameB = `${b.first_name || ""} ${b.last_name || ""}`.toLowerCase();
      return contactSortDir === "asc"
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });
  }, [filteredContacts, contactSortDir]);

  // Employee sheet handlers
  const openEmployeeSheet = () => {
    setEmpName("");
    setEmpEmail("");
    setEmpStatus("Active");
    setEmpTenantId("");
    setEmployeeSheetOpen(true);
  };

  const closeEmployeeSheet = () => setEmployeeSheetOpen(false);

  const handleEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createEmployee(
      {
        resource: "users",
        values: { name: empName, email: empEmail, status: empStatus },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: (data) => {
          const newUserId = (data.data as { id: string }).id;
          assignTenantOwner(
            {
              resource: "tenants",
              id: empTenantId,
              values: { virgo_user_owner_user_id: newUserId },
              successNotification: false,
              errorNotification: false,
            },
            {
              onSuccess: () => {
                toast.success("Employee created and assigned to tenant", {
                  position: "top-right",
                });
                closeEmployeeSheet();
              },
              onError: (error) => {
                toast.error(
                  error?.message || "Employee created but failed to assign to tenant",
                  { position: "top-right" }
                );
              },
            }
          );
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to create employee", {
            position: "top-right",
          });
        },
      }
    );
  };

  // Remove handlers
  const handleRemoveEmployee = (user: User) => {
    const count = tenantCountByUser.get(user.id) || 0;
    if (count > 1) {
      toast.info(
        `${user.name} owns ${count} tenants in this enterprise. Visit each tenant page to reassign ownership individually.`,
        { position: "top-right" }
      );
      return;
    }
    setRemovingEmployee(user);
    setRemoveEmployeeDialogOpen(true);
  };

  const handleRemoveEmployeeConfirm = () => {
    if (!removingEmployee) return;
    const tenant = tenants.find(
      (t) => t.virgo_user_owner_user_id === removingEmployee.id
    );
    if (!tenant) return;
    assignTenantOwner(
      {
        resource: "tenants",
        id: tenant.id,
        values: { virgo_user_owner_user_id: null },
        successNotification: false,
        errorNotification: false,
      },
      {
        onSuccess: () => {
          toast.success(`${removingEmployee.name} removed from enterprise`, {
            position: "top-right",
          });
          setRemoveEmployeeDialogOpen(false);
          setRemovingEmployee(null);
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to remove employee", {
            position: "top-right",
          });
        },
      }
    );
  };

  const handleRemoveContact = (contact: Contact) => {
    if (contactTenantAdminIds.has(contact.id)) {
      const fullName = `${contact.first_name} ${contact.last_name}`;
      toast.info(
        `Cannot remove ${fullName}: they are the tenant administrator for one or more tenants in this enterprise. Reassign the tenant admin first.`,
        { position: "top-right" }
      );
      return;
    }
    openDeleteDialog(contact);
  };

  // Contact Sheet handlers
  const openCreateSheet = () => {
    setEditingContact(null);
    setFirstName("");
    setLastName("");
    setEmail("");
    setContactSheetOpen(true);
  };

  const openEditSheet = (contact: Contact) => {
    setEditingContact(contact);
    setFirstName(contact.first_name);
    setLastName(contact.last_name);
    setEmail(contact.email);
    setContactSheetOpen(true);
  };

  const closeContactSheet = () => {
    setContactSheetOpen(false);
    setEditingContact(null);
    setFirstName("");
    setLastName("");
    setEmail("");
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingContact) {
      // Update existing contact
      updateContact(
        {
          resource: "customers/contacts",
          id: editingContact.id,
          values: {
            first_name: firstName,
            last_name: lastName,
            email,
          },
        },
        {
          onSuccess: () => {
            closeContactSheet();
          },
        }
      );
    } else {
      // Create new contact
      createContact(
        {
          resource: "customers/contacts",
          values: {
            first_name: firstName,
            last_name: lastName,
            email,
            customer_enterprise_id: id,
          },
        },
        {
          onSuccess: () => {
            closeContactSheet();
          },
        }
      );
    }
  };

  // Delete dialog handlers
  const openDeleteDialog = (contact: Contact) => {
    setDeletingContact(contact);
    setDeleteDialogOpen(true);
  };

  const closeDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setDeletingContact(null);
  };

  const handleDeleteConfirm = () => {
    if (deletingContact) {
      deleteContact(
        {
          resource: "customers/contacts",
          id: deletingContact.id,
        },
        {
          onSuccess: () => {
            closeDeleteDialog();
          },
        }
      );
    }
  };

  // Loading state
  if (enterpriseLoading) {
    return (
      <ShowView>
        <ShowViewHeader />

        {/* Header skeleton */}
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="flex items-center gap-2 mt-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-24" />
        </div>

        {/* Cards skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </ShowView>
    );
  }

  return (
    <ShowView>
      <ShowViewHeader />

      {/* Enterprise header section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Landmark className="h-8 w-8 text-muted-foreground" />
          <h1 className="text-3xl font-bold">{enterprise?.name}</h1>
        </div>

        <div className="text-sm text-muted-foreground">
          {enterprise?.crm_external_ref ? (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs h-7"
                    asChild
                  >
                    <a
                      href={enterprise.crm_external_ref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-3 w-3" />
                      CRM Reference
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs break-all">{enterprise.crm_external_ref}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : (
            <span className="italic">No CRM reference</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            <Users className="h-3 w-3 mr-1" />
            {contacts.length}{" "}
            {contacts.length === 1 ? "Customer Contact" : "Customer Contacts"}
          </Badge>
          <Badge variant="secondary">
            <Building2 className="h-3 w-3 mr-1" />
            {tenants.length} {tenants.length === 1 ? "Tenant" : "Tenants"}
          </Badge>
          <Badge variant="secondary">
            <Users className="h-3 w-3 mr-1" />
            {users.length} {users.length === 1 ? "Employee" : "Employees"}
          </Badge>
        </div>

        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            Created {formatDate(enterprise?.created_at)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            Updated {formatDate(enterprise?.updated_at)}
          </span>
        </div>
      </div>

      {/* Two-column card grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Contacts section (left card) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle>Customer Contacts ({contacts.length})</CardTitle>
            <Button onClick={openCreateSheet} size="sm">
              <Plus className="mr-2 h-4 w-4" />
              Add Contact
            </Button>
          </CardHeader>
          <CardContent>
            {contacts.length > 0 ? (
              <>
                {/* Search input */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search contacts..."
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>

                {/* Contacts table */}
                {sortedContacts.length > 0 ? (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>
                            <button
                              onClick={() =>
                                setContactSortDir(cycleSortDirection(contactSortDir))
                              }
                              className="flex items-center gap-1 hover:text-foreground"
                            >
                              <span>Full Name</span>
                              {getSortIcon(contactSortDir)}
                            </button>
                          </TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead className="text-right w-24">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedContacts.map((contact) => (
                          <TableRow key={contact.id}>
                            <TableCell className="font-medium">
                              {contact.first_name} {contact.last_name}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5" />
                                {contact.email}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Open menu</span>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => openEditSheet(contact)}
                                  >
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Edit contact
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleRemoveContact(contact)}
                                    className="text-destructive focus:text-destructive"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Remove contact
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 gap-4">
                    <div className="rounded-full bg-muted p-4">
                      <Users className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="text-center space-y-2">
                      <h3 className="text-sm font-semibold">
                        No contacts match your search
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Try adjusting your search terms
                      </p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="rounded-full bg-muted p-4">
                  <Users className="h-6 w-6 text-muted-foreground" />
                </div>
                <div className="text-center space-y-2">
                  <h3 className="text-sm font-semibold">No contacts yet</h3>
                  <p className="text-xs text-muted-foreground">
                    Add the first contact for this enterprise
                  </p>
                </div>
                <Button onClick={openCreateSheet}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Contact
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tenants section (right card) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle>Tenants ({tenants.length})</CardTitle>
            <Button asChild size="sm">
              <a
                href={`/tenants/wizard?enterprise_id=${id}&enterprise_name=${encodeURIComponent(enterprise?.name || "")}`}
              >
                <Plus className="mr-2 h-4 w-4" />
                Create Tenant
              </a>
            </Button>
          </CardHeader>
          <CardContent>
            {tenants.length > 0 ? (
              <div className="space-y-3">
                {tenants.map((tenant) => (
                  <a
                    key={tenant.id}
                    href={`/tenants/show/${tenant.id}`}
                    className={`block p-4 rounded-lg border border-l-4 ${getStatusBorderColor(
                      tenant.status
                    )} hover:bg-accent/50 transition`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2">
                        <div className="font-medium">{tenant.name}</div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge status={tenant.status} />
                          {tenant.environment && (
                            <Badge variant="outline">{tenant.environment}</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                          <Calendar className="h-3 w-3" />
                          Created {formatDate(tenant.created_at)}
                        </div>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="rounded-full bg-muted p-4">
                  <Building2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <div className="text-center space-y-2">
                  <h3 className="text-sm font-semibold">No tenants yet</h3>
                  <p className="text-xs text-muted-foreground">
                    Create the first tenant for this enterprise
                  </p>
                </div>
                <Button asChild>
                  <a
                    href={`/tenants/wizard?enterprise_id=${id}&enterprise_name=${encodeURIComponent(enterprise?.name || "")}`}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Create Tenant
                  </a>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Employees section (full width) */}
      <Card className="mt-6">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>Employees ({enterpriseUsers.length})</CardTitle>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    size="sm"
                    onClick={openEmployeeSheet}
                    disabled={tenants.length === 0}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Employee
                  </Button>
                </span>
              </TooltipTrigger>
              {tenants.length === 0 && (
                <TooltipContent>
                  <p>Create a tenant first before adding employees</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </CardHeader>
        <CardContent>
          {enterpriseUsers.length > 0 ? (
            <>
              {/* Search input */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search employees..."
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Employees table */}
              {sortedEmployees.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          <button
                            onClick={() =>
                              setEmployeeSortDir(cycleSortDirection(employeeSortDir))
                            }
                            className="flex items-center gap-1 hover:text-foreground"
                          >
                            <span>Name</span>
                            {getSortIcon(employeeSortDir)}
                          </button>
                        </TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Tenants</TableHead>
                        <TableHead>Last Sign In</TableHead>
                        <TableHead className="text-right w-16">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedEmployees.map((user) => {
                        const ownedCount = tenantCountByUser.get(user.id) || 0;
                        return (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">{user.name}</TableCell>
                            <TableCell className="text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5" />
                                {user.email}
                              </span>
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={user.status} />
                            </TableCell>
                            <TableCell>
                              {ownedCount > 0 ? (
                                <Badge variant="secondary">
                                  <Building2 className="h-3 w-3 mr-1" />
                                  {ownedCount}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">0</span>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {user.last_sign_in_at
                                ? formatDate(user.last_sign_in_at)
                                : "Never"}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Open menu</span>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleRemoveEmployee(user)}
                                    className="text-amber-600 focus:text-amber-600"
                                  >
                                    <UserMinus className="mr-2 h-4 w-4" />
                                    Remove from enterprise
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <div className="rounded-full bg-muted p-4">
                    <Users className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div className="text-center space-y-2">
                    <h3 className="text-sm font-semibold">
                      No employees match your search
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Try adjusting your search terms
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <div className="rounded-full bg-muted p-4">
                <Users className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-sm font-semibold">No employees yet</h3>
                <p className="text-xs text-muted-foreground">
                  Add the first employee to the platform
                </p>
              </div>
              <Button onClick={openEmployeeSheet} disabled={tenants.length === 0}>
                <Plus className="mr-2 h-4 w-4" />
                Add Employee
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Contact Sheet (shared for add/edit) */}
      <Sheet open={contactSheetOpen} onOpenChange={setContactSheetOpen}>
        <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{editingContact ? "Edit Contact" : "Add Contact"}</SheetTitle>
            <SheetDescription>
              {editingContact
                ? "Update contact details"
                : `Add a new contact to ${enterprise?.name}`}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleContactSubmit} className="space-y-6 px-4">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Contact Information
              </h3>

              <div className="space-y-2">
                <Label htmlFor="firstName">
                  First Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="firstName"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  placeholder="Enter first name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">
                  Last Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="lastName"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  placeholder="Enter last name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">
                  Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter email address"
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeContactSheet}
                disabled={isCreating || isUpdating}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating || isUpdating}>
                {isCreating || isUpdating
                  ? "Saving..."
                  : editingContact
                    ? "Save Changes"
                    : "Add Contact"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Add Employee sheet */}
      <Sheet open={employeeSheetOpen} onOpenChange={setEmployeeSheetOpen}>
        <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Add Employee</SheetTitle>
            <SheetDescription>
              Create a new employee and assign them as the owner of a tenant in{" "}
              {enterprise?.name}.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleEmployeeSubmit} className="space-y-6 px-4">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">Tenant Assignment</h3>
              <div className="space-y-2">
                <Label htmlFor="empTenant">
                  Tenant <span className="text-destructive">*</span>
                </Label>
                <Select value={empTenantId} onValueChange={setEmpTenantId} required>
                  <SelectTrigger id="empTenant">
                    <SelectValue placeholder="Select a tenant" />
                  </SelectTrigger>
                  <SelectContent>
                    {tenants.map((tenant) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        <span className="flex items-center gap-2">
                          {tenant.name}
                          {tenant.virgo_user_owner_user_id && (
                            <Badge variant="outline" className="text-xs ml-1">
                              Has owner
                            </Badge>
                          )}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {empTenantId &&
                  tenants.find((t) => t.id === empTenantId)
                    ?.virgo_user_owner_user_id && (
                    <p className="text-xs text-amber-600">
                      This tenant already has an owner. Saving will replace them.
                    </p>
                  )}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold border-b pb-2">
                Employee Information
              </h3>

              <div className="space-y-2">
                <Label htmlFor="empName">
                  Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="empName"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  required
                  placeholder="Enter employee name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="empEmail">
                  Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="empEmail"
                  type="email"
                  value={empEmail}
                  onChange={(e) => setEmpEmail(e.target.value)}
                  required
                  placeholder="Enter email address"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="empStatus">Status</Label>
                <Select
                  value={empStatus}
                  onValueChange={(v) => setEmpStatus(v as "Active" | "Inactive")}
                >
                  <SelectTrigger id="empStatus">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="sticky bottom-0 bg-background pt-4 pb-4 border-t mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeEmployeeSheet}
                disabled={isCreatingEmployee}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingEmployee || !empTenantId}>
                {isCreatingEmployee ? "Saving..." : "Add Employee"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Remove Employee confirmation dialog */}
      <AlertDialog
        open={removeEmployeeDialogOpen}
        onOpenChange={setRemoveEmployeeDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Employee</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{removingEmployee?.name}</strong>{" "}
              from this enterprise? They will be unassigned as the tenant owner but
              their account will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setRemoveEmployeeDialogOpen(false);
                setRemovingEmployee(null);
              }}
              disabled={assignTenantMutation.isPending}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveEmployeeConfirm}
              disabled={assignTenantMutation.isPending}
            >
              {assignTenantMutation.isPending ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <strong>
                {deletingContact?.first_name} {deletingContact?.last_name}
              </strong>
              ? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={closeDeleteDialog} disabled={isDeleting}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ShowView>
  );
};
