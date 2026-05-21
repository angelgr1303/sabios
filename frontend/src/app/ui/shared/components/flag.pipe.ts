import { Pipe, PipeTransform } from '@angular/core';

/**
 * Maps a FIFA 3-letter code to its flag emoji. Uses Unicode regional
 * indicators for sovereign nations, and the subdivision-flag sequence
 * (🏴 + tags) for England / Scotland / Wales / NIR.
 *
 * Falls back to a generic white flag (🏳️) if the code is unknown.
 *
 *   {{ 'ESP' | flag }} → 🇪🇸
 *   {{ 'SCO' | flag }} → 🏴󠁧󠁢󠁳󠁣󠁴󠁿
 */
@Pipe({
  name: 'flag',
  standalone: true,
  pure: true,
})
export class FlagPipe implements PipeTransform {
  /** FIFA 3-letter code → ISO-3166 alpha-2. Covers every Mundial 2026
   *  entrant + the rest of FIFA's catalogue we're likely to display. */
  private static readonly FIFA_TO_ISO2: Record<string, string> = {
    // Europe
    ALB: 'AL', AND: 'AD', AUT: 'AT', BEL: 'BE', BIH: 'BA', BLR: 'BY',
    BUL: 'BG', CRO: 'HR', CYP: 'CY', CZE: 'CZ', DEN: 'DK', ENG: 'GB',
    ESP: 'ES', EST: 'EE', FIN: 'FI', FRA: 'FR', GEO: 'GE', GER: 'DE',
    GIB: 'GI', GRE: 'GR', HUN: 'HU', IRL: 'IE', ISL: 'IS', ISR: 'IL',
    ITA: 'IT', KOS: 'XK', LAT: 'LV', LIE: 'LI', LTU: 'LT', LUX: 'LU',
    MDA: 'MD', MKD: 'MK', MLT: 'MT', MNE: 'ME', NED: 'NL', NIR: 'GB',
    NOR: 'NO', POL: 'PL', POR: 'PT', ROU: 'RO', RUS: 'RU', SCO: 'GB',
    SMR: 'SM', SRB: 'RS', SUI: 'CH', SVK: 'SK', SVN: 'SI', SWE: 'SE',
    TUR: 'TR', UKR: 'UA', WAL: 'GB',
    // Africa
    ALG: 'DZ', ANG: 'AO', BDI: 'BI', BEN: 'BJ', BFA: 'BF', BOT: 'BW',
    CGO: 'CG', CHA: 'TD', CIV: 'CI', CMR: 'CM', COD: 'CD', COM: 'KM',
    CPV: 'CV', CTA: 'CF', DJI: 'DJ', EGY: 'EG', EQG: 'GQ', ERI: 'ER',
    ETH: 'ET', GAB: 'GA', GAM: 'GM', GHA: 'GH', GNB: 'GW', GUI: 'GN',
    KEN: 'KE', LBR: 'LR', LBY: 'LY', LES: 'LS', MAD: 'MG', MAR: 'MA',
    MLI: 'ML', MOZ: 'MZ', MRI: 'MU', MTN: 'MR', MWI: 'MW', NAM: 'NA',
    NGA: 'NG', NIG: 'NE', RSA: 'ZA', RWA: 'RW', SEN: 'SN', SEY: 'SC',
    SLE: 'SL', SOM: 'SO', SSD: 'SS', STP: 'ST', SDN: 'SD', SWZ: 'SZ',
    TAN: 'TZ', TOG: 'TG', TUN: 'TN', UGA: 'UG', ZAM: 'ZM', ZIM: 'ZW',
    // Asia + Oceania
    AFG: 'AF', AUS: 'AU', BAN: 'BD', BHR: 'BH', BHU: 'BT', BRU: 'BN',
    CAM: 'KH', CHN: 'CN', GUM: 'GU', HKG: 'HK', IDN: 'ID', IND: 'IN',
    IRN: 'IR', IRQ: 'IQ', JOR: 'JO', JPN: 'JP', KAZ: 'KZ', KGZ: 'KG',
    KOR: 'KR', KSA: 'SA', KUW: 'KW', LAO: 'LA', LBN: 'LB', MAC: 'MO',
    MAS: 'MY', MDV: 'MV', MGL: 'MN', MYA: 'MM', NEP: 'NP', NZL: 'NZ',
    OMA: 'OM', PAK: 'PK', PHI: 'PH', PLE: 'PS', PNG: 'PG', PRK: 'KP',
    QAT: 'QA', SGP: 'SG', SOL: 'SB', SRI: 'LK', SYR: 'SY', TAH: 'PF',
    THA: 'TH', TJK: 'TJ', TKM: 'TM', TLS: 'TL', TPE: 'TW', UAE: 'AE',
    UZB: 'UZ', VAN: 'VU', VIE: 'VN', YEM: 'YE',
    // Americas
    ANT: 'AG', ARG: 'AR', ARU: 'AW', ATG: 'AG', BAH: 'BS', BAR: 'BB',
    BER: 'BM', BIZ: 'BZ', BOL: 'BO', BRA: 'BR', CAN: 'CA', CAY: 'KY',
    CHI: 'CL', COL: 'CO', CRC: 'CR', CUB: 'CU', CUW: 'CW', DMA: 'DM',
    DOM: 'DO', ECU: 'EC', ESA: 'SV', GLP: 'GP', GRN: 'GD', GUA: 'GT',
    GUF: 'GF', GUY: 'GY', HAI: 'HT', HON: 'HN', JAM: 'JM', LCA: 'LC',
    MEX: 'MX', MSR: 'MS', NCA: 'NI', PAN: 'PA', PAR: 'PY', PER: 'PE',
    PUR: 'PR', SKN: 'KN', SUR: 'SR', TCA: 'TC', TRI: 'TT', URU: 'UY',
    URY: 'UY', USA: 'US', VEN: 'VE', VGB: 'VG', VIN: 'VC',
  };

  /** Subdivision flag emojis for UK home nations (FIFA → flag string). */
  private static readonly SUBDIVISION_FLAGS: Record<string, string> = {
    SCO: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
    ENG: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
    WAL: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}',
    NIR: '\u{1F3F4}\u{E0067}\u{E0062}\u{E006E}\u{E0069}\u{E0072}\u{E007F}',
  };

  public transform(code: string | null | undefined): string {
    if (!code) return '🏳️';
    const upper = code.toUpperCase().trim();

    // UK home-nation subdivisions first (so SCO/ENG/WAL/NIR don't fall through
    // to the GB Union Jack via the FIFA→ISO map).
    const sub = FlagPipe.SUBDIVISION_FLAGS[upper];
    if (sub) return sub;

    if (upper.length === 2 && /^[A-Z]{2}$/.test(upper)) {
      return this.iso2ToFlag(upper);
    }

    const iso = FlagPipe.FIFA_TO_ISO2[upper];
    if (iso) return this.iso2ToFlag(iso);

    if (upper.length >= 2 && /^[A-Z]+$/.test(upper)) {
      return this.iso2ToFlag(upper.slice(0, 2));
    }

    return '🏳️';
  }

  private iso2ToFlag(iso2: string): string {
    const base = 0x1f1e6; // 'A' regional indicator
    const a = iso2.charCodeAt(0) - 65;
    const b = iso2.charCodeAt(1) - 65;
    if (a < 0 || a > 25 || b < 0 || b > 25) return '🏳️';
    return String.fromCodePoint(base + a, base + b);
  }
}
