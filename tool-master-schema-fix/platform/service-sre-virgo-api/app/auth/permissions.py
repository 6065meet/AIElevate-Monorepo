"""RBAC permission dependencies for BTG workflows."""

from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from library_ai_logging import setup_logging

from app.auth.session import session_manager
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings

logger = setup_logging(settings.service_name)


async def get_current_user_teams(
    request: Request,
    data_client: VirgoDataClient = Depends(get_virgo_data_client),
) -> dict:
    """FastAPI dependency: resolve session and return user teams with roles.

    Queries team_has_user and team_has_role at request time — never cached.

    Args:
        request: FastAPI request (reads session_id cookie)
        data_client: Injected VirgoDataClient

    Returns:
        Dict with user_id, email, name, and teams list
        (each team has team_id, team_name, is_manager, roles)

    Raises:
        HTTPException 401: If session cookie missing or session invalid

    """
    session_id = request.cookies.get("session_id")
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    session_data = session_manager.get_session(session_id)
    if not session_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    user_email = session_data.get("user_email")
    user_name = session_data.get("user_data", {}).get("name")

    # 1. Resolve user record by email
    user_lookup = await data_client.list_entities(
        "user",
        page=1,
        page_size=1,
        filters={"email": f"eq:{user_email}"},
    )
    if not user_lookup.get("items"):
        logger.warning("User not found in data service", email=user_email)
        return {
            "user_id": None,
            "email": user_email,
            "name": user_name,
            "teams": [],
        }

    user_record = user_lookup["items"][0]
    user_id = user_record["id"]

    # 2. Get all team memberships for this user (single request)
    memberships_result = await data_client.list_entities(
        "team_has_user",
        page=1,
        page_size=100,
        filters={"user_id": f"eq:{user_id}"},
    )
    memberships = memberships_result.get("items", [])

    if not memberships:
        return {
            "user_id": user_id,
            "email": user_email,
            "name": user_name,
            "teams": [],
        }

    # 3. Batch-fetch team_has_role for all team IDs (single request using `in` operator)
    team_ids = [m["team_id"] for m in memberships]
    team_ids_csv = ",".join(team_ids)
    roles_result = await data_client.list_entities(
        "team_has_role",
        page=1,
        page_size=200,
        filters={"team_id": f"in:{team_ids_csv}"},
    )
    team_role_rows = roles_result.get("items", [])

    # 4. Batch-fetch role names for all role IDs found
    all_role_ids = list({r["role_id"] for r in team_role_rows})
    role_name_map: dict[str, str] = {}
    if all_role_ids:
        role_ids_csv = ",".join(all_role_ids)
        roles_lookup = await data_client.list_entities(
            "role",
            page=1,
            page_size=200,
            filters={"id": f"in:{role_ids_csv}"},
        )
        for role in roles_lookup.get("items", []):
            role_name_map[role["id"]] = role["name"]

    # Build a team_id -> [role_name, ...] map
    team_roles_map: dict[str, list[str]] = {}
    for row in team_role_rows:
        tid = row["team_id"]
        rname = role_name_map.get(row["role_id"], "")
        if rname:
            team_roles_map.setdefault(tid, []).append(rname)

    # 5. Assemble team objects
    teams = []
    for m in memberships:
        team_id = m["team_id"]
        teams.append(
            {
                "team_id": team_id,
                "team_name": m.get("team_name", ""),
                "is_manager": bool(m.get("is_manager", False)),
                "roles": team_roles_map.get(team_id, []),
            }
        )

    logger.debug(
        "Resolved user teams",
        user_id=user_id,
        team_count=len(teams),
    )
    return {
        "user_id": user_id,
        "email": user_email,
        "name": user_name,
        "teams": teams,
    }


async def require_manager_role(
    user_teams: dict = Depends(get_current_user_teams),
) -> dict:
    """FastAPI dependency: require user to be a manager of at least one team.

    Args:
        user_teams: Resolved from get_current_user_teams

    Returns:
        user_teams dict (passes through for downstream use)

    Raises:
        HTTPException 403: If user has no manager teams

    """
    if not any(t["is_manager"] for t in user_teams.get("teams", [])):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manager role required",
        )
    return user_teams


