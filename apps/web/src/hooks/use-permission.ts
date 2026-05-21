import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { hasPermission } from "../lib/permissions";
import type { Permission, Role } from "../lib/permissions";

export interface UsePermissionResult {
  /**
   * Helper function to check if the current user has a specific permission.
   */
  can: (permission: Permission) => boolean;
  /**
   * The active role of the user within their current organization.
   */
  role: Role | undefined;
  /**
   * Boolean flag indicating whether the user profile query is loading.
   */
  isLoading: boolean;
}

/**
 * React hook to access role and permission checks within the current organization.
 */
export function usePermission(): UsePermissionResult {
  const viewer = useQuery(api.users.viewer);
  const isLoading = viewer === undefined;

  // viewer.role will be resolved by the backend if organizationId is active
  const role = viewer?.role as Role | undefined;

  const can = (permission: Permission): boolean => {
    if (isLoading || !role) {
      return false;
    }
    return hasPermission(role, permission);
  };

  return {
    can,
    role,
    isLoading,
  };
}
