import type { PremiumGrant, Subscription } from "@/types";

export function isPremiumGrantActive(grant?: PremiumGrant | null, now = Date.now()): boolean {
  const expiresAt = grant?.expiresAt ? new Date(grant.expiresAt).getTime() : Number.NaN;
  return Number.isFinite(expiresAt) && expiresAt >= now;
}

/**
 * True when the user has an active subscription or an unexpired manual grant.
 * Used for client-side gating; API routes enforce the same server-side.
 */
export function isPlusActive(subscription?: Subscription | null, grant?: PremiumGrant | null): boolean {
  if (isPremiumGrantActive(grant)) return true;
  if (!subscription || subscription.plan !== "plus") return false;
  // Active, or cancelled-but-still-within-the-paid-period
  if (subscription.status !== "active" && subscription.status !== "cancelled") return false;
  if (subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd).getTime() < Date.now()) return false;
  return true;
}

/** True when the user previously had Plus but it is cancelled or expired. */
export function isPlusLapsed(subscription?: Subscription | null): boolean {
  if (!subscription || subscription.plan !== "plus") return false;
  if (subscription.status !== "active") return true;
  return Boolean(subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd).getTime() < Date.now());
}
