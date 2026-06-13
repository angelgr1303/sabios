/**
 * Maps a football-data competition code to a human label shown across the
 * admin panel. Unknown codes fall back to the raw code so nothing silently
 * disappears.
 *
 *  - WC → "Mundial"
 *  - PD → "LaLiga"
 *  - CL → "Champions"
 */
export function competitionLabel(code: string | null | undefined): string {
  switch ((code || 'WC').toUpperCase()) {
    case 'WC':
      return 'Mundial';
    case 'PD':
      return 'LaLiga';
    case 'CL':
      return 'Champions';
    default:
      return code || 'WC';
  }
}
