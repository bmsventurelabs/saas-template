import { query, mutation, internalQuery, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v, ConvexError } from "convex/values";

export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      return null;
    }
    const user = await ctx.db.get(userId);
    if (!user) return null;

    let imageUrl = user.image;
    if (imageUrl && !imageUrl.startsWith("http")) {
      imageUrl = (await ctx.storage.getUrl(imageUrl)) || undefined;
    }

    let role: "owner" | "admin" | "editor" | "viewer" | undefined = undefined;
    if (user.organizationId) {
      const membership = await ctx.db
        .query("memberships")
        .withIndex("by_userId_organizationId", (q) =>
          q.eq("userId", userId).eq("organizationId", user.organizationId!)
        )
        .unique();
      if (membership) {
        role = membership.role;
      }
    }

    return {
      ...user,
      image: imageUrl,
      role,
    };
  },
});

export const getUserById = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("Unauthenticated");
    }
    return await ctx.storage.generateUploadUrl();
  },
});

export const updateProfile = mutation({
  args: {
    firstName: v.string(),
    lastName: v.string(),
    image: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("Unauthenticated");
    }
    await ctx.db.patch(userId, {
      firstName: args.firstName,
      lastName: args.lastName,
      image: args.image,
    });
  },
});

export const updateNotifications = mutation({
  args: {
    marketingEmails: v.boolean(),
    securityEmails: v.boolean(),
    activityEmails: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("Unauthenticated");
    }
    await ctx.db.patch(userId, {
      marketingEmails: args.marketingEmails,
      securityEmails: args.securityEmails,
      activityEmails: args.activityEmails,
    });
  },
});

export const getPasswordAccount = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      return null;
    }
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", args.userId).eq("provider", "password"))
      .unique();
    return {
      email: user.email,
      hashedPassword: account?.secret || null,
    };
  },
});

export const updatePasswordInternal = internalMutation({
  args: { userId: v.id("users"), newHash: v.string() },
  handler: async (ctx, args) => {
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", args.userId).eq("provider", "password"))
      .unique();
    if (!account) {
      throw new ConvexError("Password account not found");
    }
    await ctx.db.patch(account._id, { secret: args.newHash });
  },
});

export const updateEmailInternal = internalMutation({
  args: { userId: v.id("users"), newEmail: v.string() },
  handler: async (ctx, args) => {
    // Check if new email is already in use by another user
    const existingUser = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.newEmail))
      .unique();
    if (existingUser && existingUser._id !== args.userId) {
      throw new ConvexError("Email is already in use");
    }

    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", args.userId).eq("provider", "password"))
      .unique();
    if (account) {
      await ctx.db.patch(account._id, { providerAccountId: args.newEmail });
    }
    await ctx.db.patch(args.userId, { email: args.newEmail });
  },
});

export const listByOrganization = query({
  args: { organizationId: v.id("organizations") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }
    const viewerMembership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();
    if (!viewerMembership) {
      throw new ConvexError("Unauthorized");
    }

    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .collect();

    const results = [];
    for (const membership of memberships) {
      const user = await ctx.db.get(membership.userId);
      if (user) {
        let imageUrl = user.image;
        if (imageUrl && !imageUrl.startsWith("http")) {
          imageUrl = (await ctx.storage.getUrl(imageUrl)) || undefined;
        }
        results.push({
          ...user,
          image: imageUrl,
          role: membership.role,
          membershipId: membership._id,
        });
      }
    }
    return results;
  },
});



export const removeMember = mutation({
  args: {
    userIdToRemove: v.id("users"),
    organizationId: v.id("organizations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }
    const viewerMembership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();
    if (!viewerMembership || (viewerMembership.role !== "owner" && viewerMembership.role !== "admin")) {
      throw new ConvexError("Unauthorized");
    }

    if (args.userIdToRemove === userId) {
      throw new ConvexError("You cannot remove yourself from your organization");
    }

    const membershipToRemove = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", args.userIdToRemove).eq("organizationId", args.organizationId)
      )
      .unique();
    if (!membershipToRemove) {
      throw new ConvexError("User is not a member of this organization");
    }

    await ctx.db.delete(membershipToRemove._id);

    const userToRemove = await ctx.db.get(args.userIdToRemove);
    if (userToRemove && userToRemove.organizationId === args.organizationId) {
      const otherMembership = await ctx.db
        .query("memberships")
        .withIndex("by_userId", (q) => q.eq("userId", args.userIdToRemove))
        .first();
      await ctx.db.patch(args.userIdToRemove, {
        organizationId: otherMembership?.organizationId || undefined,
      });
    }
  },
});

export const switchOrganization = mutation({
  args: { organizationId: v.id("organizations") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) {
      throw new ConvexError("Unauthorized: You are not a member of this organization");
    }

    await ctx.db.patch(userId, {
      organizationId: args.organizationId,
    });
    return args.organizationId;
  },
});
