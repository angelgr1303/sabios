/**
 * Default (local) environment.
 *
 * - `apiBase` is the canonical key (per SABIOS.md). The legacy `apiHost` /
 *   `apiVersion` keys are kept for compatibility with the network layer that
 *   was scaffolded before the spec landed.
 */
export const environment = {
  production: false,
  env: 'local',
  apiBase: 'http://localhost:8085',
  apiHost: 'http://localhost:8085',
  apiVersion: 'v1',
};
