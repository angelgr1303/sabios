/**
 * Default (local) environment.
 *
 * - `apiBase` is the canonical key (per SABIOS.md). The legacy `apiHost` /
 *   `apiVersion` keys are kept for compatibility with the network layer that
 *   was scaffolded before the spec landed.
 * - `stripePublishableKey` is the TEST-mode publishable key. Safe to ship to
 *   the client (Stripe.js requires it). The secret key lives only in the
 *   backend `.env`. Rotate before publishing the app.
 */
export const environment = {
  production: false,
  env: 'local',
  apiBase: 'http://localhost:8185',
  apiHost: 'http://localhost:8185',
  apiVersion: 'v1',
  stripePublishableKey:
    'pk_test_51S4JRvIu0bCDbpHEM7rOzdLbonu1p9Q15MoU5acBigSMJoN80VqZIIix9jgUawr4yJgaVVzBE3VbUWhxOYTIccUF00zS0ItS6F',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'PLACEHOLDER_VAPID_PUBLIC_KEY_REPLACE_ME',
  // Google OAuth Client ID — create at https://console.cloud.google.com
  googleClientId: '',
  // Google Analytics 4 Measurement ID (G-XXXXXXXXXX). Empty = analytics off.
  gaMeasurementId: '',
  // Native In-App Purchases (SabiCoins) via RevenueCat. `iapEnabled:false` keeps
  // native purchase OFF until store products + RevenueCat are configured —
  // Stripe stays the web-only path. The keys are public SDK keys (safe to ship).
  iapEnabled: false,
  revenueCatApiKeyApple: '',
  revenueCatApiKeyGoogle: '',
};
