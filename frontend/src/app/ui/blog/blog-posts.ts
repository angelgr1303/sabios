/**
 * Blog content for the public /blog section.
 *
 * Original, evergreen Spanish articles about the LaLiga/Champions porra. Bodies
 * are HTML strings rendered via [innerHTML]; internal links use plain
 * `href="/…"` (the blog-post page intercepts clicks for SPA navigation, since
 * routerLink can't bind inside innerHTML). Dates are fixed literals — keep
 * them in the past relative to publication.
 */
export interface BlogPost {
  slug: string;
  title: string;
  /** Meta description + card excerpt. */
  description: string;
  /** ISO date for <time> / structured data. */
  dateISO: string;
  /** Human label shown on the page. */
  dateLabel: string;
  /** Approx. reading time in minutes. */
  readingMin: number;
  /** Emoji used as the card thumbnail. */
  icon: string;
  /** Full article HTML (h2/p/ul). Internal links as href="/…". */
  body: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'como-organizar-porra-laliga-2026-27',
    title: 'Cómo organizar la porra de LaLiga 2026/27 con tu grupo de amigos',
    description:
      'Guía práctica para montar la porra de LaLiga 2026/27 con tu peña: reunir al grupo, elegir el premio, ' +
      'acordar las normas y llegar a tiempo a la jornada 1 para que nadie se quede fuera.',
    dateISO: '2026-07-14',
    dateLabel: '14 de julio de 2026',
    readingMin: 5,
    icon: '🧑‍🤝‍🧑',
    body: `
      <p>Se acabó la resaca del Mundial y vuelve lo de siempre, que es lo mejor: la liga de cada fin de
      semana. Treinta y ocho jornadas, un título, Europa, el descenso y nueve meses de piques con tu
      grupo. No hay mejor formato para una porra que LaLiga 2026/27 — y aquí tienes los pasos para
      montarla sin líos antes de la jornada 1.</p>

      <h2>1. Reúne a tu peña</h2>
      <p>Lo primero es decidir quién juega. Una porra funciona mejor cuando hay piques: el grupo de
      WhatsApp de siempre, la familia, la oficina o el equipo de fútbol sala. No hace falta que todos
      sean expertos —de hecho, las sorpresas las suele dar quien menos sabe—. Grupos de entre 5 y 15
      personas son el punto dulce para que todos se sigan la pista durante toda la temporada.</p>

      <h2>2. Elige el premio (sin dinero real)</h2>
      <p>El premio es lo que mantiene viva la tensión hasta mayo. No hace falta apostar dinero: las
      mejores porras se juegan por una cena que paga el último, una camiseta para el ganador, o el
      derecho a presumir hasta la temporada que viene. Acordadlo entre todos antes de empezar para que
      no haya discusiones en la jornada 38.</p>

      <h2>3. Acordad las normas</h2>
      <p>Decidid qué se predice y cuánto vale cada cosa. Si usáis una app como Sabios, esto ya viene
      resuelto con un sistema de puntuación equilibrado —marcador exacto, campeón, Pichichi, descenso,
      MVP del mes…— que se calcula solo. Si lo lleváis a mano, poneos de acuerdo en el reparto de
      puntos y, sobre todo, en una regla de oro: las predicciones de una jornada se cierran cuando
      arranca su primer partido. Tienes el detalle del sistema en
      <a href="/reglas-puntuacion">reglas y puntuación</a>.</p>

      <h2>4. Partid la temporada en tramos</h2>
      <p>Treinta y ocho jornadas dan para mucho, y el mayor riesgo de una porra larga es que quien
      empiece mal tire la toalla en noviembre. La solución clásica es partir la temporada en 3 o 4
      tramos con su propia clasificación: cada tramo es una mini-porra y siempre hay algo en juego.
      En Sabios los tramos vienen de serie para LaLiga y la clasificación Total lo suma todo.</p>

      <h2>5. Llegad a tiempo a la jornada 1</h2>
      <p>El mayor enemigo de una porra es el despiste: el típico que se olvida de meter sus marcadores
      antes del primer partido. LaLiga 2026/27 arranca a mediados de agosto, así que lo ideal es tener
      la liga montada y las predicciones de temporada (campeón, Pichichi, descenso) hechas esa misma
      semana. Si jugáis en Sabios, las notificaciones os recordarán cada cierre de jornada. Consulta el
      <a href="/laliga/calendario">calendario de LaLiga</a> para no perderte el estreno.</p>

      <p>¿Listo para montarla? Aprende <a href="/como-jugar">cómo jugar paso a paso</a> y crea tu liga
      gratis para tu grupo en un par de minutos.</p>
    `,
  },
  {
    slug: 'favoritos-laliga-2026-27',
    title: 'Favoritos de LaLiga 2026/27: título, Europa y descenso para tu porra',
    description:
      'Análisis para tu porra de LaLiga 2026/27: los candidatos al título, la pelea por Europa, el descenso ' +
      'y los aspirantes al Pichichi. Con un ojo puesto en la resaca del Mundial.',
    dateISO: '2026-07-15',
    dateLabel: '15 de julio de 2026',
    readingMin: 6,
    icon: '🏆',
    body: `
      <p>Antes de rellenar las predicciones de temporada de tu porra conviene pararse a pensar. El
      campeón vale 30 puntos, el podio y el descenso reparten premios gordos, y todo se cierra al
      arrancar la competición: no hay rectificación a mitad de curso. Repasamos los bloques clave de
      LaLiga 2026/27 para que apuestes con criterio.</p>

      <h2>El título: los sospechosos habituales</h2>
      <p>La historia reciente de LaLiga se escribe casi siempre entre Real Madrid, Barcelona y, cuando
      aprieta, el Atlético. Elegir entre los dos grandes es la decisión que más porras decide: fíjate
      en las plantillas tras el mercado de verano, en qué banquillos hay proyecto asentado y en quién
      llega mejor tras el Mundial. El pick "seguro" no existe — pero el pick razonado sí.</p>

      <h2>La resaca del Mundial, el factor oculto</h2>
      <p>Esta temporada tiene un condicionante que no existe cada año: llega justo después de un
      Mundial. Los equipos con más internacionales que jugaron hasta las últimas rondas empiezan la
      pretemporada más tarde y suelen pagar el peaje en los primeros meses. Si dudas entre dos
      candidatos parejos, el que tenga la plantilla menos exprimida en verano es un desempate legítimo
      — y una ventaja para quien mira más allá del nombre.</p>

      <h2>Europa: donde se ganan las porras</h2>
      <p>Acertar al campeón lo intenta todo el mundo; la diferencia la marcan los puestos de Europa
      League y Conference. Ahí conviven cada año siete u ocho aspirantes reales —los de siempre en la
      zona noble, más el equipo revelación de turno— y con 10 puntos por acierto es el bloque con mejor
      relación riesgo/recompensa de toda la porra. Dedícale más tiempo del que le dedica tu cuñado.</p>

      <h2>El descenso: el pick de los valientes</h2>
      <p>Tres plazas, 10 puntos por cada equipo acertado y un clásico: los recién ascendidos parten
      como candidatos, pero cada temporada al menos uno se salva y arrastra a un histórico despistado.
      Mira los mercados de fichajes de la parte baja antes de sentenciar a nadie: el descenso se decide
      en mayo, pero tu pick se cierra en agosto.</p>

      <h2>El Pichichi y los picks de jugador</h2>
      <p>El máximo goleador vale 20 puntos y suele salir de los delanteros de los dos grandes — la
      pregunta es cuál. Y si tu liga es PRO o PLATINUM, recuerda los picks de temporada extra: máximo
      asistente, primer entrenador destituido (triste, pero se puntúa) y el MVP de cada mes. Son puntos
      que la mayoría regala por pereza.</p>

      <p>Cuando tengas claro tu once de predicciones, repasa la
      <a href="/laliga/clasificacion">clasificación</a> y el
      <a href="/laliga/calendario">calendario</a>, revisa las
      <a href="/reglas-puntuacion">reglas de puntuación</a> y deja tu porra lista antes de la jornada 1.</p>
    `,
  },
  {
    slug: 'estrategia-ganar-porra-laliga',
    title: '10 consejos de estrategia para ganar tu porra de LaLiga',
    description:
      'Estrategia real para tu porra de LaLiga: cuándo arriesgar con el marcador exacto, cómo usar el joker, ' +
      'el valor oculto de los picks de jugador y cómo remontar con los tramos.',
    dateISO: '2026-07-16',
    dateLabel: '16 de julio de 2026',
    readingMin: 6,
    icon: '🎯',
    body: `
      <p>Una porra de 38 jornadas no la gana el que más fútbol ve, sino el que menos puntos regala.
      Estos diez consejos valen para cualquier porra, pero están pensados para el sistema de puntuación
      de Sabios (<a href="/reglas-puntuacion">míralo aquí</a>).</p>

      <h2>1. No dejes jornadas vacías</h2>
      <p>El error número uno no es fallar: es olvidarse. Un 1-1 conservador en todos los partidos
      siempre suma más que una jornada en blanco. Activa las notificaciones y rellena la jornada
      cuando salga el calendario, aunque luego afines.</p>

      <h2>2. El empate es el resultado más rentable de LaLiga</h2>
      <p>Uno de cada cuatro partidos de LaLiga acaba en empate, y casi nadie lo predice. Acertar
      "solo" el empate vale lo mismo que acertar solo el ganador — y el 1-1 es históricamente el
      marcador exacto más repetido. Úsalo cuando dudes de verdad.</p>

      <h2>3. Marcador exacto: sé conservador con los grandes</h2>
      <p>Los 2-0 y 2-1 abundan; los 5-1 salen una vez al mes. Contra el pelotón, el favorito gana
      corto mucho más a menudo de lo que arrasa. Reserva los marcadores locos para cuando tu instinto
      grite — y para el joker.</p>

      <h2>4. Guarda el joker para lo que de verdad sabes</h2>
      <p>El joker duplica una predicción por jornada (dos en PLATINUM). El uso óptimo no es el partido
      grande, sino el partido en el que tu convicción es mayor que la de la media: esa victoria a
      domicilio que ves clarísima vale doble mientras el resto la falla.</p>

      <h2>5. Los picks de jugador son la mina de puntos</h2>
      <p>En ligas PLATINUM, el goleador puntúa por posición: un delantero acertado da 3 puntos por gol,
      pero un defensa da 7 y un portero 10. El central que sube a rematar córners en un equipo que
      vive del balón parado es el pick con mejor valor esperado de toda la app. Lo mismo con el
      asistente: busca al lanzador de faltas, no al estrella.</p>

      <h2>6. El MVP del mes se gana mirando el calendario</h2>
      <p>Cada mes hay un pick de MVP que se cierra con el primer partido del mes. Antes de votar, mira
      qué jugadores tienen un calendario amable ese mes: un delantero con tres partidos en casa contra
      la zona baja es mejor apuesta que un crack que visita a los tres de arriba.</p>

      <h2>7. Remonta con los tramos</h2>
      <p>Si tu liga juega con tramos, cada bloque de jornadas reparte su propia gloria. ¿Empezaste
      torcido? El tramo nuevo resetea el pique. Juega cada tramo como una porra corta: la agresividad
      que no te puedes permitir en la general sí te la puedes permitir aquí.</p>

      <h2>8. Administra tus SabiCoins como un tesorero</h2>
      <p>Escudo cuando vayas líder, sabotaje cuando el de arriba se despiste, doble o nada cuando no
      tengas nada que perder. Los potenciadores no son decoración: son la diferencia entre ir primero
      en marzo y levantarlo en mayo. Y los SabiCoins de las rachas se ganan… no fallando el consejo 1.</p>

      <h2>9. En las eliminatorias europeas, piensa el desenlace</h2>
      <p>Si también jugáis la porra de Champions: en las rondas KO, predecir el empate te pide además
      quién pasa y cómo (prórroga o penaltis). Los cruces igualados acaban en penaltis más veces de las
      que parece — y la consolación por acertarlo también suma.</p>

      <h2>10. La regularidad gana a los pelotazos</h2>
      <p>En 38 jornadas, el que suma 8-10 puntos cada semana acaba por delante del que un día mete 25 y
      tres semanas ninguna. Las porras largas son carreras de fondo: constancia, calendario y un joker
      bien puesto. El pelotazo, para el tramo.</p>

      <p>¿Falta montar la liga? <a href="/como-jugar">Cómo jugar paso a paso</a> — y en cinco minutos
      la tienes lista para tu grupo.</p>
    `,
  },
  {
    slug: 'guia-champions-2026-27-porra',
    title: 'Guía de la Champions 2026/27 para tu porra: formato, fechas y picks',
    description:
      'Todo lo que tu porra necesita saber de la Champions 2026/27: cómo funciona la fase liga de 36 equipos, ' +
      'las fechas clave, y los picks de prórroga y penaltis de las eliminatorias.',
    dateISO: '2026-07-18',
    dateLabel: '18 de julio de 2026',
    readingMin: 5,
    icon: '⭐',
    body: `
      <p>La Champions es la segunda porra perfecta: menos partidos que LaLiga, cruces dramáticos y
      noches europeas para picarse entre semana. Si tu peña ya tiene la porra de LaLiga, esta es la
      expansión natural. Así funciona la 2026/27.</p>

      <h2>La fase liga: 36 equipos, una sola clasificación</h2>
      <p>Desde 2024 la Champions no tiene grupos: los 36 equipos comparten una única clasificación.
      Cada equipo juega 8 partidos contra 8 rivales distintos (cuatro en casa, cuatro fuera). Los ocho
      primeros pasan directos a octavos; del 9º al 24º juegan un playoff a doble partido; el resto, a
      casa. Para la porra significa jornadas con partidos de todos los colores — y ninguna jornada de
      trámite.</p>

      <h2>Las fechas que importan</h2>
      <p>El sorteo de la fase liga se celebra a finales de agosto y la primera jornada llega en la
      segunda semana de septiembre. Desde ahí, dos jornadas al mes hasta enero, playoffs en febrero,
      y eliminatorias hasta la final de finales de mayo. Traducción para tu grupo: montad la porra de
      Champions justo después del sorteo, con las predicciones de temporada (campeón, máximo goleador)
      hechas antes de la jornada 1.</p>

      <h2>El pick diferencial: prórroga y penaltis</h2>
      <p>En las eliminatorias, predecir el empate no basta: también eliges quién pasa y cómo — ganando
      en la prórroga o en los penaltis. Es el pick más divertido de la app y el que separa a los que
      ven la Champions de los que la juegan: los cruces igualados caen en la tanda más veces de las
      que crees, y hasta acertar que hubo penaltis (aunque falles el ganador) da consolación. En
      LaLiga esto no existe: es sabor 100% europeo.</p>

      <h2>Estrategia express para la fase liga</h2>
      <ul>
        <li><strong>Respeta el factor campo europeo:</strong> los grandes en casa fallan poco; los
        viajes largos a campos fríos igualan mucho.</li>
        <li><strong>Ojo a las jornadas finales:</strong> con la clasificación única, en la última
        jornada hay equipos jugándose el top-8 y otros ya clasificados con la cabeza en su liga.
        El contexto vale más que el escudo.</li>
        <li><strong>El campeón sale de un puñado:</strong> el ganador lleva años saliendo del mismo
        grupo de cinco o seis aspirantes. Diferénciate en los picks de jugador, no en el campeón.</li>
      </ul>

      <p>¿Montamos la europea? Crea la liga de Champions para tu grupo en Sabios, revisa las
      <a href="/reglas-puntuacion">reglas de puntuación</a> y que empiece el himno. Y si aún no tenéis
      la de LaLiga, <a href="/como-jugar">aquí tienes cómo jugar</a>.</p>
    `,
  },
];

export function findPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}
