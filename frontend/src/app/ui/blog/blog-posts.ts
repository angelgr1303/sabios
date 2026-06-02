/**
 * Blog content for the public /blog section.
 *
 * Original, evergreen Spanish articles about the World Cup 2026 porra. Bodies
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
    slug: 'como-organizar-porra-mundial-2026',
    title: 'Cómo organizar la porra del Mundial 2026 con tu grupo de amigos',
    description:
      'Guía práctica para montar la porra del Mundial 2026 con tu peña: reunir al grupo, elegir el premio, ' +
      'acordar las normas y fijar los plazos para que nadie se quede fuera.',
    dateISO: '2026-05-28',
    dateLabel: '28 de mayo de 2026',
    readingMin: 5,
    icon: '🧑‍🤝‍🧑',
    body: `
      <p>Cada cuatro años el Mundial vuelve a unir a familias, grupos de amigos y compañeros de trabajo
      alrededor de un mismo ritual: la porra. Predecir resultados, picarse con el cuñado y celebrar (o
      sufrir) cada gol como si fuera propio. El Mundial 2026, con 48 selecciones y 104 partidos, es la
      mejor excusa de la historia para montar la tuya. Aquí tienes los pasos para hacerlo sin líos.</p>

      <h2>1. Reúne a tu peña</h2>
      <p>Lo primero es decidir quién juega. Una porra funciona mejor cuando hay piques: el grupo de
      WhatsApp de siempre, la familia, la oficina o el equipo de fútbol sala. No hace falta que todos
      sean expertos —de hecho, las sorpresas las suele dar quien menos sabe—. Cuanta más gente, más
      emoción, aunque grupos de entre 5 y 15 personas son el punto dulce para que todos se sigan la pista.</p>

      <h2>2. Elige el premio (sin dinero real)</h2>
      <p>El premio es lo que mantiene viva la tensión hasta el último partido. No hace falta apostar
      dinero: las mejores porras se juegan por una cena que paga el último, una camiseta para el ganador,
      o simplemente el derecho a presumir hasta el Mundial de 2030. Acordadlo entre todos antes de
      empezar para que no haya discusiones al final.</p>

      <h2>3. Acordad las normas</h2>
      <p>Decidid qué se predice y cuánto vale cada cosa. Si usáis una app como Sabios, esto ya viene
      resuelto con un sistema de puntuación equilibrado —marcador exacto, ganadores de grupo, campeón,
      Pichichi…— que se calcula solo. Si lo lleváis a mano, poneos de acuerdo en el reparto de puntos y,
      sobre todo, en una regla de oro: las predicciones se cierran antes de cada partido. Tienes el
      detalle del sistema en <a href="/reglas-puntuacion">reglas y puntuación</a>.</p>

      <h2>4. Fija los plazos</h2>
      <p>El mayor enemigo de una porra es el despiste: el típico que se olvida de meter sus marcadores
      antes del partido inaugural. Avisad al grupo con tiempo y, si jugáis en Sabios, las notificaciones
      os recordarán cada cierre de jornada. Lo ideal es que todos completen las predicciones de torneo
      (campeón, máximo goleador) antes del 11 de junio, cuando arranca todo.</p>

      <h2>5. Repartid y disfrutad</h2>
      <p>Con todo en marcha, lo único que queda es vivir el Mundial. Cada gol mueve el ranking, cada
      sorpresa cambia las posiciones y la última jornada suele decidirlo todo. Repasad los
      <a href="/mundial/grupos">grupos</a> y el <a href="/mundial/calendario">calendario</a> para no
      perderos ningún partido clave.</p>

      <p>¿Listo para montarla? Aprende <a href="/como-jugar">cómo jugar paso a paso</a> y crea tu liga
      gratis para tu grupo en un par de minutos.</p>
    `,
  },
  {
    slug: 'favoritos-mundial-2026',
    title: 'Favoritos del Mundial 2026: las selecciones candidatas al título',
    description:
      'Análisis de los favoritos del Mundial 2026: de la campeona Argentina a Francia, Brasil, España e ' +
      'Inglaterra, más las anfitrionas y las posibles sorpresas. Ideas para acertar el campeón en tu porra.',
    dateISO: '2026-05-30',
    dateLabel: '30 de mayo de 2026',
    readingMin: 6,
    icon: '🏆',
    body: `
      <p>Acertar el campeón del Mundial es una de las predicciones que más puntos reparte en cualquier
      porra. Con 48 selecciones en liza, el abanico es más amplio que nunca, pero el grupo de auténticas
      candidatas al título sigue siendo reducido. Este es un repaso a las favoritas del Mundial 2026 para
      ayudarte a afinar tu pronóstico. Que quede claro: esto es un análisis, no una bola de cristal.</p>

      <h2>Las grandes favoritas</h2>
      <p><strong>Argentina</strong> llega como campeona vigente y con la espina de querer revalidar el
      título. <strong>Francia</strong>, finalista en 2022, mantiene una de las plantillas más
      profundas del planeta. <strong>Brasil</strong> siempre es candidata por talento y pegada, y
      <strong>España</strong> e <strong>Inglaterra</strong> llegan con generaciones jóvenes en plena
      madurez. Cualquiera de estas cinco entraría en la quiniela de la mayoría de aficionados.</p>

      <h2>Aspirantes serias</h2>
      <p>Por debajo de ese primer escalón, selecciones como <strong>Alemania</strong>,
      <strong>Portugal</strong> y <strong>Países Bajos</strong> tienen plantilla de sobra para llegar
      lejos y dar un susto a cualquiera en una eliminatoria. En un torneo tan largo, la regularidad y
      el estado de forma en julio pesan tanto como el nombre.</p>

      <h2>El factor anfitrión</h2>
      <p>Jugar en casa es un empujón real. <strong>Estados Unidos</strong>, <strong>México</strong> y
      <strong>Canadá</strong> contarán con el calor de su afición, miles de kilómetros menos de viaje y
      la presión a su favor. No están en la terna de favoritas, pero una anfitriona crecida es justo el
      tipo de equipo que puede arruinarte una predicción de cuartos.</p>

      <h2>Las sorpresas que pueden romper tu porra</h2>
      <p>Cada Mundial deja un tapado. <strong>Marruecos</strong> ya fue semifinalista en 2022, y
      selecciones africanas y sudamericanas como <strong>Senegal</strong>, <strong>Uruguay</strong> o
      <strong>Colombia</strong> tienen argumentos para meterse en las rondas finales. En el nuevo formato,
      con más equipos clasificados, las sorpresas tempranas están casi garantizadas.</p>

      <h2>Qué significa para tu porra</h2>
      <p>Acertar el campeón vale muchos puntos, pero si todos en tu peña apuestan por el mismo favorito,
      ese acierto no te distancia de nadie. A veces compensa arriesgar con una semifinalista inesperada o
      clavar al máximo goleador. Repasa primero los <a href="/mundial/grupos">grupos del Mundial 2026</a>
      para ver el camino de cada selección, y consulta <a href="/reglas-puntuacion">cuántos puntos vale
      cada predicción</a> antes de decidir dónde arriesgar.</p>
    `,
  },
  {
    slug: 'estrategia-ganar-porra-mundial',
    title: '10 consejos de estrategia para ganar tu porra del Mundial',
    description:
      'Estrategia para ganar la porra del Mundial 2026: cuándo arriesgar con el marcador exacto, cómo usar ' +
      'el joker, por qué no seguir a la mayoría y qué predicciones reparten más puntos.',
    dateISO: '2026-06-01',
    dateLabel: '1 de junio de 2026',
    readingMin: 6,
    icon: '🎯',
    body: `
      <p>En una porra no gana quien más sabe de fútbol, sino quien mejor gestiona el riesgo. Estos diez
      consejos te ayudarán a sacar más partido a cada predicción del Mundial 2026.</p>

      <h2>1. Prioriza el marcador exacto</h2>
      <p>Clavar el resultado justo es lo que más puntos da. Acertar solo el ganador está bien, pero es lo
      que adivina casi todo el mundo: no te distingue del resto.</p>

      <h2>2. No sigas a la mayoría</h2>
      <p>Si todos apuestan por el mismo favorito, ese acierto no te sube en el ranking. Diferénciate en
      uno o dos pronósticos clave para abrir hueco.</p>

      <h2>3. No descuides las predicciones de torneo</h2>
      <p>El campeón y el Pichichi reparten los puntos más altos y se deciden el último día. Una buena
      apuesta aquí puede darte la vuelta a toda la clasificación.</p>

      <h2>4. Usa el joker en tu partido más seguro</h2>
      <p>El comodín multiplica ×2 los puntos de una predicción. Resérvalo para el partido en el que más
      confíes, no lo malgastes en un duelo impredecible.</p>

      <h2>5. Cuidado con los grupos igualados</h2>
      <p>En el nuevo formato se clasifican también los mejores terceros, así que hay grupos donde casi
      cualquiera pasa. Estudia bien antes de jugarte el primero y segundo.</p>

      <h2>6. Aprovecha el factor anfitrión</h2>
      <p>Estados Unidos, México y Canadá juegan en casa. Tenlo en cuenta en sus partidos: la afición y
      el viaje pesan.</p>

      <h2>7. Los empates son tu amigo</h2>
      <p>En fase de grupos hay más empates de los que parece. No tengas miedo a pronosticar un 1-1 en
      duelos parejos.</p>

      <h2>8. No te dejes llevar por el último partido</h2>
      <p>Una goleada amistosa no cambia el nivel real de una selección. Predice con datos, no con la
      emoción de la última jornada.</p>

      <h2>9. Revisa el calendario</h2>
      <p>Saber qué selecciones llegan cansadas o con rotaciones marca la diferencia. Consulta el
      <a href="/mundial/calendario">calendario completo</a> para anticiparte.</p>

      <h2>10. Sé constante</h2>
      <p>La porra se gana a lo largo de un mes. No abandones tras un mal arranque: con 104 partidos, hay
      tiempo de sobra para remontar.</p>

      <p>¿Quieres ponerlos en práctica? Repasa el <a href="/reglas-puntuacion">sistema de puntuación</a>
      y aprende <a href="/como-jugar">cómo jugar</a> antes de hacer tus pronósticos.</p>
    `,
  },
  {
    slug: 'ideas-premios-normas-porra',
    title: 'Ideas de premios y normas para tu porra (sin jugarte dinero)',
    description:
      'Ideas de premios divertidos y normas justas para la porra del Mundial 2026 entre amigos: cenas, ' +
      'retos, derechos de presumir y reglas claras para que gane el mejor sin apostar dinero.',
    dateISO: '2026-06-02',
    dateLabel: '2 de junio de 2026',
    readingMin: 4,
    icon: '🎁',
    body: `
      <p>Una porra no necesita dinero para ser emocionante. De hecho, las más divertidas se juegan por
      premios simbólicos que generan piques sanos durante semanas. Aquí van ideas para tu porra del
      Mundial 2026 y algunas normas para que todo sea justo.</p>

      <h2>Ideas de premios sin dinero</h2>
      <ul>
        <li><strong>La cena del campeón:</strong> el último de la clasificación invita a una cena o unas
        cañas a los demás.</li>
        <li><strong>El trofeo viajero:</strong> un objeto cutre y entrañable que el ganador custodia hasta
        el próximo torneo.</li>
        <li><strong>Derechos de presumir:</strong> el ganador elige la foto de grupo de WhatsApp durante
        un mes.</li>
        <li><strong>El reto del farolillo rojo:</strong> el último cumple una prenda divertida pactada de
        antemano.</li>
        <li><strong>La camiseta:</strong> el grupo le regala al campeón la camiseta de la selección
        ganadora del Mundial.</li>
      </ul>

      <h2>Normas para que gane el mejor</h2>
      <p>Unas reglas claras evitan discusiones en la última jornada. Estas son las imprescindibles:</p>
      <ul>
        <li><strong>Plazos firmes:</strong> las predicciones se cierran antes de cada partido. Sin
        excepciones.</li>
        <li><strong>Puntuación acordada:</strong> todos deben conocer cuánto vale cada acierto desde el
        principio. En Sabios esto ya está definido y se calcula solo.</li>
        <li><strong>Desempates claros:</strong> decidid de antemano qué pasa si dos personas empatan a
        puntos (por ejemplo, gana quien más marcadores exactos haya clavado).</li>
        <li><strong>Nada de dinero real:</strong> mantenedlo como un juego entre amigos. Es más sano y
        más divertido.</li>
      </ul>

      <p>Con el premio y las normas claras, solo queda jugar. Aprende <a href="/como-jugar">cómo organizar
      tu liga</a> y consulta las <a href="/reglas-puntuacion">reglas y la puntuación</a> para arrancar.</p>
    `,
  },
];

export function findPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}
