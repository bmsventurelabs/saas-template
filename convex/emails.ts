import { components } from "./_generated/api";
import { Resend } from "@convex-dev/resend";

const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
const siteName = process.env.SITE_NAME || "BMS";
const siteUrl = process.env.SITE_URL || "https://example.com";
const resendApiKey = process.env.RESEND_API_KEY || "";

export const resend = new Resend(components.resend, {
  apiKey: resendApiKey,
  testMode: false,
});

const greeting = (user: any) => (user?.firstName ? `Hi ${user.firstName},` : "Hello,");

async function sendEmail(ctx: any, payload: any) {
  if (!resendApiKey) {
    console.warn("RESEND_API_KEY is not set; skipping email send.");
    return;
  }
  try {
    await resend.sendEmail(ctx, payload);
  } catch (error) {
    console.error("Failed to send notification email:", error);
  }
}

export async function sendEmailOrSkip(ctx: any, payload: any) {
  return await sendEmail(ctx, payload);
}

const defaultNotificationPreferences = {
  marketingEmails: true,
  securityEmails: true,
  activityEmails: true,
};

export function ensureNotificationDefaults(user: any) {
  return {
    marketingEmails: user.marketingEmails ?? defaultNotificationPreferences.marketingEmails,
    securityEmails: user.securityEmails ?? defaultNotificationPreferences.securityEmails,
    activityEmails: user.activityEmails ?? defaultNotificationPreferences.activityEmails,
  };
}

export function securityEmailsEnabled(user: any) {
  return user?.securityEmails !== false;
}

export async function sendWelcomeEmail(ctx: any, user: any) {
  if (!user?.email) return;
  await sendEmail(ctx, {
    from: fromEmail,
    to: user.email,
    subject: `Welcome to ${siteName}!`,
    html: `
      <p>${greeting(user)}</p>
      <p>Thank you for joining ${siteName}. You're all set to manage your work and collaborate with your team.</p>
      <p><a href="${siteUrl}">Go to ${siteName}</a> to continue.</p>
      <p>If you need help, we’re here for you.</p>
    `,
  });
}

export async function sendLoginNotificationEmail(ctx: any, user: any) {
  if (!user?.email || !securityEmailsEnabled(user)) return;
  await sendEmail(ctx, {
    from: fromEmail,
    to: user.email,
    subject: `New login to your ${siteName} account`,
    html: `
      <p>${greeting(user)}</p>
      <p>We detected a recent login to your ${siteName} account. If this was you, no action is needed.</p>
      <p>If you did not sign in, please reset your password immediately.</p>
      <p><a href="${siteUrl}/login">Review your account</a></p>
    `,
  });
}

export async function sendPasswordChangedEmail(ctx: any, user: any) {
  if (!user?.email || !securityEmailsEnabled(user)) return;
  await sendEmail(ctx, {
    from: fromEmail,
    to: user.email,
    subject: `Your ${siteName} password was changed`,
    html: `
      <p>${greeting(user)}</p>
      <p>Your password was successfully changed. If this was you, no further action is needed.</p>
      <p>If you did not change your password, please reset it immediately.</p>
      <p><a href="${siteUrl}/login">Sign in to your account</a></p>
    `,
  });
}

export async function sendEmailChangedNotification(ctx: any, user: any, oldEmail: string, newEmail: string) {
  if (!oldEmail || !newEmail || !securityEmailsEnabled(user)) return;
  const body = `
      <p>${greeting(user)}</p>
      <p>Your account email was updated from <strong>${oldEmail}</strong> to <strong>${newEmail}</strong>.</p>
      <p>If you did not make this change, please secure your account immediately.</p>
      <p><a href="${siteUrl}/login">Review your account</a></p>
    `;
  await sendEmail(ctx, {
    from: fromEmail,
    to: newEmail,
    subject: `Your ${siteName} email was updated`,
    html: body,
  });
  if (oldEmail !== newEmail) {
    await sendEmail(ctx, {
      from: fromEmail,
      to: oldEmail,
      subject: `Your ${siteName} email was updated`,
      html: body,
    });
  }
}
