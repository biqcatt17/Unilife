# UniLife — Testing Guide

How to verify the subscription system end-to-end before deploying.
Takes ~30 minutes with a Stripe **test** account.

---

## Setup (once)

1. **Stripe test keys** → [dashboard.stripe.com/test/apikeys](https://dashboard.stripe.com/test/apikeys)
   Put `STRIPE_SECRET_KEY` (sk_test_…) into `.env.local`.
2. **Install Stripe CLI** → `brew install stripe/stripe-cli/stripe`
3. **Login** → `stripe login`
4. Copy the `whsec_…` webhook secret it prints into `.env.local` as `STRIPE_WEBHOOK_SECRET`.
5. Start everything:

```bash
npm run dev            # terminal 1
npm run stripe:listen  # terminal 2 — forwards webhooks to localhost:3000
```

> Note: which webhook events does `stripe listen` forward? All of them — the code filters.

---

## Test 1 — Subscribe (happy path)

1. Sign in at `/premium` (signed-up test user).
2. Click **Subscribe for $3.49/month** → redirected to Stripe Checkout.
3. Pay with test card:

```
4242 4242 4242 4242   any future expiry   any CVC
```

4. Redirected back to `/premium?checkout=success` → toast "Welcome to UniLife Plus!".

**Verify:**
- [ ] `stripe listen` terminal shows `checkout.session.completed` → `200`
- [ ] `/premium` shows "You have UniLife Plus · Renews on …"
- [ ] Dashboard shows the gold **Weekly Insights** card (may need refresh)
- [ ] Firestore `users/{uid}`: `subscription.status == "active"`, `stripeCustomerId` set

---

## Test 2 — Plus features actually unlock

- [ ] `/tasks` shows **Today's plan** (needs ≥1 pending task)
- [ ] `/attendance` shows **Semester Attendance Forecast** (needs records)
- [ ] `/study` shows **8-Week Consistency** heatmap + **Decks** tab
- [ ] `/notes` → open a note → **Flashcards** button generates cards (needs `OPENROUTER_API_KEY`)
- [ ] Save deck → appears in `/study` → **Decks**
- [ ] `/courses` shows **Workload Balance** (needs courses with times)
- [ ] `/events` shows **Engagement** card (needs events)
- [ ] `/focus` → complete a session → Stats panel shows **30-Day Focus History**
- [ ] `/dashboard` → header shows **Report** download → CSV opens with all sections

---

## Test 3 — Cancel (grace period)

1. `/premium` → **Cancel subscription**.
2. Confirm toast: "Cancelled — access stays until …".

**Verify:**
- [ ] Firestore: `subscription.status == "cancelled"`, `currentPeriodEnd` **unchanged**
- [ ] `/premium` shows **"Subscription cancelled … access until {date}"**
- [ ] Plus features **still work** (grace period honored)
- [ ] Tasks page still shows "Today's plan"

---

## Test 4 — Expiry (access ends)

Manually backdate in Firestore: `users/{uid}.subscription.currentPeriodEnd` → yesterday.

**Verify:**
- [ ] `/premium` shows "Your UniLife Plus has ended" + renew button
- [ ] Plus features lock: dashboard insights card gone, `/tasks` shows upgrade
- [ ] Premium API returns 403 (e.g. `curl` flashcards endpoint)

Then restore the date (or resubscribe).

---

## Test 5 — Renew after expiry

From the "has ended" screen click **Renew** → complete checkout again.

**Verify:** status back to `active`, new `currentPeriodEnd` ~1 month out, features return.

---

## Test 6 — Payment failure (dunning)

Simulate a failed payment:

```bash
stripe trigger invoice.payment_failed
```

(The trigger uses a generic invoice — if no user matches the customer, instead test by
using test card `4000 0000 0000 0341` on a *new* subscription, which declines on the
first renewal.)

**Verify:**
- [ ] Webhook handler runs without error
- [ ] Firestore: `subscription.paymentFailed == true`
- [ ] `/premium` shows the red **payment failed** banner with "Fix payment"
- [ ] Access continues (no downgrade yet)

Then `stripe trigger invoice.paid` → `paymentFailed` clears.

---

## Test 7 — Cancellation

- [ ] On `/premium` as an active Plus user, cancel → status becomes `cancelled`, access continues until period end
- [ ] `POST /api/subscription` no longer exists — only `DELETE` (cancellation) is exposed; new subscriptions flow through Stripe checkout + webhooks only

---

## Test 8 — Expiry reminder notification

The Cloud Function (`notifyPlusExpiring`) fires at 09:00 Asia/Phnom_Penh for users
expiring in exactly 3 days. To test locally you can temporarily:
1. Set a user's `currentPeriodEnd` to 3 days from now, and
2. Run `firebase functions:shell` → `notifyPlusExpiring()` (or deploy and wait)

**Verify:** FCM push received, `expiryNotifiedAt` set (no repeat sends).

---

## Pre-deploy checklist

- [ ] All tests above pass on test keys
- [ ] `npm run build` succeeds
- [ ] Swap to **live** Stripe keys in production env (`sk_live_…`)
- [ ] Create **live** webhook endpoint in Stripe dashboard →
      `https://YOUR_DOMAIN/api/stripe/webhook` with events:
      `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`,
      `customer.subscription.deleted`
- [ ] Production env: `STRIPE_*`, `OPENROUTER_API_KEY`, Firebase admin creds
- [ ] `firebase deploy --only functions,firestore:rules`
- [ ] Deploy hosting, then do one real $3.49 live subscription + immediate refund/cancel test
