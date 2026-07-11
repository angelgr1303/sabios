/**
 * Etiquetas de contexto de un partido (fase + jornada) en español.
 *
 * El backend guarda `matchday` como "MD<N>" y `stage` siempre viene como
 * 'group' para la fase regular (también en LaLiga). Renderizar eso a pelo
 * producía "FASE DE GRUPOS · JMD2" en partidos de liga — aquí se centraliza
 * el mapeo correcto por competición.
 */

const STAGE_ES: Record<string, string> = {
  group: 'Fase de grupos',
  round_of_32: 'Dieciseisavos',
  round_of_16: 'Octavos de final',
  quarter: 'Cuartos de final',
  semi: 'Semifinales',
  third_place: 'Tercer puesto',
  final: 'Final',
};

/** "MD7" → "7" (tolerante con valores ya numéricos o vacíos). */
export function matchdayNumber(matchday: string | null | undefined): string {
  return (matchday ?? '').toString().replace(/^MD/i, '');
}

interface MatchContext {
  stage?: string;
  matchday?: string;
  /** WC | PD | CL — ausente se trata como WC (fixtures legacy). */
  competitionCode?: string;
}

/**
 * Etiqueta compacta para strips/banners:
 * - LaLiga (PD): "Jornada 7" — una liga regular no tiene "fase de grupos".
 * - Torneos (WC/CL): "Fase de grupos · J2", "Semifinales", "Final"…
 */
export function matchContextLabel(m: MatchContext | null | undefined): string {
  if (!m) return '';
  const md = matchdayNumber(m.matchday);
  const isRegularLeague = (m.competitionCode ?? 'WC') === 'PD';
  if (isRegularLeague) return md ? `Jornada ${md}` : 'Liga';
  const stage = m.stage ? STAGE_ES[m.stage] ?? m.stage : '';
  if (!stage) return md ? `Jornada ${md}` : '';
  return md && m.stage === 'group' ? `${stage} · J${md}` : stage;
}
