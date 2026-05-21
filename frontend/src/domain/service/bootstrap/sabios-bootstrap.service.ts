/**
 * Spec-aligned filename for the bootstrap service.
 *
 * The actual implementation lives in `bootstrap.ts` to preserve compatibility
 * with the existing `app.config.ts` (which imports `Bootstrap`). New code
 * should import `SabiosBootstrap` from this module.
 */
export { SabiosBootstrap, Bootstrap } from './bootstrap';
