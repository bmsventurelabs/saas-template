import React from "react";
import { usePermission } from "../hooks/use-permission";
import type { Permission } from "../lib/permissions";

export interface GuardProps {
  /**
   * The permission required to render the child elements.
   */
  permission: Permission;
  /**
   * Optional React node to render if the user does not have the required permission.
   */
  fallback?: React.ReactNode;
  /**
   * Content to render when authorized.
   */
  children: React.ReactNode;
}

/**
 * Declarative component to secure and hide UI elements based on role-based permissions.
 */
export function Guard({ permission, fallback = null, children }: GuardProps) {
  const { can, isLoading } = usePermission();

  // While fetching the user identity, do not show contents or fallback
  if (isLoading) {
    return null;
  }

  if (!can(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
