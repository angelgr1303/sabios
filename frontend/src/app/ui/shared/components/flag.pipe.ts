import { Pipe, PipeTransform } from '@angular/core';

/**
 * Maps a FIFA 3-letter country code (e.g. "ESP") to the corresponding flag
 * emoji (🇪🇸) using Unicode regional indicator characters.
 *
 * - Accepts 2-letter ISO codes too (e.g. "ES").
 * - Returns a generic "🏳️" placeholder if no mapping is found.
 *
 * Usage:
 *   {{ 'ESP' | flag }}  →  🇪🇸
 */
@Pipe({
  name: 'flag',
  standalone: true,
  pure: true,
})
export class FlagPipe implements PipeTransform {
  /** Common FIFA → ISO-3166 alpha-2 overrides for World Cup participants. */
  private static readonly FIFA_TO_ISO2: Record<string, string> = {
    ARG: 'AR', AUS: 'AU', AUT: 'AT', BEL: 'BE', BIH: 'BA', BRA: 'BR',
    CAN: 'CA', CHI: 'CL', CHN: 'CN', COL: 'CO', CRC: 'CR', CRO: 'HR',
    CZE: 'CZ', DEN: 'DK', ECU: 'EC', EGY: 'EG', ENG: 'GB', ESP: 'ES',
    FRA: 'FR', GER: 'DE', GHA: 'GH', GRE: 'GR', HON: 'HN', HUN: 'HU',
    IRL: 'IE', IRN: 'IR', ISL: 'IS', ITA: 'IT', JAM: 'JM', JPN: 'JP',
    KOR: 'KR', KSA: 'SA', MAR: 'MA', MEX: 'MX', NED: 'NL', NGA: 'NG',
    NOR: 'NO', NZL: 'NZ', PAN: 'PA', PAR: 'PY', PER: 'PE', POL: 'PL',
    POR: 'PT', QAT: 'QA', ROU: 'RO', RSA: 'ZA', RUS: 'RU', SCO: 'GB',
    SEN: 'SN', SRB: 'RS', SUI: 'CH', SVK: 'SK', SVN: 'SI', SWE: 'SE',
    THA: 'TH', TUN: 'TN', TUR: 'TR', UAE: 'AE', UKR: 'UA', URU: 'UY',
    USA: 'US', UZB: 'UZ', VEN: 'VE', WAL: 'GB',
  };

  public transform(code: string | null | undefined): string {
    if (!code) return '🏳️';
    const upper = code.toUpperCase().trim();

    // Already 2-letter ISO code.
    if (upper.length === 2 && /^[A-Z]{2}$/.test(upper)) {
      return this.iso2ToFlag(upper);
    }

    // Try FIFA mapping table.
    const iso = FlagPipe.FIFA_TO_ISO2[upper];
    if (iso) return this.iso2ToFlag(iso);

    // Last-ditch: take first two letters.
    if (upper.length >= 2 && /^[A-Z]+$/.test(upper)) {
      return this.iso2ToFlag(upper.slice(0, 2));
    }

    return '🏳️';
  }

  private iso2ToFlag(iso2: string): string {
    const base = 0x1f1e6;            // 'A' regional indicator
    const a = iso2.charCodeAt(0) - 65;
    const b = iso2.charCodeAt(1) - 65;
    if (a < 0 || a > 25 || b < 0 || b > 25) return '🏳️';
    return String.fromCodePoint(base + a, base + b);
  }
}
