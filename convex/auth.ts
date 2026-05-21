import { Password } from "../node_modules/@convex-dev/auth/dist/providers/Password.js";
import { convexAuth } from "@convex-dev/auth/server";
import {
  ensureNotificationDefaults,
  sendLoginNotificationEmail,
  sendWelcomeEmail,
} from "./emails";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params: any) {
        return {
          email: params.email as string,
          firstName: params.firstName as string,
          lastName: params.lastName as string,
          hasAcceptedTerms: params.hasAcceptedTerms as boolean,
        };
      },
    }),
  ],
  callbacks: {
    afterUserCreatedOrUpdated: async (ctx, args) => {
      const user = await ctx.db.get(args.userId);
      if (!user) return;

      await ctx.db.patch(args.userId, ensureNotificationDefaults(user));

      if (args.existingUserId === null) {
        await sendWelcomeEmail(ctx, user);
      }
    },
    beforeSessionCreation: async (ctx, args) => {
      const user = await ctx.db.get(args.userId);
      if (!user) return;

      await sendLoginNotificationEmail(ctx, user);
    },
  },
});
