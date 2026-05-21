import { action } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Scrypt } from "lucia";
import { internal } from "./_generated/api";
import { sendEmailChangedNotification, sendPasswordChangedEmail, securityEmailsEnabled } from "./emails";

export const changePassword = action({
  args: {
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("Unauthenticated");
    }

    if (args.newPassword.length < 8) {
      throw new ConvexError("New password must be at least 8 characters");
    }

    // 1. Fetch current hashed password from internal query
    const accountInfo: any = await ctx.runQuery(internal.users.getPasswordAccount, { userId });
    if (!accountInfo || !accountInfo.hashedPassword) {
      throw new ConvexError("Password credentials not found for this user");
    }

    // 2. Verify current password
    const isCorrect = await new Scrypt().verify(accountInfo.hashedPassword, args.currentPassword);
    if (!isCorrect) {
      throw new ConvexError("Invalid current password");
    }

    // 3. Hash new password
    const newHash = await new Scrypt().hash(args.newPassword);

    // 4. Update password via internal mutation
    await ctx.runMutation(internal.users.updatePasswordInternal, { userId, newHash });

    const user = await ctx.runQuery(internal.users.getUserById, { userId });
    if (user && securityEmailsEnabled(user)) {
      await sendPasswordChangedEmail(ctx, user);
    }
  },
});

export const changeEmail = action({
  args: {
    newEmail: v.string(),
    passwordConfirm: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("Unauthenticated");
    }

    // Basic email validation
    if (!args.newEmail.includes("@")) {
      throw new ConvexError("Invalid email address");
    }

    // 1. Fetch current hashed password
    const accountInfo: any = await ctx.runQuery(internal.users.getPasswordAccount, { userId });
    if (!accountInfo || !accountInfo.hashedPassword) {
      throw new ConvexError("Password credentials not found for this user");
    }

    // 2. Verify password confirmation
    const isCorrect = await new Scrypt().verify(accountInfo.hashedPassword, args.passwordConfirm);
    if (!isCorrect) {
      throw new ConvexError("Invalid password confirmation");
    }

    // 3. Update email via internal mutation (handles uniqueness check as well)
    await ctx.runMutation(internal.users.updateEmailInternal, { userId, newEmail: args.newEmail });

    const user = await ctx.runQuery(internal.users.getUserById, { userId });
    if (user && securityEmailsEnabled(user)) {
      await sendEmailChangedNotification(ctx, user, accountInfo.email, args.newEmail);
    }
  },
});

