import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

/**
 * Canonical public web origin for shareable links. In the native app,
 * `window.location.origin` is `capacitor://localhost` (iOS) or
 * `https://localhost` (Android) — links built from it are dead for the
 * recipient, so invites must always point at the public site.
 */
export const SABIOS_WEB_ORIGIN = 'https://sabiosporra.com';

/** Join link for an invite code, valid to share from web AND native. */
export function buildInviteUrl(code: string): string {
  const origin = Capacitor.isNativePlatform() ? SABIOS_WEB_ORIGIN : window.location.origin;
  return `${origin}/leagues/join?code=${code}`;
}

/**
 * Opens the share sheet with the league invite message.
 * - Native: OS share sheet via @capacitor/share (navigator.share does not
 *   exist in WKWebView / Android WebView). Cancelling is a no-op.
 * - Web: Web Share API when available, WhatsApp fallback otherwise.
 */
export async function shareLeagueInvite(code: string, name?: string | null): Promise<void> {
  const url = buildInviteUrl(code);
  const text = `Únete a "${name ?? 'mi liga'}" en Sabios 🧠⚽ con el código ${code}: ${url}`;
  const title = `Sabios — ${name ?? 'mi liga'}`;

  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title, text, dialogTitle: title });
    } catch {
      /* user dismissed the native sheet — nothing to fall back to */
    }
    return;
  }

  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ title, text, url });
      return;
    } catch {
      /* cancelled / unsupported — fall through to WhatsApp */
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}
