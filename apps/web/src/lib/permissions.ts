export type Role = "owner" | "admin" | "editor" | "viewer";

export type Permission =
  | "manage_org"        // Update organization name, upload logo
  | "manage_members"    // Add/remove members, change user roles (future work)
  | "manage_invitations"// Create, resend, revoke organization invitations
  | "manage_billing"    // Switch pricing plans, purchase booster token packs
  | "edit_content"      // Mock permission for regular editor content updates
  | "view_content";     // Mock permission for general viewing

// Declarative permission matrix mapping Roles to their allowed Permissions.
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    "manage_org",
    "manage_members",
    "manage_invitations",
    "manage_billing",
    "edit_content",
    "view_content",
  ],
  admin: [
    "manage_org",
    "manage_members",
    "manage_invitations",
    "manage_billing",
    "edit_content",
    "view_content",
  ],
  editor: [
    "edit_content",
    "view_content",
  ],
  viewer: [
    "view_content",
  ],
};

/**
 * Checks whether a given role is allowed to perform an action requiring a specific permission.
 * Returns false if the role is unrecognized or lacks the permission.
 */
export function hasPermission(role: Role | string | undefined, permission: Permission): boolean {
  if (!role) return false;
  
  // Normalize string if necessary, and check if it's a valid Role
  const normalizedRole = role.toLowerCase() as Role;
  if (!(normalizedRole in ROLE_PERMISSIONS)) {
    return false;
  }
  
  return ROLE_PERMISSIONS[normalizedRole].includes(permission);
}
