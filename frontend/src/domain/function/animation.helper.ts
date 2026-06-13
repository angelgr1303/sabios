/**
 * animation.helper — tiny, dependency-free motion utilities.
 *
 * Design rules (see styles.scss "Sabios micro-interaction layer"):
 *   - Animate ONLY `transform` / `opacity` (compositor-only, no jank).
 *   - Respect `prefers-reduced-motion`: every entry point here is a no-op
 *     (or instant) when the user asks for reduced motion.
 *   - No `setInterval` loops: in-place value tweening uses `requestAnimationFrame`
 *     and self-terminates, so nothing runs while the app is idle.
 *   - `will-change` is only ever applied for the duration of an animation by the
 *     CSS classes these helpers toggle, then removed.
 *
 * Zero new dependencies — pure DOM/CSS + rAF.
 */

/** True when the OS / browser requests reduced motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * One-shot "pulse" (scale heartbeat) on an element — used when a value changes
 * in place (e.g. the coin balance number). Re-triggerable: it removes and
 * re-adds the class so consecutive changes each animate.
 */
export function pulse(el: HTMLElement | null | undefined): void {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('sb-pulse');
  // Force a reflow read so the browser registers the class removal before we
  // re-add it; otherwise rapid successive pulses are coalesced into nothing.
  void el.offsetWidth;
  el.classList.add('sb-pulse');
  const clear = (): void => {
    el.classList.remove('sb-pulse');
    el.removeEventListener('animationend', clear);
  };
  el.addEventListener('animationend', clear);
}

/**
 * Tweens a numeric text node from `from` to `to` over `durationMs` using rAF.
 * Calls `onTick` with each integer step (the caller writes it to the DOM).
 * Returns immediately (writing the final value) under reduced motion.
 *
 * Self-terminating — no timers left running.
 */
export function countUp(
  from: number,
  to: number,
  durationMs: number,
  onTick: (value: number) => void,
): void {
  if (prefersReducedMotion() || from === to || durationMs <= 0) {
    onTick(to);
    return;
  }
  const start = performance.now();
  const delta = to - from;
  // easeOutCubic — fast then settle, feels "snappy".
  const ease = (t: number): number => 1 - Math.pow(1 - t, 3);
  const step = (now: number): void => {
    const elapsed = now - start;
    const t = Math.min(1, elapsed / durationMs);
    onTick(Math.round(from + delta * ease(t)));
    if (t < 1) requestAnimationFrame(step);
    else onTick(to);
  };
  requestAnimationFrame(step);
}

/**
 * Spawns a short-lived "🪙" token that floats up and fades from the given
 * anchor element — lightweight spend/earn feedback. No-op under reduced motion.
 * The token is absolutely positioned over the anchor and self-removes when its
 * CSS animation ends.
 */
export function coinFly(anchor: HTMLElement | null | undefined, glyph = '🪙'): void {
  if (!anchor || prefersReducedMotion() || typeof document === 'undefined') return;
  const rect = anchor.getBoundingClientRect();
  const token = document.createElement('span');
  token.className = 'sb-coin-fly';
  token.textContent = glyph;
  token.setAttribute('aria-hidden', 'true');
  token.style.position = 'fixed';
  token.style.left = `${rect.left + rect.width / 2}px`;
  token.style.top = `${rect.top}px`;
  token.style.transform = 'translate3d(-50%, 0, 0)';
  token.style.fontSize = '1.25rem';
  token.style.zIndex = '9999';
  document.body.appendChild(token);
  const remove = (): void => {
    token.removeEventListener('animationend', remove);
    token.remove();
  };
  token.addEventListener('animationend', remove);
  // Hard fallback in case animationend never fires (e.g. tab hidden).
  setTimeout(remove, 1200);
}