async def require_btg_submitter(
    user_teams: dict = Depends(get_current_user_teams),
) -> dict:
    """FastAPI dependency: require user to have BTG Requester role in a team.

    Args:
        user_teams: Resolved from get_current_user_teams

    Returns:
        user_teams dict (passes through for downstream use)

    Raises:
        HTTPException 403: If user lacks BTG Requester role in any team

    """
    if not any(
        "BTG Requester" in t.get("roles", []) for t in user_teams.get("teams", [])
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="BTG Requester role required",
        )
    return user_teams


async def require_btg_submitter_or_manager(
    user_teams: dict = Depends(get_current_user_teams),
) -> dict:
    """FastAPI dependency: require BTG Requester role OR manager status.

    Used for actions that the requester can perform on their own requests
    and managers can perform on any request (e.g. closing active access).

    Args:
        user_teams: Resolved from get_current_user_teams

    Returns:
        user_teams dict (passes through for downstream use)

    Raises:
        HTTPException 403: If user lacks both BTG Requester role and manager status

    """
    has_btg_role = any(
        "BTG Requester" in t.get("roles", []) for t in user_teams.get("teams", [])
    )
    is_manager = any(t["is_manager"] for t in user_teams.get("teams", []))
    if not has_btg_role and not is_manager:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="BTG Requester role or Manager role required",
        )
    return user_teams


async def require_admin_role(
    user_teams: dict = Depends(get_current_user_teams),
) -> dict:
    """FastAPI dependency: require user to have Administrator role in a team.

    Args:
        user_teams: Resolved from get_current_user_teams

    Returns:
        user_teams dict (passes through for downstream use)

    Raises:
        HTTPException 403: If user lacks Administrator role in any team

    """
    if not any(
        "Administrator" in t.get("roles", []) for t in user_teams.get("teams", [])
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role required",
        )
    return user_teams


def _user_has_any_role(user_teams: dict, role_names: set[str]) -> bool:
    """Return True if the user holds any of `role_names` in any team."""
    return any(
        any(r in role_names for r in t.get("roles", []))
        for t in user_teams.get("teams", [])
    )


async def require_admin_or_collaborator(
    user_teams: dict = Depends(get_current_user_teams),
) -> dict:
    """FastAPI dependency: require Administrator OR Collaborator role.

    Used for write operations that have no per-resource owner check available
    (e.g. creating a new tenant).

    Raises:
        HTTPException 403: If the user lacks both Administrator and Collaborator
            roles in every team.

    """
    if not _user_has_any_role(user_teams, {"Administrator", "Collaborator"}):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator or Collaborator role required",
        )
    return user_teams


async def require_tenant_writer(
    tenant_id: UUID,
    user_teams: dict = Depends(get_current_user_teams),
    data_client: VirgoDataClient = Depends(get_virgo_data_client),
) -> dict:
    """FastAPI dependency: require write access to a specific tenant.

    Write is granted when the caller either:
      - holds Administrator or Collaborator role in any team, or
      - is the tenant's owner (`tenant.virgo_user_owner_user_id`).

    Reads remain open to any authenticated user; this dependency gates
    PUT/PATCH/DELETE on `/tenants/{tenant_id}` only.

    Raises:
        HTTPException 403: If the caller is neither admin/collaborator nor owner.
        HTTPException 404: If the tenant does not exist.

    """
    if _user_has_any_role(user_teams, {"Administrator", "Collaborator"}):
        return user_teams

    user_id = user_teams.get("user_id")
    if user_id:
        tenant = await data_client.get_entity("tenant", tenant_id)
        if tenant is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        owner_id = tenant.get("virgo_user_owner_user_id")
        if owner_id is not None and str(owner_id) == str(user_id):
            return user_teams

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Administrator/Collaborator role or tenant ownership required",
    )
