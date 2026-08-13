import { useList } from "@refinedev/core";

/**
 * Returns the count of pending BTG requests for the sidebar badge.
 * Uses Refine's useList so the count auto-refreshes when `btg_requests`
 * queries are invalidated (e.g. after approve/decline).
 * Returns 0 when isManager is false.
 */
export function usePendingApprovalCount(isManager: boolean): number {
  const { result } = useList({
    resource: "btg_requests",
    pagination: { currentPage: 1, pageSize: 1 },
    filters: [{ field: "status", operator: "eq", value: "PENDING" }],
    queryOptions: {
      enabled: isManager,
      refetchInterval: 45_000,
    },
  });

  return isManager ? (result?.total ?? 0) : 0;
}
