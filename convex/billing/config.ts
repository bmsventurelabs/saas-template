export interface PlanConfig {
  id: string;
  name: string;
  priceMonthly: number; // in USD
  includedTokens: number;
  features: {
    maxUsers: number;
    hasAdvancedAnalytics: boolean;
    hasCustomSLA: boolean;
  };
}

export const PLANS: Record<string, PlanConfig> = {
  free: {
    id: "free",
    name: "Free Sandbox",
    priceMonthly: 0,
    includedTokens: 1000,
    features: {
      maxUsers: 3,
      hasAdvancedAnalytics: false,
      hasCustomSLA: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro Plan",
    priceMonthly: 49,
    includedTokens: 50000,
    features: {
      maxUsers: 15,
      hasAdvancedAnalytics: true,
      hasCustomSLA: false,
    },
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceMonthly: 199,
    includedTokens: 1000000,
    features: {
      maxUsers: 9999,
      hasAdvancedAnalytics: true,
      hasCustomSLA: true,
    },
  },
};

export interface TokenPackage {
  id: string;
  name: string;
  tokens: number;
  price: number; // in USD
  badge?: string;
}

export const TOKEN_PACKAGES: TokenPackage[] = [
  {
    id: "tokens_small",
    name: "Starter Credit",
    tokens: 10000,
    price: 10,
  },
  {
    id: "tokens_medium",
    name: "Growth Booster",
    tokens: 50000,
    price: 35,
    badge: "Best Value",
  },
  {
    id: "tokens_large",
    name: "Scale Accelerator",
    tokens: 200000,
    price: 100,
  },
];
