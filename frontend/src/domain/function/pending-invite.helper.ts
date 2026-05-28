import { Localstorage } from '@domain/service/storage/localstorage';

/**
 * Carries an invite code across the auth detour.
 *
 * When a logged-out user taps an invite link (`/leagues/join?code=XXXXXX`), the
 * UserGuard bounces them to login/register/verify-email and the code would
 * otherwise be lost. We stash it here so HomePage can drop them on the
 * prefilled join page once auth completes. localStorage (not router state) so
 * it survives the multi-step register → verify-email → /home detour.
 *
 * Security: invite codes are non-sensitive — they're meant to be shared. The
 * value is sanitised to exactly 6 uppercase alphanumerics on the way in, has a
 * short TTL, and is consumed exactly once on the way out, so a stale code can't
 * linger or silently route a different user into a league on a shared device.
 */
const PENDING_INVITE_KEY = '__sabios_pending_invite__';
const PENDING_INVITE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const INVITE_CODE_RE = /^[A-Z0-9]{6}$/;

interface PendingInvite {
  code: string;
  ts: number;
}

/** Store a sanitised invite code to resume after auth. No-op on invalid input. */
export function stashPendingInvite(storage: Localstorage, rawCode: string | null | undefined): void {
  if (!rawCode) return;
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (!INVITE_CODE_RE.test(code)) return;
  storage.syncSetObj<PendingInvite>(PENDING_INVITE_KEY, { code, ts: Date.now() });
}

/** Read + delete a fresh pending invite (consume-once). Null if none/expired/invalid. */
export function consumePendingInvite(storage: Localstorage): string | null {
  const pending = storage.syncGetObj<PendingInvite>(PENDING_INVITE_KEY);
  storage.syncRemove(PENDING_INVITE_KEY); // consume-once, even when stale/invalid
  if (!pending || !INVITE_CODE_RE.test(pending.code ?? '')) return null;
  if (Date.now() - (pending.ts ?? 0) > PENDING_INVITE_TTL_MS) return null;
  return pending.code;
}
