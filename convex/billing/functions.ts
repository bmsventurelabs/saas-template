import { mutation, query, internalMutation } from "../_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getOrganizationPlan } from "./helpers";
import { PLANS, TOKEN_PACKAGES } from "./config";

/**
 * Fetch high-fidelity billing metrics and stats for rendering on the frontend.
 */
export const getDetails = query({
  args: { organizationId: v.id("organizations") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }

    // Authorize caller has access to this organization
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) {
      return null;
    }

    let { billingRecord, plan } = await getOrganizationPlan(ctx, args.organizationId);

    // If no billing record exists, initialize one reactively
    if (!billingRecord) {
      // In a read-only query context, we can't write. Let's return mock/default values
      // and let the next mutation initialize it, or return simulated defaults
      const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
      billingRecord = {
        organizationId: args.organizationId,
        planId: "free",
        status: "active",
        currentPeriodStart: Date.now(),
        currentPeriodEnd: Date.now() + oneMonthMs,
        tokenBalance: PLANS.free.includedTokens,
        tokensUsed: 0,
      };
    }

    // Calculate current usage stats (seats occupied)
    const members = await ctx.db
      .query("memberships")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .collect();

    const invitations = await ctx.db
      .query("invitations")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .collect();

    const pendingInvitesCount = invitations.filter(
      (inv) => inv.status === "pending" && inv.expiresAt > Date.now()
    ).length;

    const totalSeatsUsed = members.length + pendingInvitesCount;

    return {
      billingRecord,
      planConfig: plan,
      stats: {
        membersCount: members.length,
        pendingInvitesCount,
        totalSeatsUsed,
      },
      availablePlans: PLANS,
      tokenPackages: TOKEN_PACKAGES,
    };
  },
});

/**
 * Handle subscription upgrades/downgrades (simulated gateway response).
 */
export const changePlan = mutation({
  args: {
    organizationId: v.id("organizations"),
    planId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    // Authorize caller is owner or admin of the organization
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new ConvexError("Unauthorized: Only owners or admins can modify the subscription.");
    }

    // Validate the plan requested exists
    const nextPlan = PLANS[args.planId];
    if (!nextPlan) {
      throw new ConvexError("Invalid plan ID selected");
    }

    // Fetch or seed current billing record
    let billingRecord = await ctx.db
      .query("billing")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .unique();

    const oneMonthMs = 30 * 24 * 60 * 60 * 1000;

    if (!billingRecord) {
      await ctx.db.insert("billing", {
        organizationId: args.organizationId,
        planId: args.planId,
        status: "active",
        currentPeriodStart: Date.now(),
        currentPeriodEnd: Date.now() + oneMonthMs,
        tokenBalance: nextPlan.includedTokens,
        tokensUsed: 0,
        paymentGateway: "simulated",
        externalSubscriptionId: "sub_sim_" + Math.random().toString(36).substring(2, 9),
        externalCustomerId: "cus_sim_" + Math.random().toString(36).substring(2, 9),
      });
    } else {
      // Upgrading/Downgrading logic: Update status, renew tokens to next plan quota
      const updatedBalance = billingRecord.tokenBalance + nextPlan.includedTokens;

      await ctx.db.patch(billingRecord._id, {
        planId: args.planId,
        status: "active",
        currentPeriodStart: Date.now(),
        currentPeriodEnd: Date.now() + oneMonthMs,
        tokenBalance: updatedBalance,
        paymentGateway: "simulated",
        externalSubscriptionId: "sub_sim_" + Math.random().toString(36).substring(2, 9),
        externalCustomerId: "cus_sim_" + Math.random().toString(36).substring(2, 9),
      });
    }

    return { success: true, message: `Successfully shifted to ${nextPlan.name}` };
  },
});

/**
 * Handle token credit booster package purchases (simulated gateway response).
 */
export const purchaseTokens = mutation({
  args: {
    organizationId: v.id("organizations"),
    packageId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new ConvexError("Unauthenticated");
    }

    // Assert organization access
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_userId_organizationId", (q) =>
        q.eq("userId", userId).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) {
      throw new ConvexError("Unauthorized: Access denied");
    }

    // Locate requested token package
    const pack = TOKEN_PACKAGES.find((p) => p.id === args.packageId);
    if (!pack) {
      throw new ConvexError("Token package not found");
    }

    // Fetch or seed current billing record
    let billingRecord = await ctx.db
      .query("billing")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .unique();

    if (!billingRecord) {
      const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
      await ctx.db.insert("billing", {
        organizationId: args.organizationId,
        planId: "free",
        status: "active",
        currentPeriodStart: Date.now(),
        currentPeriodEnd: Date.now() + oneMonthMs,
        tokenBalance: PLANS.free.includedTokens + pack.tokens,
        tokensUsed: 0,
        paymentGateway: "simulated",
      });
    } else {
      await ctx.db.patch(billingRecord._id, {
        tokenBalance: billingRecord.tokenBalance + pack.tokens,
      });
    }

    return { success: true, added: pack.tokens };
  },
});

/**
 * Safely deduct AI tokens/credits for transactional usages.
 * Private action endpoint run by other backend workflows/actions.
 */
export const deductTokens = internalMutation({
  args: {
    organizationId: v.id("organizations"),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    if (args.amount <= 0) {
      return { success: true };
    }

    const billingRecord = await ctx.db
      .query("billing")
      .withIndex("by_organizationId", (q) => q.eq("organizationId", args.organizationId))
      .unique();

    if (!billingRecord) {
      // Create defaults and verify if Free quota covers this subtraction
      const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
      const initialBalance = PLANS.free.includedTokens;

      if (initialBalance < args.amount) {
        throw new ConvexError(
          `Insufficient AI credits: Action requires ${args.amount} credits, but only ${initialBalance} credits remain. Please upgrade plans.`
        );
      }

      await ctx.db.insert("billing", {
        organizationId: args.organizationId,
        planId: "free",
        status: "active",
        currentPeriodStart: Date.now(),
        currentPeriodEnd: Date.now() + oneMonthMs,
        tokenBalance: initialBalance - args.amount,
        tokensUsed: args.amount,
      });
    } else {
      if (billingRecord.tokenBalance < args.amount) {
        throw new ConvexError(
          `Insufficient AI credits: Action requires ${args.amount} credits, but only ${billingRecord.tokenBalance} credits remain. Please upgrade plans or buy credits.`
        );
      }

      await ctx.db.patch(billingRecord._id, {
        tokenBalance: billingRecord.tokenBalance - args.amount,
        tokensUsed: billingRecord.tokensUsed + args.amount,
      });
    }

    return { success: true };
  },
});
