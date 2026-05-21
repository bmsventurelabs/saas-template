/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test, describe } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

describe("B2B SaaS Organization Billing & Token System", () => {
  test("seeds billing with Free plan when organization is created", async () => {
    const t = convexTest(schema, modules);

    // 1. Create a real user in the mock DB
    const userId = await t.mutation(async (ctx) => {
      return await ctx.db.insert("users", {
        firstName: "Owner",
        lastName: "User",
        email: "owner@bms.com",
        hasAcceptedTerms: true,
      });
    });

    // 2. Set authenticated user identity
    const asUser = t.withIdentity({
      subject: userId,
      tokenIdentifier: `https://example.com|${userId}`,
    });

    // 3. Create a new organization
    const orgId = await asUser.mutation(api.organizations.create, {
      name: "Acme Workspace",
    });
    expect(orgId).toBeDefined();

    // 4. Fetch billing details and verify seeding values
    const details = await asUser.query(api.billing.functions.getDetails, {
      organizationId: orgId,
    });

    expect(details).not.toBeNull();
    expect(details?.billingRecord.planId).toBe("free");
    expect(details?.billingRecord.status).toBe("active");
    expect(details?.billingRecord.tokenBalance).toBe(1000); // 1,000 free tokens included
    expect(details?.planConfig.name).toBe("Free Sandbox");
    expect(details?.stats.totalSeatsUsed).toBe(1); // just the owner
  });

  test("increments balance when purchasing token credit add-ons", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.mutation(async (ctx) => {
      return await ctx.db.insert("users", {
        firstName: "Owner",
        lastName: "User",
        email: "owner@bms.com",
        hasAcceptedTerms: true,
      });
    });

    const asUser = t.withIdentity({
      subject: userId,
      tokenIdentifier: `https://example.com|${userId}`,
    });

    const orgId = await asUser.mutation(api.organizations.create, {
      name: "Acme Boosted",
    });

    // Purchase 'Starter Credit' package (+10,000 credits)
    const purchaseResult = await asUser.mutation(api.billing.functions.purchaseTokens, {
      organizationId: orgId,
      packageId: "tokens_small",
    });

    expect(purchaseResult.success).toBe(true);
    expect(purchaseResult.added).toBe(10000);

    const details = await asUser.query(api.billing.functions.getDetails, {
      organizationId: orgId,
    });

    // 1,000 (free) + 10,000 (pack) = 11,000
    expect(details?.billingRecord.tokenBalance).toBe(11000);
  });

  test("deducts tokens and handles insufficient balances correctly", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.mutation(async (ctx) => {
      return await ctx.db.insert("users", {
        firstName: "Owner",
        lastName: "User",
        email: "owner@bms.com",
        hasAcceptedTerms: true,
      });
    });

    const asUser = t.withIdentity({
      subject: userId,
      tokenIdentifier: `https://example.com|${userId}`,
    });

    const orgId = await asUser.mutation(api.organizations.create, {
      name: "Acme Usage",
    });

    // 1. Deduct within limits (Free includes 1,000, let's deduct 400)
    const deductRes = await asUser.mutation(internal.billing.functions.deductTokens, {
      organizationId: orgId,
      amount: 400,
    });
    expect(deductRes.success).toBe(true);

    let details = await asUser.query(api.billing.functions.getDetails, {
      organizationId: orgId,
    });
    expect(details?.billingRecord.tokenBalance).toBe(600);
    expect(details?.billingRecord.tokensUsed).toBe(400);

    // 2. Deduct exceeding remaining balance (600 remaining, trying to deduct 700)
    await expect(
      asUser.mutation(internal.billing.functions.deductTokens, {
        organizationId: orgId,
        amount: 700,
      })
    ).rejects.toThrowError(/Insufficient AI credits/);
  });

  test("blocks team invitations when seat limit is exceeded", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.mutation(async (ctx) => {
      return await ctx.db.insert("users", {
        firstName: "Owner",
        lastName: "User",
        email: "owner@bms.com",
        hasAcceptedTerms: true,
      });
    });

    const asUser = t.withIdentity({
      subject: userId,
      tokenIdentifier: `https://example.com|${userId}`,
    });

    const orgId = await asUser.mutation(api.organizations.create, {
      name: "Acme Team Tiers",
    });

    // 1. Free plan has maxUsers = 3.
    // 2. Add 1st invite (Owner count is 1. Total becomes 2)
    const invite1 = await asUser.mutation(api.invitations.create, {
      email: "member1@acme.com",
      role: "editor",
      organizationId: orgId,
    });
    expect(invite1).toBeDefined();

    // 3. Add 2nd invite (Total becomes 3 - at the limit)
    const invite2 = await asUser.mutation(api.invitations.create, {
      email: "member2@acme.com",
      role: "viewer",
      organizationId: orgId,
    });
    expect(invite2).toBeDefined();

    // 4. Add 3rd invite (Total tries to become 4 - should fail)
    await expect(
      asUser.mutation(api.invitations.create, {
        email: "member3@acme.com",
        role: "admin",
        organizationId: orgId,
      })
    ).rejects.toThrowError(/Plan Limit Exceeded/);
  });
});
