import { Pipe, PipeTransform } from '@angular/core';

/**
 * Maps a FIFA 3-letter code to the Spanish name of the national team. Falls
 * back to the optional `fallback` argument (the football-data English name)
 * when the code is unknown.
 *
 *   {{ 'ESP' | teamName }}                    → "España"
 *   {{ 'XXX' | teamName : team.name }}        → "Algeria"  // (fallback)
 *   {{ 'BRA' | teamName : team.name }}        → "Brasil"
 */
@Pipe({
  name: 'teamName',
  standalone: true,
  pure: true,
})
export class TeamNamePipe implements PipeTransform {
  /** FIFA 3-letter code → Spanish name. Covers every Mundial 2026 entrant
   *  plus the rest of FIFA's catalogue we're likely to display. */
  private static readonly NAMES: Record<string, string> = {
    // Europe
    ALB: 'Albania', AND: 'Andorra', AUT: 'Austria', BEL: 'Bélgica',
    BIH: 'Bosnia y Herzegovina', BLR: 'Bielorrusia', BUL: 'Bulgaria',
    CRO: 'Croacia', CYP: 'Chipre', CZE: 'Chequia', DEN: 'Dinamarca',
    ENG: 'Inglaterra', ESP: 'España', EST: 'Estonia', FIN: 'Finlandia',
    FRA: 'Francia', GEO: 'Georgia', GER: 'Alemania', GIB: 'Gibraltar',
    GRE: 'Grecia', HUN: 'Hungría', IRL: 'Irlanda', ISL: 'Islandia',
    ISR: 'Israel', ITA: 'Italia', KOS: 'Kosovo', LAT: 'Letonia',
    LIE: 'Liechtenstein', LTU: 'Lituania', LUX: 'Luxemburgo',
    MDA: 'Moldavia', MKD: 'Macedonia del Norte', MLT: 'Malta',
    MNE: 'Montenegro', NED: 'Países Bajos', NIR: 'Irlanda del Norte',
    NOR: 'Noruega', POL: 'Polonia', POR: 'Portugal', ROU: 'Rumanía',
    RUS: 'Rusia', SCO: 'Escocia', SMR: 'San Marino', SRB: 'Serbia',
    SUI: 'Suiza', SVK: 'Eslovaquia', SVN: 'Eslovenia', SWE: 'Suecia',
    TUR: 'Turquía', UKR: 'Ucrania', WAL: 'Gales',
    // Africa
    ALG: 'Argelia', ANG: 'Angola', BDI: 'Burundi', BEN: 'Benín',
    BFA: 'Burkina Faso', BOT: 'Botsuana', CGO: 'República del Congo',
    CHA: 'Chad', CIV: 'Costa de Marfil', CMR: 'Camerún',
    COD: 'República Democrática del Congo', COM: 'Comoras',
    CPV: 'Cabo Verde', CTA: 'República Centroafricana', DJI: 'Yibuti',
    EGY: 'Egipto', EQG: 'Guinea Ecuatorial', ERI: 'Eritrea',
    ETH: 'Etiopía', GAB: 'Gabón', GAM: 'Gambia', GHA: 'Ghana',
    GNB: 'Guinea-Bisáu', GUI: 'Guinea', KEN: 'Kenia', LBR: 'Liberia',
    LBY: 'Libia', LES: 'Lesoto', MAD: 'Madagascar', MAR: 'Marruecos',
    MLI: 'Malí', MOZ: 'Mozambique', MRI: 'Mauricio', MTN: 'Mauritania',
    MWI: 'Malaui', NAM: 'Namibia', NGA: 'Nigeria', NIG: 'Níger',
    RSA: 'Sudáfrica', RWA: 'Ruanda', SEN: 'Senegal', SEY: 'Seychelles',
    SLE: 'Sierra Leona', SOM: 'Somalia', SSD: 'Sudán del Sur',
    STP: 'Santo Tomé y Príncipe', SDN: 'Sudán', SWZ: 'Esuatini',
    TAN: 'Tanzania', TOG: 'Togo', TUN: 'Túnez', UGA: 'Uganda',
    ZAM: 'Zambia', ZIM: 'Zimbabue',
    // Asia + Oceania
    AFG: 'Afganistán', AUS: 'Australia', BAN: 'Bangladés', BHR: 'Baréin',
    BHU: 'Bután', BRU: 'Brunéi', CAM: 'Camboya', CHN: 'China',
    GUM: 'Guam', HKG: 'Hong Kong', IDN: 'Indonesia', IND: 'India',
    IRN: 'Irán', IRQ: 'Irak', JOR: 'Jordania', JPN: 'Japón',
    KAZ: 'Kazajistán', KGZ: 'Kirguistán', KOR: 'Corea del Sur',
    KSA: 'Arabia Saudí', KUW: 'Kuwait', LAO: 'Laos', LBN: 'Líbano',
    MAC: 'Macao', MAS: 'Malasia', MDV: 'Maldivas', MGL: 'Mongolia',
    MYA: 'Birmania', NEP: 'Nepal', NZL: 'Nueva Zelanda', OMA: 'Omán',
    PAK: 'Pakistán', PHI: 'Filipinas', PLE: 'Palestina',
    PNG: 'Papúa Nueva Guinea', PRK: 'Corea del Norte', QAT: 'Catar',
    SGP: 'Singapur', SOL: 'Islas Salomón', SRI: 'Sri Lanka',
    SYR: 'Siria', TAH: 'Tahití', THA: 'Tailandia', TJK: 'Tayikistán',
    TKM: 'Turkmenistán', TLS: 'Timor Oriental', TPE: 'Taiwán',
    UAE: 'Emiratos Árabes Unidos', UZB: 'Uzbekistán', VAN: 'Vanuatu',
    VIE: 'Vietnam', YEM: 'Yemen',
    // Americas
    ANT: 'Antigua y Barbuda', ARG: 'Argentina', ARU: 'Aruba',
    ATG: 'Antigua y Barbuda', BAH: 'Bahamas', BAR: 'Barbados',
    BER: 'Bermudas', BIZ: 'Belice', BOL: 'Bolivia', BRA: 'Brasil',
    CAN: 'Canadá', CAY: 'Islas Caimán', CHI: 'Chile', COL: 'Colombia',
    CRC: 'Costa Rica', CUB: 'Cuba', CUW: 'Curazao', DMA: 'Dominica',
    DOM: 'República Dominicana', ECU: 'Ecuador', ESA: 'El Salvador',
    GLP: 'Guadalupe', GRN: 'Granada', GUA: 'Guatemala',
    GUF: 'Guayana Francesa', GUY: 'Guyana', HAI: 'Haití',
    HON: 'Honduras', JAM: 'Jamaica', LCA: 'Santa Lucía',
    MEX: 'México', MSR: 'Montserrat', NCA: 'Nicaragua', PAN: 'Panamá',
    PAR: 'Paraguay', PER: 'Perú', PUR: 'Puerto Rico',
    SKN: 'San Cristóbal y Nieves', SUR: 'Surinam',
    TCA: 'Islas Turcas y Caicos', TRI: 'Trinidad y Tobago',
    URU: 'Uruguay', URY: 'Uruguay', USA: 'Estados Unidos',
    VEN: 'Venezuela', VGB: 'Islas Vírgenes Británicas',
    VIN: 'San Vicente y las Granadinas',
  };

  public transform(
    code: string | null | undefined,
    fallback: string | null = null,
    competitionCode: string | null = null,
  ): string {
    if (!code) return fallback ?? '';
    // Equipos de CLUB (PD/CL): el código TLA colisiona con los códigos FIFA
    // (Espanyol=ESP salía como "España") — para clubes manda el nombre real.
    if (competitionCode && competitionCode !== 'WC') {
      return fallback ?? code;
    }
    const upper = code.toUpperCase().trim();
    return TeamNamePipe.NAMES[upper] ?? fallback ?? code;
  }
}
