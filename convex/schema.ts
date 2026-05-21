import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,
  organizations: defineTable({
    name: v.string(),
    logoUrl: v.optional(v.string()),
  }),
  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    firstName: v.string(),
    lastName: v.string(),
    hasAcceptedTerms: v.boolean(),
    organizationId: v.optional(v.id("organizations")),
    marketingEmails: v.optional(v.boolean()),
    securityEmails: v.optional(v.boolean()),
    activityEmails: v.optional(v.boolean()),
  }).index("email", ["email"]).index("phone", ["phone"]),
  memberships: defineTable({
    userId: v.id("users"),
    organizationId: v.id("organizations"),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("editor"), v.literal("viewer")),
  })
    .index("by_userId", ["userId"])
    .index("by_organizationId", ["organizationId"])
    .index("by_userId_organizationId", ["userId", "organizationId"]),
  invitations: defineTable({
    email: v.string(),
    organizationId: v.id("organizations"),
    role: v.union(v.literal("admin"), v.literal("editor"), v.literal("viewer")),
    invitedBy: v.id("users"),
    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("expired"),
    ),
    expiresAt: v.number(),
    respondedAt: v.optional(v.number()),
  })
    .index("by_email", ["email"])
    .index("by_organizationId", ["organizationId"])
    .index("by_email_and_organizationId", ["email", "organizationId"])
    .index("by_email_and_status", ["email", "status"]),
  billing: defineTable({
    organizationId: v.id("organizations"),
    planId: v.string(), // "free", "pro", "enterprise"
    status: v.union(
      v.literal("active"),
      v.literal("canceled"),
      v.literal("past_due"),
      v.literal("trialing")
    ),
    currentPeriodStart: v.number(),
    currentPeriodEnd: v.number(),
    externalSubscriptionId: v.optional(v.string()),
    externalCustomerId: v.optional(v.string()),
    paymentGateway: v.optional(v.string()), // e.g. "stripe", "paystack", "paddle"
    tokenBalance: v.number(),
    tokensUsed: v.number(),
  }).index("by_organizationId", ["organizationId"]),
});
