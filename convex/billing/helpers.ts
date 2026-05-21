import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { ConvexError } from "convex/values";
import { PLANS } from "./config";
import type { PlanConfig } from "./config";

/**
 * Fetch the active billing details and its plan configuration for a given organization.
 * Fallback to default 'free' sandbox plan if no billing document exists yet.
 */
export async function getOrganizationPlan(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">
): Promise<{ billingRecord: any; plan: PlanConfig }> {
  const billingRecord = await ctx.db
    .query("billing")
    .withIndex("by_organizationId", (q) => q.eq("organizationId", organizationId))
    .unique();

  const planId = billingRecord?.planId || "free";
  const plan = PLANS[planId] || PLANS.free;

  return {
    billingRecord,
    plan,
  };
}

/**
 * Verify whether an organization has access to a specific boolean feature flag.
 */
export async function hasFeatureFlag(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">,
  featureKey: keyof PlanConfig["features"]
): Promise<boolean> {
  const { plan } = await getOrganizationPlan(ctx, organizationId);
  const flag = plan.features[featureKey];
  return typeof flag === "boolean" ? flag : false;
}

/**
 * Evaluate if a numeric metric exceeds the plan's authorized threshold.
 * Throws a clean ConvexError if the limit has been reached.
 */
export async function checkFeatureLimit(
  ctx: QueryCtx | MutationCtx,
  organizationId: Id<"organizations">,
  limitKey: keyof PlanConfig["features"],
  currentCount: number
): Promise<void> {
  const { plan } = await getOrganizationPlan(ctx, organizationId);
  const limitValue = plan.features[limitKey];

  if (typeof limitValue === "number") {
    if (currentCount >= limitValue) {
      throw new ConvexError(
        `Plan Limit Exceeded: You have reached the limit of ${limitValue} for ${String(
          limitKey
        )} on the ${plan.name}. Please upgrade your organization's subscription tier.`
      );
    }
  }
}

/**
 * Seed an organization with the default Free plan.
 * Used automatically on organization signup/creation.
 */
export async function initializeBilling(
  ctx: MutationCtx,
  organizationId: Id<"organizations">
): Promise<Id<"billing">> {
  // Check if billing record already exists
  const existing = await ctx.db
    .query("billing")
    .withIndex("by_organizationId", (q) => q.eq("organizationId", organizationId))
    .unique();

  if (existing) {
    return existing._id;
  }

  const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
  return await ctx.db.insert("billing", {
    organizationId,
    planId: "free",
    status: "active",
    currentPeriodStart: Date.now(),
    currentPeriodEnd: Date.now() + oneMonthMs,
    tokenBalance: PLANS.free.includedTokens,
    tokensUsed: 0,
  });
}
