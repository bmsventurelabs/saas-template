import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { sendEmailOrSkip } from "./emails";
import { checkFeatureLimit } from "./billing/helpers";

/**
 * Create a new organization invitation and send an email notification.
 */
export const create = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("editor"), v.literal("viewer")),
    organizationId: v.id("organizations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const email = args.email.trim().toLowerCase();

    // 1. Authorize the sender: must be owner or admin of the organization
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new ConvexError("Unauthorized: Only owners and admins can invite members");
    }

    // 2. Check if the target email is already a member
    const userWithEmail = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email))
      .unique();

    if (userWithEmail) {
      const existingMembership = await ctx.db
        .query("memberships")
        .withIndex("by_userId_organizationId", (q) =>
          q.eq("userId", userWithEmail._id).eq("organizationId", args.organizationId)
        )
        .unique();

      if (existingMembership) {
        throw new ConvexError("User is already a member of this organization");
      }
    }

    // 3. Check for existing active pending invitations
    const existingPending = await ctx.db
      .query("invitations")
      .withIndex("by_email_and_organizationId", (q) =>
        q.eq("email", email).eq("organizationId", args.organizationId)
      )
      .collect();

    const activePending = existingPending.find(
      (inv) => inv.status === "pending" && inv.expiresAt > Date.now()
    );

    if (activePending) {
      throw new ConvexError("An invitation is already pending for this email address");
    }

    // 3b. Verify organization plan limits (members + active pending invitations)
    const members = await ctx.db
      .query("memberships")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .collect();

    const allInvites = await ctx.db
      .query("invitations")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .collect();

    const activeInvitesCount = allInvites.filter(
      (inv) => inv.status === "pending" && inv.expiresAt > Date.now()
    ).length;

    const totalSeatsOccupied = members.length + activeInvitesCount;
    await checkFeatureLimit(ctx, args.organizationId, "maxUsers", totalSeatsOccupied);

    const org = await ctx.db.get(args.organizationId);
    if (!org) {
      throw new ConvexError("Organization not found");
    }

    // 4. Create the invitation record
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
    const invitationId = await ctx.db.insert("invitations", {
      email,
      organizationId: args.organizationId,
      role: args.role,
      invitedBy: userId,
      status: "pending",
      expiresAt,
    });

    // 5. Send invitation email
    const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
    const inviter = await ctx.db.get(userId);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : "Someone";

    await sendEmailOrSkip(ctx, {
      from: fromEmail,
      to: email,
      subject: `Invitation to join ${org.name} on BMS`,
      html: `<p>${inviterName} has invited you to join <strong>${org.name}</strong> as a <strong>${args.role}</strong>.</p>
             <p>Please log in or sign up at BMS to accept or decline this invitation. This link will expire in 7 days.</p>`,
    });

    return invitationId;
  },
});

/**
 * List all invitations for a given organization.
 */
export const listByOrganization = query({
  args: {
    organizationId: v.id("organizations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    // Must be a member of the organization to list its invitations
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) {
      return [];
    }

    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_organizationId", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .collect();

    const now = Date.now();
    return invitations.map((inv) => {
      const isExpired = inv.status === "pending" && inv.expiresAt < now;
      return {
        ...inv,
        status: isExpired ? ("expired" as const) : inv.status,
      };
    });
  },
});

/**
 * List all pending non-expired invitations matching current user's email.
 */
export const listPendingForUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const user = await ctx.db.get(userId);
    if (!user || !user.email) {
      return [];
    }

    const email = user.email.trim().toLowerCase();

    // Query pending invitations matching user email
    const pending = await ctx.db
      .query("invitations")
      .withIndex("by_email_and_status", (q) =>
        q.eq("email", email).eq("status", "pending")
      )
      .collect();

    const now = Date.now();
    const results = [];

    for (const inv of pending) {
      // Skip expired invitations
      if (inv.expiresAt < now) {
        continue;
      }

      const org = await ctx.db.get(inv.organizationId);
      const inviter = await ctx.db.get(inv.invitedBy);

      if (org) {
        results.push({
          ...inv,
          organizationName: org.name,
          inviterName: inviter ? `${inviter.firstName} ${inviter.lastName}` : "Someone",
        });
      }
    }

    return results;
  },
});

/**
 * Accept a pending invitation, creating a membership.
 */
