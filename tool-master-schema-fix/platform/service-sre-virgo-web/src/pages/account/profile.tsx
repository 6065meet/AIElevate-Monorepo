import { useCallback, useEffect, useState } from "react";

import { useGetIdentity } from "@refinedev/core";
import {
  Loader2,
  LogOut,
  MonitorSmartphone,
  Shield,
  Users,
  UserCircle,
} from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { config } from "@/config";
import type { IdentityType } from "@/providers/authentication";

type SessionInfo = {
  session_id: string;
  created_at: string;
  expires_at: string;
  is_current: boolean;
};

const getInitials = (name: string) => {
  const parts = name.trim().split(" ");
  const first = parts[0]?.charAt(0).toUpperCase() ?? "";
  const last =
    parts.length > 1 ? (parts[parts.length - 1]?.charAt(0).toUpperCase() ?? "") : "";
  return `${first}${last}`;
};

export function ProfilePage() {
  const navigate = useNavigate();
  const { data: identity, isLoading: identityLoading } = useGetIdentity<IdentityType>();

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await fetch(`${config.API_URL}/auth/sessions`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}`);
      setSessions(await res.json());
    } catch {
      toast.error("Failed to load sessions.");
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRevoke = async (sessionId: string, isCurrent: boolean) => {
    setRevokingId(sessionId);
    try {
      const res = await fetch(`${config.API_URL}/auth/sessions/${sessionId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok && res.status !== 204) throw new Error(`${res.status}`);
      if (isCurrent) {
        navigate("/login");
      } else {
        setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
        toast.success("Session revoked.");
      }
    } catch {
      toast.error("Failed to revoke session.");
    } finally {
      setRevokingId(null);
    }
  };

  const nameParts = (identity?.name ?? "").split(" ");
  const firstName = nameParts[0] ?? "";
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">My Profile</h1>

      {/* ------------------------------------------------------------------ */}
      {/* Section 1: Identity                                                 */}
      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCircle className="h-4 w-4" />
            Identity
          </CardTitle>
          <CardDescription>
            Your account details from Microsoft — managed by your organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {identityLoading ? (
            <div className="flex items-start gap-6">
              <Skeleton className="h-16 w-16 rounded-full shrink-0" />
              <div className="flex flex-col gap-3 flex-1 pt-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-start gap-6">
              <Avatar className="h-16 w-16 shrink-0">
                {identity?.avatar && (
                  <AvatarImage src={identity.avatar} alt={identity.name} />
                )}
                <AvatarFallback className="text-lg">
                  {getInitials(identity?.name ?? "")}
                </AvatarFallback>
              </Avatar>
              <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-sm flex-1">
                <dt className="text-muted-foreground font-medium">First name</dt>
                <dd>{firstName || "—"}</dd>
                <dt className="text-muted-foreground font-medium">Last name</dt>
                <dd>{lastName || "—"}</dd>
                <dt className="text-muted-foreground font-medium">Email</dt>
                <dd className="break-all">{identity?.email ?? "—"}</dd>
              </dl>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ------------------------------------------------------------------ */}
      {/* Section 2: Team memberships                                         */}
      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            Team Memberships
          </CardTitle>
          <CardDescription>
            Teams you belong to and your role within each.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {identityLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : !identity?.teams?.length ? (
            <p className="text-sm text-muted-foreground">
              You are not assigned to any teams.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {identity.teams.map((team) => (
                  <TableRow key={team.team_id}>
                    <TableCell className="font-medium">
                      {team.team_name || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {team.roles.length ? (
                          team.roles.map((role) => (
                            <Badge key={role} variant="secondary">
                              {role}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {team.manager_name ?? "—"}
                    </TableCell>
                    <TableCell>
                      {team.is_manager && (
                        <Badge variant="outline" className="gap-1">
                          <Shield className="h-3 w-3" />
                          Manager
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ------------------------------------------------------------------ */}
      {/* Section 3: Active sessions                                          */}
      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MonitorSmartphone className="h-4 w-4" />
            Active Sessions
          </CardTitle>
          <CardDescription>
            Devices and browsers currently signed in to your account. Revoke any session
            you don&apos;t recognise.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessionsLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : !sessions.length ? (
            <p className="text-sm text-muted-foreground">No active sessions found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session ID</TableHead>
                  <TableHead>Signed in</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => (
                  <TableRow key={session.session_id}>
                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">
                        {session.session_id.slice(0, 8)}&hellip;
                      </span>
                      {session.is_current && (
                        <Badge variant="default" className="ml-2 text-xs">
                          This session
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {new Date(session.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-sm">
                      {new Date(session.expires_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant={session.is_current ? "destructive" : "outline"}
                        size="sm"
                        disabled={revokingId === session.session_id}
                        onClick={() =>
                          handleRevoke(session.session_id, session.is_current)
                        }
                        className="gap-1.5"
                      >
                        {revokingId === session.session_id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <LogOut className="h-3.5 w-3.5" />
                        )}
                        {session.is_current ? "Sign out" : "Revoke"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
