import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { initializeBilling } from "./billing/helpers";

export const create = mutation({
  args: { name: v.string(), logoUrl: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }
    
    const orgId = await ctx.db.insert("organizations", {
      name: args.name,
      logoUrl: args.logoUrl,
    });

    await ctx.db.insert("memberships", {
      userId,
      organizationId: orgId,
      role: "owner",
    });

    await initializeBilling(ctx, orgId);
    
    await ctx.db.patch(userId, { organizationId: orgId });
    
    return orgId;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const get = query({
  args: { id: v.id("organizations") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.id)
      )
      .unique();
      
    if (!membership) {
      return null;
    }

    const org = await ctx.db.get(args.id);
    if (!org) return null;

    let logoUrl = undefined;
    if (org.logoUrl) {
      if (org.logoUrl.startsWith("http")) {
        logoUrl = org.logoUrl;
      } else {
        logoUrl = (await ctx.storage.getUrl(org.logoUrl)) || undefined;
      }
    }

    return {
      ...org,
      logoUrl,
    };
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    const results = [];
    for (const membership of memberships) {
      const org = await ctx.db.get(membership.organizationId);
      if (org) {
        let logoUrl = undefined;
        if (org.logoUrl) {
          if (org.logoUrl.startsWith("http")) {
            logoUrl = org.logoUrl;
          } else {
            logoUrl = (await ctx.storage.getUrl(org.logoUrl)) || undefined;
          }
        }
        results.push({
          ...org,
          logoUrl,
          role: membership.role,
        });
      }
    }
    return results;
  },
});

export const update = mutation({
  args: {
    id: v.id("organizations"),
    name: v.string(),
    logoUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.id)
      )
      .unique();
      
    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new ConvexError("Unauthorized");
    }

    await ctx.db.patch(args.id, {
      name: args.name,
      logoUrl: args.logoUrl,
    });
  },
});