export const accept = mutation({
  args: {
    invitationId: v.id("invitations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const user = await ctx.db.get(userId);
    if (!user || !user.email) {
      throw new ConvexError("User email not found");
    }

    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) {
      throw new ConvexError("Invitation not found");
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ConvexError("This invitation belongs to a different email address");
    }

    if (invitation.status !== "pending") {
      throw new ConvexError("This invitation is no longer active");
    }

    if (invitation.expiresAt < Date.now()) {
      throw new ConvexError("This invitation has expired");
    }

    // 1. Mark invitation accepted
    await ctx.db.patch(args.invitationId, {
      status: "accepted",
      respondedAt: Date.now(),
    });

    // 2. Create membership
    const existingMembership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", invitation.organizationId)
      )
      .unique();

    if (!existingMembership) {
      await ctx.db.insert("memberships", {
        userId,
        organizationId: invitation.organizationId,
        role: invitation.role,
      });
    }

    // 3. Set active organizationId if they don't have one set yet
    if (!user.organizationId) {
      await ctx.db.patch(userId, {
        organizationId: invitation.organizationId,
      });
    }

    // 4. Notify inviter
    const org = await ctx.db.get(invitation.organizationId);
    const orgName = org ? org.name : "Organization";
    const inviter = await ctx.db.get(invitation.invitedBy);
    const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";

    if (inviter && inviter.email) {
      await sendEmailOrSkip(ctx, {
        from: fromEmail,
        to: inviter.email,
        subject: `${user.firstName} accepted your invitation`,
        html: `<p>${user.firstName} ${user.lastName} (${user.email}) has accepted your invitation to join <strong>${orgName}</strong> as an <strong>${invitation.role}</strong>.</p>`,
      });
    }

    return invitation.organizationId;
  },
});

/**
 * Decline a pending invitation.
 */
export const decline = mutation({
  args: {
    invitationId: v.id("invitations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const user = await ctx.db.get(userId);
    if (!user || !user.email) {
      throw new ConvexError("User email not found");
    }

    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) {
      throw new ConvexError("Invitation not found");
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ConvexError("This invitation belongs to a different email address");
    }

    if (invitation.status !== "pending") {
      throw new ConvexError("Invitation is not pending");
    }

    // 1. Mark invitation declined
    await ctx.db.patch(args.invitationId, {
      status: "declined",
      respondedAt: Date.now(),
    });

    // 2. Notify inviter
    const org = await ctx.db.get(invitation.organizationId);
    const orgName = org ? org.name : "Organization";
    const inviter = await ctx.db.get(invitation.invitedBy);
    const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";

    if (inviter && inviter.email) {
      await sendEmailOrSkip(ctx, {
        from: fromEmail,
        to: inviter.email,
        subject: `${user.firstName} declined your invitation`,
        html: `<p>${user.firstName} ${user.lastName} (${user.email}) has declined your invitation to join <strong>${orgName}</strong> as an <strong>${invitation.role}</strong>.</p>`,
      });
    }

    return null;
  },
});

/**
 * Revoke (delete) a pending invitation.
 */
export const revoke = mutation({
  args: {
    invitationId: v.id("invitations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) {
      throw new ConvexError("Invitation not found");
    }

    // Caller must be owner or admin of the organization
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", invitation.organizationId)
      )
      .unique();

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new ConvexError("Unauthorized: Only owners and admins can revoke invitations");
    }

    await ctx.db.delete(args.invitationId);

    return null;
  },
});

/**
 * Resend a pending invitation and renew its expiration date to +7 days.
 */
export const resendInvite = mutation({
  args: {
    invitationId: v.id("invitations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const invitation = await ctx.db.get(args.invitationId);
    if (!invitation) {
      throw new ConvexError("Invitation not found");
    }

    // Caller must be owner or admin of the organization
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", invitation.organizationId)
      )
      .unique();

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new ConvexError("Unauthorized: Only owners and admins can resend invitations");
    }

    const org = await ctx.db.get(invitation.organizationId);
    if (!org) {
      throw new ConvexError("Organization not found");
    }

    // 1. Reset expiration and status to pending
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await ctx.db.patch(args.invitationId, {
      expiresAt,
      status: "pending",
    });

    // 2. Re-send email
    const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
    const inviter = await ctx.db.get(userId);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : "Someone";

    await sendEmailOrSkip(ctx, {
      from: fromEmail,
      to: invitation.email,
      subject: `[Reminder] Invitation to join ${org.name} on BMS`,
      html: `<p>${inviterName} has invited you to join <strong>${org.name}</strong> as a <strong>${invitation.role}</strong>.</p>
             <p>This is a reminder. The invitation will expire in 7 days.</p>
             <p>Please log in or sign up at BMS to accept or decline this invitation.</p>`,
    });

    return args.invitationId;
  },
});
