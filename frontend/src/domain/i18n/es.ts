import { Translation } from '@ngneat/transloco';

/**
 * Spanish translations — embedded inline so they're always available
 * even when offline or when the network fetch fails. This is the
 * single source of truth for the Spanish UI.
 */
export const ES: Translation = {
  common: {
    save: 'Guardar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    edit: 'Editar',
    back: 'Atrás',
    next: 'Siguiente',
    confirm: 'Confirmar',
    loading: 'Cargando...',
    applying: 'Aplicando...',
    error: 'Se ha producido un error',
    ok: 'OK',
    close: 'Cerrar',
    or: 'o',
    retry: 'Inténtalo de nuevo',
    retryLater: 'Inténtalo de nuevo en un momento',
    copied: '✓ URL copiada',
    on: 'Activado',
    off: 'Desactivado',
  },
  auth: {
    login: {
      title: 'Bienvenido de nuevo',
      subtitle: 'Entra para ver tus ligas y predicciones.',
      google: 'Continuar con Google',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@correo.com',
      passwordLabel: 'Contraseña',
      submit: 'Entrar',
      forgotPassword: '¿Olvidaste tu contraseña?',
      noAccount: '¿No tienes cuenta? Crea una',
      googleError: 'No se pudo iniciar sesión con Google',
      unverified: 'Tu email aún no está verificado. Revisa tu bandeja de entrada (y la carpeta de spam) y pulsa el enlace de activación.',
      unverifiedHint: '¿No lo encuentras? Regístrate de nuevo para recibir otro enlace.',
      error: 'No se pudo iniciar sesión',
      invalidCredentials: 'Credenciales inválidas',
      googleAccountHint: 'Esta cuenta fue creada con Google. Usa "Continuar con Google" para iniciar sesión.',
    },
    register: {
      title: 'Únete a Sabios',
      subtitle: 'Predice. Compite. Demuestra quién es el sabio.',
      google: 'Continuar con Google',
      nameLabel: 'Nombre visible',
      namePlaceholder: 'Cómo te verán tus amigos',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@correo.com',
      passwordLabel: 'Contraseña',
      passwordHint: 'Mínimo 8 caracteres',
      passwordMinError: 'La contraseña debe tener al menos 8 caracteres.',
      passwordFormatHint: 'Incluye al menos una letra y un número.',
      confirmPasswordLabel: 'Confirmar contraseña',
      confirmPasswordHint: 'No uses tu nombre o correo.',
      passwordsMismatch: 'Las contraseñas no coinciden.',
      submit: 'Crear cuenta',
      hasAccount: '¿Ya tienes cuenta? Inicia sesión',
      googleError: 'No se pudo continuar con Google',
      error: 'No se pudo crear la cuenta',
    },
    forgotPassword: {
      title: '¿Olvidaste tu contraseña?',
      subtitle: 'Te enviaremos un enlace para crear una nueva.',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@correo.com',
      submit: 'Enviar enlace',
      success: 'Si tu email está registrado, recibirás un enlace en breve. Revisa tu bandeja de entrada y la carpeta de spam.',
      backHome: 'Volver al inicio',
      backLogin: 'Volver a iniciar sesión',
    },
    checkInbox: {
      title: '¡Cuenta creada!',
      subtitle: 'Te hemos enviado un email a',
      instructions: 'Revisa tu bandeja de entrada (y la carpeta de spam) y pulsa el enlace para activar tu cuenta.',
      sending: 'Enviando...',
      resent: 'Reenviado ✓',
      resend: 'Reenviar email de verificación',
      continue: 'Ya lo verifiqué, continuar',
      checking: 'Comprobando...',
      wrongEmail: '¿Email incorrecto? Contacta a',
      backHome: 'Volver al inicio',
      resendError: 'No se pudo reenviar el email.',
      notVerified: 'Todavía no has verificado tu email. Revisa tu bandeja.',
    },
    resetPassword: {
      title: 'Nueva contraseña',
      subtitle: 'Elige una contraseña segura, de al menos 8 caracteres.',
      invalidLink: 'Enlace inválido. Pide uno nuevo desde "¿Olvidaste tu contraseña?".',
      requestNewLink: 'Pedir nuevo enlace',
      newPasswordLabel: 'Nueva contraseña',
      passwordHint: 'Mínimo 8 caracteres',
      passwordMinError: 'La contraseña debe tener al menos 8 caracteres.',
      passwordFormatHint: 'Incluye al menos una letra y un número.',
      confirmPasswordLabel: 'Confirmar contraseña',
      passwordsMismatch: 'Las contraseñas no coinciden.',
      submit: 'Cambiar contraseña',
      success: 'Contraseña actualizada. Inicia sesión.',
      error: 'No se pudo cambiar la contraseña',
      expired: 'El enlace es inválido o ha caducado. Pide uno nuevo.',
    },
    verifyEmail: {
      title: 'Confirma tu correo',
      subtitle: 'Pulsa el botón para activar tu cuenta.',
      submit: 'Verificar mi email',
      verifying: 'Verificando…',
      successTitle: '¡Cuenta verificada!',
      successSubtitle: 'Ya puedes empezar a competir con tus amigos.',
      continue: 'Continuar',
      invalidTitle: 'Enlace inválido',
      invalidSubtitle: 'Este enlace ha caducado o ya se usó.',
      backHome: 'Volver al inicio',
      missingToken: 'Falta el token en el enlace.',
    },
  },
  home: {
    tabs: {
      leagues: 'Mis ligas',
      matches: 'Partidos',
      tienda: 'Tienda',
      me: 'Yo',
    },
    welcome: '¡Bienvenido!',
    greeting: 'Hola, {{name}}',
    countdown: 'Mundial 11 jun – 19 jul ·',
    daysLeft: 'días',
    leagueCount_one: 'liga',
    leagueCount_other: 'ligas',
    empty: {
      title: 'Aún no estás en ninguna liga',
      subtitle: 'Crea tu propia liga o únete con un código de invitación.',
    },
    createOrJoin: 'Crear o unirse',
    createNew: 'Crear nueva liga',
    joinWithCode: 'Unirme con código',
    pushPrompt: {
      title: '🔔 ¿Activar notificaciones?',
      body: 'Te avisaremos cuando alguien se una a tu liga y cuando tus puntos estén listos.',
      later: 'Más tarde',
      enable: 'Sí, activar',
    },
  },
  tienda: {
    title: 'Tienda de SabiCoins',
    subtitle: 'La moneda del juego para usar power-ups.',
    balance: 'Tu saldo:',
    coins: 'SabiCoins',
    whatAre: {
      title: '¿Qué son los SabiCoins?',
      body: 'Los SabiCoins son la moneda del juego dentro de Sabios. No son dinero real, no se pueden retirar ni canjear por dinero.',
    },
    howEarn: 'Se consiguen gratis acertando tus predicciones, quedando entre los 3 primeros de cada jornada y manteniendo tu racha.',
    howBuy: 'También puedes comprarlos aquí para tener más.',
    spendOn: 'Sirven para power-ups: cambiar la predicción de un rival, escudo de protección, cambiar tu MVP/goleador, doble o nada y espiar.',
    notGambling: 'IMPORTANTE: los SabiCoins NO son una apuesta, NO hay azar y NO dan premios en dinero. Solo desbloquean funciones dentro del juego.',
    spend: {
      title: 'En qué gastarlos',
      subtitle: 'Power-ups que puedes activar con tus SabiCoins.',
      sabotage: {
        title: 'Cambiar la predicción de un rival',
        body: 'Modifica el marcador que ha puesto otro jugador en un partido.',
      },
      shield: {
        title: 'Escudo de protección',
        body: 'Blinda tu predicción para que nadie pueda cambiártela.',
      },
      repick: {
        title: 'Repesca',
        body: 'Cambia tu propia predicción aunque la jornada ya haya empezado.',
      },
      doubleOrNothing: {
        title: 'Doble o nada',
        body: 'Arriesga monedas en tu MVP, tarjetas o goleador del partido: si aciertas ganas el DOBLE de puntos; si fallas, pierdes las monedas. No aplica al resultado exacto.',
      },
      spy: {
        title: 'Espía',
        body: 'Descubre el pronóstico de UN rival antes de que se cierre la jornada.',
      },
      legalNote: 'Los power-ups solo afectan a la diversión dentro del juego. NO es juego de azar y NO dan premios en dinero.',
    },
    rewards: {
      title: 'Cuánto ganas por acertar',
      subtitle: 'SabiCoins que recibes por cada predicción acertada.',
      matchExact: 'Resultado exacto',
      matchOutcome: 'Acertar el 1X2 (signo)',
      matchMvp: 'MVP del partido',
      matchScorer: 'Goleador del partido',
      matchCards: 'Tarjetas del partido',
      globalCorrect: 'Predicción de temporada (campeón, pichichi…)',
    },
    pack: {
      small: 'Pack pequeño',
      medium: 'Pack mediano · +10% extra',
      large: 'Pack grande · +25% extra',
    },
    buy: 'Comprar',
    onSale: 'OFERTA',
    purchasedToast: '¡SabiCoins añadidos a tu saldo!',
    disclaimer: 'Sin apuestas con dinero real · Sin azar · Sin premios en metálico. Los SabiCoins solo se usan dentro de la app.',
    unavailable: {
      title: 'Pagos no disponibles',
      body: 'La compra de SabiCoins se conectará en la siguiente versión.',
    },
  },
  wallet: {
    history: {
      title: 'Movimientos de SabiCoins',
      subtitle: 'Tus últimas entradas y salidas de monedas.',
      empty: 'Todavía no tienes movimientos. Acierta predicciones para empezar a ganar.',
      seeAll: 'Ver todos los movimientos',
      seeMore: 'Ver más',
      allLoaded: 'No hay más movimientos',
      loadError: 'No se pudo cargar el historial. Inténtalo más tarde.',
    },
    reason: {
      prediction_reward: 'Predicción acertada',
      purchase: 'Compra de SabiCoins',
      powerup_sabotage: 'Cambiaste una predicción',
      powerup_shield: 'Escudo activado',
      powerup_repick: 'Repesca usada',
      powerup_double_or_nothing: 'Doble o nada',
      powerup_spy: 'Espía usado',
      admin_adjust: 'Ajuste de administrador',
      matchday_rank: 'Premio por puesto de jornada',
      prediction_streak: 'Bonus por racha',
      unknown: 'Movimiento',
    },
  },
  streak: {
    chip: 'Racha',
    label: '{{count}} jornadas seguidas',
    none: 'Sin racha activa',
    hint: 'Predice cada jornada para mantener tu racha y ganar más SabiCoins.',
  },
  matches: {
    title: 'Partidos',
    upcoming: 'Próximos',
    live: 'En vivo',
    finished: 'Final',
    matchday: 'Jornada',
    allMatchdays: 'Todas',
    group: 'Grupo',
    allGroups: 'Todos',
    competition: {
      WC: 'Mundial',
      PD: 'LaLiga',
      CL: 'Champions',
    },
    empty: {
      title: 'Sin partidos',
      subtitle: 'Aún no hay partidos cargados para este filtro.',
    },
    noMatchday: 'Sin jornada',
    roundOf16: 'Octavos',
    quarterFinals: 'Cuartos',
    semiFinals: 'Semifinales',
    final: 'Final',
    thirdPlace: '3er puesto',
    roundOf16Short: 'Octavos',
    quarterFinalsShort: 'Cuartos',
    semiFinalsShort: 'Semis',
    createOrJoinFirst: 'Crea o únete a una liga primero',
  },
  me: {
    nameLabel: 'Nombre visible',
    editName: 'Editar',
    namePlaceholder: 'Tu nombre',
    saveNameToast: 'Nombre actualizado',
    achievements: {
      title: 'Logros y estadísticas',
      subtitle: 'Tus hitos y rendimiento',
      globalStats: 'Estadísticas globales',
      predictions: 'Predicciones',
      correct: 'Aciertos',
      totalPoints: 'Puntos totales',
      bestPosition: 'Mejor posición',
      currentStreak: 'Racha actual',
      bestStreak: 'Mejor racha',
      myAchievements: 'Mis logros',
      byLeague: 'Por liga',
      points: 'Puntos',
      position: 'Posición',
    },
    appearance: {
      title: 'Apariencia',
      subtitle: 'Cambia entre claro y oscuro.',
      light: 'Claro',
      dark: 'Oscuro',
      auto: 'Auto',
    },
    language: {
      title: 'Idioma',
      subtitle: 'Cambia el idioma de la app.',
      es: 'Español',
      en: 'English',
    },
    notifications: {
      title: 'Notificaciones',
      emailLabel: 'Notificaciones por email',
      emailHint: 'Recibe avisos importantes en tu bandeja.',
      pushLabel: 'Notificaciones push',
      pushHint: 'Avisos de tu liga y puntuaciones en tu móvil.',
      enabledToast: 'Notificaciones activadas',
      updateError: 'No se pudo actualizar',
      retryHint: 'Inténtalo de nuevo.',
    },
    account: {
      title: 'Cuenta',
      admin: 'Panel admin',
      adminHint: 'Solo para administradores.',
      about: 'Sobre Sabios',
      aboutHint: 'Versión, créditos, agradecimientos.',
      logout: 'Cerrar sesión',
      logoutHint: 'Hasta la próxima, sabio.',
      logoutConfirm: '¿Seguro que quieres salir?',
      deleteAccount: 'Borrar cuenta',
      deleteHint: 'Acción irreversible. Anonimiza tus datos.',
      deleteConfirm: 'Esta acción anonimiza tu cuenta y no se puede deshacer. ¿Estás seguro?',
      deleteError: 'No se pudo borrar la cuenta',
    },
    aboutModal: 'Sabios — Porra del Mundial 2026. Demuestra quién es el sabio del fútbol. Sin apuestas con dinero real: la "Liga PRO" desbloquea funciones, no premios. Hecho con ❤️ — Mundial 2026 edition.',
    avatar: {
      proRequired: 'Disponible con Liga PRO o PLATINUM',
      proOnlyRequired: 'Disponible con Liga PRO',
      proHint: 'La foto de perfil personalizada es una ventaja de Liga PRO o PLATINUM.',
      viewPlans: 'Ver planes',
      anonymous: 'Sabio anónimo',
      change: 'Cambiar foto',
      invalidFile: 'Archivo no válido',
      invalidFileHint: 'Selecciona una imagen (JPG, PNG o WebP).',
      tooLarge: 'Imagen demasiado grande',
      tooLargeHint: 'La foto debe pesar menos de 5 MB.',
      updated: 'Foto actualizada',
      proFeature: 'Función PRO',
      proFeatureHint: 'La foto de perfil personalizada requiere Liga PRO o PLATINUM.',
      uploadError: 'No se pudo subir',
    },
    footer: 'Sabios · Porra del Mundial 2026',
    footerSubtitle: 'Demuestra quién es el sabio del fútbol.',
  },
  leagues: {
    create: {
      title: 'Crear liga',
      stepOf: 'Paso {{current}} / {{total}}',
      competitionTitle: 'Competición',
      competitionSubtitle: 'Elige sobre qué competición jugará tu liga.',
      competitionLabel: 'Competición',
      laliga: 'LaLiga',
      laligaDesc: 'Liga española · jornada a jornada',
      champions: 'Champions League',
      championsDesc: 'Fase de liga europea + eliminatorias',
      detailsTitle: 'Detalles',
      detailsSubtitle: 'Ponle nombre, emoji y color a tu liga.',
      yourLeague: 'Tu liga',
      noName: 'Sin nombre',
      nameLabel: 'Nombre',
      namePlaceholder: 'Mi peña',
      emojiLabel: 'Escudo (emoji)',
      colorLabel: 'Color del banner',
      colorNavy: 'Navy',
      colorGold: 'Oro',
      colorGreen: 'Verde',
      colorRed: 'Rojo',
      configTitle: 'Configuración inicial',
      configSubtitle: 'Ajusta cómo funciona tu liga. Podrás cambiarlo más tarde.',
      configureLater: 'Configurar más tarde',
      reviewTitle: 'Confirma',
      reviewSubtitle: 'Repasa y crea tu liga.',
      ownerNote: 'Como propietario, podrás compartir el código de invitación tras la creación e invitar a tu peña.',
      submit: 'Crear liga',
      createdToast: 'Liga creada. ¡A predecir!',
    },
    config: {
      coinsToggle: 'Activar SabiCoins',
      coinsHint: 'Economía de monedas y power-ups dentro de la liga. Sin premios reales.',
      splitsTitle: 'Temporada por tramos',
      splitsHint: 'Divide la liga en mini-ligas, cada una con su ganador. Quien se descuelgue pronto sigue teniendo algo que ganar. Solo antes de empezar la temporada.',
      splitsOption1: 'Sin tramos',
      splitsOption3: '3 tramos',
      splitsOption4: '4 tramos',
    },
    join: {
      title: 'Unirse a una liga',
      codeLabel: 'Código de invitación',
      codeHint: 'Pídele el código de 6 caracteres al propietario de la liga.',
      codePlaceholder: 'ABC123',
      tip: '💡 Tip',
      tipBody: 'El propietario puede compartir el código desde la pantalla de su liga. También funciona el enlace mágico de invitación.',
      submit: 'Unirme',
      error: 'No se pudo unir',
      successToast: 'Te has unido a la liga',
    },
    detail: {
      tabs: {
        leaderboard: 'Tabla',
        predictions: 'Predicciones',
        matches: 'Partidos',
        members: 'Miembros',
        scoring: 'Reglas',
      },
      code: 'Código',
      crestAlt: 'Escudo de liga',
      upgradeToPlat: 'Pasar a PLATINUM',
      activatePro: 'Activar PRO',
      update: 'Actualizar',
      deleteConfirmTitle: '¿Borrar esta liga?',
      deleteToast: 'Liga borrada',
      deleteError: 'No se pudo borrar',
      copied: 'Copiado',
      settingsAria: 'Ajustes de la liga',
    },
    interstitial: {
      title: '⚡ Hazte PRO',
      noAds: '✓ Sin anuncios',
      moreMembers: '✓ 10 miembros por liga',
      advancedPredictions: '✓ Predicciones avanzadas',
      joker: '✓ Joker x2',
      cta: 'Ver planes →',
      dismiss: 'Ahora no',
    },
    reopenUpsell: {
      title: '🔓 ¿Te quedaste sin tiempo?',
      message: '¿No te ha dado tiempo a completar tus predicciones globales o de los grupos que ya han empezado? Con la liga PLATINUM puedes reabrirlas.',
      cta: 'Descubrir PLATINUM',
      dismiss: 'Ahora no',
    },
    settings: {
      title: 'Ajustes de la liga',
      generalSection: 'General',
      nameLabel: 'Nombre de la liga',
      competitionLabel: 'Competición',
      competitionWC: 'Mundial 2026',
      competitionImmutable: 'La competición no se puede cambiar.',
      rename: 'Cambiar nombre',
      renameSaved: 'Nombre actualizado',
      renameError: 'No se pudo cambiar el nombre',
      personalizeSection: 'Personalizar',
      mottoLabel: 'Lema',
      mottoPlaceholder: 'El lema de tu peña',
      saveCustomize: 'Guardar personalización',
      customizeSaved: 'Personalización guardada',
      customizeError: 'No se pudo guardar',
      customizeProOnly: 'Personalizar requiere liga PRO o superior.',
      coinsSection: 'SabiCoins',
      coinsSaved: 'Configuración guardada',
      coinsError: 'No se pudo guardar la configuración',
      purchasesSection: 'Power-ups permitidos',
      purchasesHint: 'Elige qué power-ups pueden comprarse con SabiCoins en esta liga. Puedes cambiarlo cuando quieras.',
      purchasesSaved: 'Power-ups actualizados',
      purchasesError: 'No se pudieron actualizar los power-ups',
      purchasesSabotage: 'Cambiar predicción rival',
      purchasesShield: 'Escudo de protección',
      purchasesRepick: 'Repesca (cambiar tu MVP/goleador)',
      purchasesDoubleOrNothing: 'Doble o nada',
      purchasesSpy: 'Espiar predicción rival',
      purchasesPaidPlace: 'Colocar una predicción olvidada (tras el cierre)',
      splitsSection: 'Temporada por tramos',
      splitsSaved: 'Tramos actualizados',
      splitsError: 'No se pudieron actualizar los tramos',
      splitsLocked: 'La temporada ya ha empezado: los tramos están bloqueados.',
      reopenSection: 'Reabrir predicciones',
      reopenGlobals: 'Predicciones globales',
      reopenGroups: 'Predicciones de grupos',
      reopenPlatinumOnly: 'Reabrir predicciones requiere liga PLATINUM.',
      reopenSaved: 'Predicciones actualizadas',
      reopenError: 'No se pudo actualizar',
      dangerSection: 'Zona de peligro',
      deleteLeague: 'Eliminar liga',
      deleteHint: 'Esta acción no se puede deshacer.',
      ownerOnly: 'Solo el propietario puede ver los ajustes.',
    },
  },
  predictions: {
    positions: {
      gk: 'Portero',
      def: 'Defensa',
      mid: 'Mediocentro',
      fwd: 'Delantero',
    },
    title: 'Predicción',
    loading: 'Cargando partido...',
    noMatchday: 'Sin jornada',
    empty: 'Sin partidos para predecir',
    save: 'Guardar predicción',
    yourPrediction: 'Tu predicción',
    editDeadline: 'Tienes hasta el {{when}} para hacer esta predicción.',
    editDeadlineMonth: 'Puedes predecir hasta el primer partido del mes: {{when}}',
    exactHint: 'Acierta el marcador exacto para llevarte 5 puntos.',
    noPrediction: 'No predijiste este partido.',
    whoGotItRight: 'Quién acertó',
    lockedHint: 'Se desbloquea al inicio del partido',
    noPredictions: 'Sin predicciones',
    noPredictionsHint: 'Nadie de esta liga predijo este partido.',
    jokerActive: '🃏 Joker ×2 activo',
    jokerActivate: '🃏 Activar Joker',
    jokerLocked: '🔒 Joker ×2',
    jokerLabel: 'Joker ×2',
    editPrediction: 'Editar predicción',
    searchTeam: 'Busca equipo...',
    searchPlayer: 'Busca jugador...',
    byGroup: 'Por grupos',
    byMatch: 'Por partido',
    global: 'Apuestas globales',
    first: '1º',
    second: '2º',
    third: '3º',
    savedToast: 'Predicciones guardadas',
    nothingToSave: 'Nada que guardar',
    types: {
      tournament_winner: 'Ganador del Mundial',
      top_scorer: 'Pichichi',
      final_matchup: 'Finalistas',
      top_scorer_team: 'Selección del Pichichi',
      mvp: 'Balón de Oro',
      golden_glove: 'Mejor portero',
      best_young_player: 'Mejor jugador joven',
      top_assister: 'Máximo asistente',
      semifinalists: 'Semifinalistas',
      third_place: 'Tercer lugar',
      silver_ball: 'Balón de Plata',
      final_score: 'Resultado de la final',
      group_winner: 'Ganador de grupo',
      group_third: 'Tercero de grupo',
      match_exact: 'Marcador exacto',
      league_winner: 'Ganador',
      league_runner_up: 'Segundo',
      league_third: 'Tercero',
      league_europa: 'Europa League',
      league_conference: 'Conference',
      league_relegation: 'Descenso',
      league_table: 'Clasificación completa',
    },
  },
  powerups: {
    sabotage: {
      cta: 'Cambiar su predicción',
      confirm: 'Vas a cambiar la predicción de {{name}} por 🪙{{cost}} SabiCoins. ¿Seguro?',
      modalSubtitle: 'Elige el marcador que le pondrás a la predicción de {{name}}.',
      confirmCta: 'Cambiar por 🪙{{cost}}',
      alreadyByYou: 'Ya le has cambiado la predicción a este jugador',
      alreadyByYouShort: 'Ya la cambiaste',
    },
    shield: {
      toggle: 'Proteger predicción',
      protect: 'Proteger mi predicción',
      active: 'Escudo activado 🛡️',
      activeShort: 'Protegida',
      confirm: 'Activa un escudo en tu predicción por {{cost}} SabiCoins. Nadie podrá cambiarla.',
      blocks: 'Esta predicción está protegida con un escudo.',
    },
    repick: {
      cta: 'Cambiar mi predicción',
      confirm: 'Cambia tu elección por {{cost}} SabiCoins, aunque la jornada ya empezó.',
    },
    paidPlace: {
      offerExact: 'Predecir el resultado por ',
      offerCards: 'Predecir las tarjetas por ',
      offerMvp: 'Predecir el MVP por ',
      offerScorer: 'Predecir el goleador por ',
      cta: 'Pagar',
      sheetTitle: 'Repesca',
      confirm: 'La jornada ya está cerrada, pero este partido aún no empieza. Coloca tu pronóstico por {{cost}} SabiCoins. ¿Seguro?',
      placed: 'Pronóstico colocado',
    },
    doubleOrNothing: {
      cta: 'Doble o nada',
      sheetTitle: 'Doble o nada',
      sheetSubtitle: 'Arriesga {{cost}} SabiCoins en este pronóstico: si aciertas, ganas el DOBLE de puntos; si fallas, pierdes las monedas.',
      pickFirst: 'Primero haz este pronóstico para poder arriesgar.',
      confirm: 'Arriesga {{cost}} SabiCoins en este pronóstico. Acierto = puntos x2, fallo = pierdes las monedas. ¿Seguro?',
      confirmCta: 'Arriesgar {{cost}}',
      active: 'Doble o nada activado ⚡',
      activeShort: 'Doble o nada',
      applied: 'Ya arriesgaste este pronóstico (x2).',
    },
    spy: {
      cta: 'Espiar',
      sheetTitle: 'Espía',
      sheetSubtitle: 'Paga {{cost}} SabiCoins para descubrir el pronóstico de un rival antes de que se revele.',
      confirm: 'Descubre el pronóstico de {{name}} por {{cost}} SabiCoins. ¿Seguro?',
      confirmCta: 'Espiar por {{cost}}',
      revealed: 'Pronóstico revelado 🔍',
      revealedBadge: 'Espiado',
      empty: 'Nadie más ha pronosticado todavía.',
      title: 'Espiar a un rival',
      subtitle: 'Descubre el pronóstico de UN rival antes del cierre.',
    },
    attribution: 'Cambiado por {{name}}',
    insufficientCoins: 'SabiCoins insuficientes',
    buyMore: 'Conseguir más',
    notNow: 'Ahora no',
    spentToast: 'Has gastado {{cost}} SabiCoins.',
    powerUpsTitle: 'Power-ups',
    errors: {
      victimShielded: 'Ese jugador tiene escudo, no puedes cambiar su predicción.',
      alreadySabotaged: 'Esa predicción ya fue cambiada.',
      windowClosed: 'Ya no se puede cambiar (el partido ha empezado).',
      alreadySpied: 'Ya has espiado a este jugador.',
      alreadyDoubled: 'Ya arriesgaste este pronóstico.',
      alreadyPlaced: 'Ya tienes un pronóstico de este tipo para este partido.',
      jornadaNotLocked: 'La jornada aún no está cerrada; coloca tu pronóstico gratis.',
      notClubCompetition: 'La repesca solo está en ligas de clubes.',
      invalidPayload: 'El pronóstico no es válido.',
    },
  },
  season: {
    title: 'Predicciones de temporada',
    subtitle: 'Tus apuestas a largo plazo de la liga.',
    sectionWinners: 'Clasificación final',
    sectionAwards: 'Premios individuales',
    sectionExtras: 'Extras',
    lockedHint: 'Las predicciones de temporada se cierran al empezar la liga.',
    coachSacked: {
      label: 'Primer destituido',
      description: 'El primer entrenador en ser cesado',
      title: 'Primer entrenador destituido',
      subtitle: 'Elige el equipo cuyo entrenador caerá primero.',
      save: 'Guardar destituido',
    },
    monthMvp: {
      label: 'MVP del mes',
      description: 'El mejor jugador de cada mes',
      title: 'MVP del mes',
      subtitle: 'Elige el mejor jugador del mes seleccionado.',
      monthLabel: 'Mes',
      save: 'Guardar MVP del mes',
      pickMonth: 'Elige un mes',
    },
    topAssister: {
      label: 'Máximo asistente',
      description: 'El líder en asistencias de la liga',
    },
  },
  match: {
    groupStage: 'Fase de grupos',
    live: 'En vivo',
    finished: 'Finalizado',
    vs: 'vs',
    cards: 'tarjetas',
    mvp: 'MVP:',
    joinOrCreate: 'Únete o crea una liga para predecir.',
    predictors: {
      title: 'Quién pronosticó',
      subtitle: 'Aún no se revelan los pronósticos — cámbialos antes de que empiece el partido.',
      empty: 'Nadie más ha pronosticado todavía.',
    },
  },
  premium: {
    title: 'Sabios Premium',
    subtitle: 'Sube de nivel',
    description: 'Elige el plan que mejor encaje con tu peña.',
    plan: 'Plan',
    pro: {
      name: 'Liga PRO',
      badge: 'PRO',
      perPayment: '/ pago único',
      members: 'Hasta 10 miembros por liga',
      predictions: 'Todas las predicciones PRO',
      predictionsHint: 'Balón de Oro, Bota de Oro, Yashin…',
      joker: 'Comodín joker x1 por jornada',
      noAds: 'Sin anuncios',
      cta: 'Activar PRO',
      active: 'Activo',
    },
    platinum: {
      name: 'Liga PLATINUM',
      badge: 'PLATINUM',
      perPayment: '/ pago único',
      members: 'Miembros ilimitados',
      predictions: 'Todas las predicciones PRO + PLATINUM',
      joker: 'Comodín joker x2 por jornada',
      noAds: 'Sin anuncios',
      cta: 'Activar PLATINUM',
      editScoring: '✏️ Editar reglas de puntuación',
      multipliers: '⚡ Multiplicadores por jornada',
      trophy: '🏆 Trofeo final personalizado',
      insights: '📊 Live insights (próximamente)',
      active: 'Activo',
    },
    footer: 'Pago único por liga, sin suscripciones, sin renovación.',
    faqUpgrade: '¿Puedo subir de PRO a PLATINUM después?',
    faqUpgradeAnswer: 'Sí. Cada plan se paga por separado, así que al subir a PLATINUM abonas su precio completo.',
    disclaimer: 'Sabios no es una casa de apuestas. La Liga PRO/PLATINUM desbloquea funciones de la app, no premios.',
    success: {
      title: 'Pago confirmado',
      subtitle: '¡Liga ahora es {{tier}}!',
      unlocked: 'Las nuevas funciones se han desbloqueado para todos los miembros.',
      whatNow: '¿Qué hago ahora?',
      goBack: 'Vuelve a tu liga y descubre las nuevas predicciones premium.',
      inviteMore: 'Invita a más amigos: ahora caben hasta {{limit}}.',
      cta: 'Volver a la liga',
    },
    cancel: {
      title: 'Cancelado',
      subtitle: 'Compra cancelada',
      body: 'No se ha realizado ningún cargo. Puedes volver a intentarlo cuando quieras.',
      ctaPlans: 'Volver a planes',
      ctaHome: 'Ir a Mis ligas',
    },
  },
  members: {
    owner: 'Owner',
    empty: {
      title: 'Sin miembros',
      subtitle: 'Comparte el código de invitación para llenar tu liga.',
    },
  },
  leaderboard: {
    empty: {
      title: 'Sin clasificación todavía',
      subtitle: 'La tabla aparecerá cuando se calculen los primeros puntos.',
    },
    matchdayCoins: 'Los 3 primeros de cada jornada ganan SabiCoins',
    matchdayCoinsTooltip: 'Al cerrar cada jornada, los 3 mejores reciben SabiCoins según sus puntos. La racha de predicción da un bonus extra.',
    tramoTotal: 'Total',
    tramoN: 'Tramo {{ n }}',
    general: 'General',
    jornadaN: 'Jornada {{ n }}',
    jornadaSelector: 'Filtrar por jornada',
    share: 'Compartir clasificación',
  },
  share: {
    // Per-match prediction share (ported from main)
    button: 'Compartir mi predicción',
    dialogTitle: 'Compartir predicción',
    cardLabel: 'Mi predicción',
    mvpLine: 'MVP: {{name}}',
    scorerLine: 'Goleador: {{name}}',
    challenge: '¿Superas mi marcador?',
    realResult: 'Resultado {{h}}-{{a}}',
    points: '+{{pts}} pts',
    // Caption: #SabiosPorra goes BEFORE the URL so sabiosporra.com is the
    // final token — a trailing URL never trips X's hashtag picker, a trailing
    // hashtag does.
    captionPre: 'Mi predicción: {{home}} {{h}}-{{a}} {{away}} ⚽ ¿Te atreves a superarme? #SabiosPorra 👉 sabiosporra.com',
    captionPost: '{{home}} {{h}}-{{a}} {{away}} · +{{pts}} pts en Sabios #SabiosPorra 👉 sabiosporra.com',
    captionPostNoPoints: '{{home}} {{h}}-{{a}} {{away}} en Sabios #SabiosPorra 👉 sabiosporra.com',
    // Leaderboard share
    captionLeaderboard:
      '🏆 Clasificación de "{{league}}" en Sabios — {{leader}} lidera. ¿La superas? #SabiosPorra 👉 sabiosporra.com',
    // League-table prediction share (PLATINUM league_table global)
    leagueTableSubtitle: 'Mi clasificación final',
    leagueTableChallenge: '¿Coincides con mi tabla?',
    captionLeagueTable:
      '📊 Mi clasificación final de "{{league}}" en Sabios. ¿Coincides? #SabiosPorra 👉 sabiosporra.com',
    fallbackToast: 'Imagen descargada. Compártela con el texto copiado.',
  },
  ads: {
    house: {
      text1: 'Sin anuncios + joker + predicciones extra',
      cta1: 'PRO desde 10 €',
      text2: '¿Sabías que PRO te da 10 miembros por liga?',
      cta2: 'Ver planes',
      text3: 'Predicciones avanzadas solo en PRO 🎯',
      cta3: 'Desbloquear',
    },
  },
  legal: {
    aboutUs: 'Sobre nosotros',
    contact: 'Contacto',
    privacy: 'Privacidad',
  },
  footer: {
    about: 'Sobre nosotros',
    contact: 'Contacto',
    privacy: 'Privacidad',
  },
  "landing": {
    "meta": {
      "title": "Porra Mundial 2026 gratis entre amigos — Crea tu liga | Sabios",
      "description": "Crea tu porra del Mundial 2026 gratis entre amigos. Predice resultados, quiniela de grupos y Pichichi, y compite en tu liga privada con ranking en vivo.",
      "keywords": "porra mundial 2026, porra entre amigos, quiniela mundial 2026, predicciones mundial 2026, crear porra mundial gratis, liga porra amigos, pichichi mundial 2026"
    },
    "hero": {
      "srDescription": "Sabios: la app para crear tu porra del Mundial 2026 entre amigos. Predicciones de resultados, quiniela de grupos y ranking en vivo.",
      "badge": "Porra del Mundial 2026",
      "tagline": "Demuestra quién es el <span class=\"text-sabios-accent font-bold\">sabio</span> del fútbol.",
      "subtitle": "Crea tu peña, predice resultados y reta a tus amigos durante todo el Mundial.",
      "h1Keyword": "Porra del Mundial 2026",
      "seoIntro": "La porra del Mundial 2026 más fácil para jugar entre amigos: predice los resultados de los partidos, acierta los grupos y el Pichichi, y compite en una liga privada gratis. Crea tu porra del Mundial en segundos."
    },
    "miniFeatures": {
      "predict": "Predice",
      "compete": "Compite",
      "win": "Gana"
    },
    "cta": {
      "register": "Crear cuenta",
      "login": "Iniciar sesión",
      "disclaimer": "Pago único por liga PRO · Sin apuestas con dinero real"
    },
    "installIosOther": {
      "title": "Abre Sabios en Safari",
      "body": "En iPhone solo puedes instalar la app desde <strong>Safari</strong>. Copia la URL y pégala en Safari para continuar.",
      "copied": "✓ URL copiada",
      "copyBtn": "Copiar URL para Safari"
    },
    "installIosSafari": {
      "title": "Instala Sabios como app",
      "subtitle": "Detectamos iPhone con Safari · 3 toques",
      "step1Pre": "Pulsa el botón <strong>Compartir</strong>",
      "step1Post": "en la barra de Safari (abajo en iOS).",
      "step2": "Selecciona <strong>\"Añadir a pantalla de inicio\"</strong>.",
      "step3": "Ábrela desde el icono dorado en tu home — funciona como app real."
    },
    "installAndroid": {
      "title": "Instala Sabios como app",
      "subtitle": "Detectamos Android",
      "installBtn": "Instalar app",
      "installHint": "Un solo tap. Aparecerá en tu pantalla de inicio.",
      "step1Pre": "Pulsa los tres puntos",
      "step1Post": "arriba a la derecha en Chrome.",
      "step2": "Toca <strong>\"Añadir a pantalla principal\"</strong> o <strong>\"Instalar aplicación\"</strong>.",
      "step3": "Ábrela desde el icono — se abre en pantalla completa."
    },
    "installDesktop": {
      "title": "Para instalar como app",
      "body": "Abre esta URL en tu móvil (iPhone con Safari o Android con Chrome) y podrás añadir Sabios a tu pantalla de inicio en 3 toques.",
      "copied": "✓ URL copiada",
      "copyBtn": "Copiar URL"
    },
    "valueProps": {
      "create": {
        "title": "Crea tu peña",
        "body": "Una porra privada con tu peña. Comparte el código y se suman al instante."
      },
      "predictions": {
        "title": "Más de 100 predicciones",
        "body": "Marcadores, ganadores de grupo, Pichichi, Balón de Oro, marcador exacto de la final…"
      },
      "ranking": {
        "title": "Ranking en vivo",
        "body": "Cada gol cuenta. Sigue tu posición y el resto de sabios en tu liga."
      },
      "noGambling": {
        "title": "Sin dinero real en apuestas",
        "body": "Pagas una vez por la liga PRO (funciones extra). El premio lo decide tu peña."
      }
    },
    "tiers": {
      "label": "Tiers",
      "free": "5 miembros<br>2 ligas",
      "pro": "10 miembros<br>sin ads",
      "platinum": "Ilimitado<br>reglas custom"
    },
    "stats": {
      "createLeague": "Crear tu liga",
      "predictions": "Predicciones",
      "toStart": "Para empezar"
    },
    "howItWorks": {
      "heading": "Cómo funciona Sabios: tu porra del Mundial 2026 en 4 pasos",
      "intro": "Crear una porra entre amigos para el Mundial nunca fue tan fácil. Sigue estos pasos y empieza a competir hoy.",
      "step1": {
        "title": "Crea tu liga",
        "body": "Regístrate gratis y abre una liga privada en 30 segundos. Elige entre FREE, PRO o PLATINUM según el tamaño de tu grupo."
      },
      "step2": {
        "title": "Invita a tu peña",
        "body": "Comparte el código de invitación con tus amigos por WhatsApp, Telegram o donde quieras. Se unen en un toque."
      },
      "step3": {
        "title": "Haz tus predicciones",
        "body": "Predice marcadores exactos, ganadores de grupo, Pichichi, Balón de Oro y mucho más antes de cada partido del Mundial 2026."
      },
      "step4": {
        "title": "Sigue el ranking en vivo",
        "body": "Los puntos se calculan automáticamente con cada gol. Sigue tu posición en tiempo real y descubre quién es el verdadero sabio de tu peña."
      }
    },
    "predictions": {
      "heading": "Más de 100 predicciones del Mundial 2026",
      "intro": "Sabios no es una quiniela simple. Ofrecemos la porra más completa del Mundial con 16 categorías de pronóstico diferentes.",
      "exactScore": {
        "title": "Marcador exacto",
        "body": "Acierta el resultado exacto del partido. La predicción que más puntos da: 5 pts."
      },
      "matchWinner": {
        "title": "Ganador del partido",
        "body": "Predice quién gana o si empatan. Puntos seguros si conoces el fútbol: 2 pts."
      },
      "groupWinner": {
        "title": "Ganador del grupo",
        "body": "Elige qué selección terminará primera en cada uno de los 12 grupos del Mundial."
      },
      "champion": {
        "title": "Campeón del torneo",
        "body": "La apuesta reina: elige qué selección levantará la copa del Mundial 2026."
      },
      "topScorer": {
        "title": "Pichichi",
        "body": "Predice quién será el máximo goleador del Mundial 2026. Haaland, Mbappé, Vini Jr..."
      },
      "goldenBall": {
        "title": "Balón de Oro",
        "body": "El mejor jugador del torneo. No siempre coincide con el Pichichi."
      },
      "runnerUp": {
        "title": "Subcampeón",
        "body": "Adivina qué selección llegará a la final pero se quedará sin el título."
      },
      "finalScore": {
        "title": "Marcador de la final",
        "body": "Predice el resultado exacto de la gran final del Mundial. Máxima puntuación."
      },
      "more": "Y más: clasificados de octavos, cuartos, semifinales, tercer puesto, selección revelación, fase de grupos con más goles..."
    },
    "whySabios": {
      "heading": "¿Por qué elegir Sabios para tu porra del Mundial?",
      "intro": "Sabios es la app de porras del Mundial 2026 diseñada para grupos de amigos, peñas y compañeros de trabajo.",
      "noGambling": {
        "title": "Sin apuestas",
        "body": "No es una casa de apuestas. Es una porra entre amigos para el Mundial 2026. El premio lo decide tu peña: una cena, una camiseta o simplemente el honor."
      },
      "realtime": {
        "title": "Datos en tiempo real",
        "body": "Los resultados se actualizan automáticamente cada 5 minutos con datos oficiales. Los puntos y el ranking de tu liga se recalculan con cada gol."
      },
      "customRules": {
        "title": "Tu peña, tus reglas",
        "body": "Con la liga PLATINUM puedes personalizar las puntuaciones de cada tipo de predicción. Crea el sistema de puntos perfecto para tu grupo."
      },
      "freeForever": {
        "title": "Gratis para siempre",
        "body": "La liga FREE no caduca ni tiene límite de tiempo. Hasta 5 miembros y 2 ligas sin pagar nada. Ideal para probar Sabios con tu grupo más cercano."
      }
    },
    "internalLinks": {
      "heading": "Información del Mundial 2026",
      "groups": {
        "title": "Ver los grupos del Mundial 2026",
        "subtitle": "Las 48 selecciones clasificadas, repartidas en 12 grupos."
      },
      "calendar": {
        "title": "Consulta el calendario completo",
        "subtitle": "Fechas, horarios y sedes de los 104 partidos del Mundial."
      }
    },
    "faq": {
      "heading": "Preguntas frecuentes sobre la porra del Mundial 2026",
      "q1": {
        "question": "¿Qué es una porra del Mundial?",
        "answerPre": "Una porra del Mundial es un juego de predicciones entre amigos donde cada participante pronostica resultados de partidos, ganadores de grupo, el Pichichi y más. Con Sabios puedes crear tu porra del Mundial 2026 gratis y competir en ligas privadas con tu peña. Consulta los",
        "linkGroups": "grupos del Mundial 2026",
        "answerMid": "y el",
        "linkCalendar": "calendario completo",
        "answerPost": "."
      },
      "q2": {
        "question": "¿Cómo funciona Sabios?",
        "answer": "Creas una cuenta gratuita, abres una liga privada y compartes el código de invitación con tus amigos. Cada miembro hace sus predicciones antes de que empiece cada partido del Mundial 2026. Los puntos se calculan automáticamente y el ranking se actualiza en vivo con cada gol."
      },
      "q3": {
        "question": "¿Es gratis crear una porra entre amigos?",
        "answer": "Sí. La liga FREE permite hasta 5 miembros y 2 ligas sin coste alguno. Para grupos más grandes existen los planes PRO (10 miembros, 10 €) y Platinum (ilimitado, 15 €). Es un pago único por liga, no una suscripción."
      },
      "q4": {
        "question": "¿Cuántos tipos de predicciones hay?",
        "answer": "Sabios ofrece Más de 100 predicciones: marcadores de partidos, ganadores de grupo, clasificados de octavos a la final, Pichichi, Balón de Oro, marcador exacto de la final y más. No es solo una quiniela: es la porra más completa del Mundial 2026."
      },
      "q5": {
        "question": "¿Se apuesta dinero real?",
        "answer": "No. Sabios no es una casa de apuestas. Es una porra entre amigos para el Mundial 2026. El premio (si lo hay) lo decide tu peña: una cena, una camiseta, derechos de presumir... lo que queráis."
      }
    },
    "footer": {
      "version": "Sabios · v{{version}}",
      "about": "Sobre nosotros",
      "contact": "Contacto",
      "privacy": "Privacidad"
    }
  },
  "calendario": {
    "header": "Calendario Mundial 2026",
    "h1": "Calendario del Mundial 2026 — Fechas, Horarios y Partidos",
    "intro": {
      "p1": "El Mundial 2026 se disputara del <strong class=\"text-white\">11 de junio al 19 de julio</strong> en <strong class=\"text-white\">16 sedes</strong> repartidas entre Estados Unidos, Mexico y Canada. Con 48 selecciones y un total de <strong class=\"text-white\">104 partidos</strong>, sera la edicion mas grande de la historia de la Copa del Mundo.",
      "p2Before": "A continuacion encontraras el calendario oficial por fases, desde la jornada inaugural en el Estadio Azteca hasta la gran final en el MetLife Stadium de Nueva York/Nueva Jersey. Consulta tambien los",
      "p2Link": "grupos del Mundial 2026",
      "p2After": "con todas las selecciones clasificadas."
    },
    "phases": {
      "title": "Fases del torneo",
      "groupStage": {
        "name": "Fase de grupos",
        "dates": "11 junio – 27 junio 2026",
        "detail": "48 partidos en 12 grupos de 4 equipos. Los dos primeros y los 8 mejores terceros avanzan a la ronda de 32."
      },
      "roundOf32": {
        "name": "Ronda de 32 (Dieciseisavos)",
        "dates": "28 junio – 30 junio 2026",
        "detail": "16 partidos. Los 32 clasificados se enfrentan en eliminatorias directas."
      },
      "roundOf16": {
        "name": "Octavos de final",
        "dates": "1 julio – 2 julio 2026",
        "detail": "8 partidos eliminatorios. Los 16 supervivientes luchan por un puesto en cuartos."
      },
      "quarterFinals": {
        "name": "Cuartos de final",
        "dates": "4 – 5 julio 2026",
        "detail": "4 partidos. Las 8 mejores selecciones del mundo buscan las semifinales."
      },
      "semiFinals": {
        "name": "Semifinales",
        "dates": "8 – 9 julio 2026",
        "detail": "2 partidos en estadios de Estados Unidos. Los ganadores juegan la final."
      },
      "thirdPlace": {
        "name": "Partido por el tercer puesto",
        "dates": "18 julio 2026",
        "detail": "Los perdedores de semifinales compiten por la medalla de bronce."
      },
      "final": {
        "name": "Final",
        "dates": "19 julio 2026",
        "detail": "MetLife Stadium, East Rutherford (Nueva York/Nueva Jersey). La definicion del campeon del mundo."
      }
    },
    "venues": {
      "title": "Las 16 sedes del Mundial 2026"
    },
    "keyDates": {
      "title": "Fechas clave",
      "opening": {
        "label": "Partido inaugural",
        "date": "11 jun 2026"
      },
      "groupStageEnd": {
        "label": "Fin de fase de grupos",
        "date": "27 jun 2026"
      },
      "knockoutStart": {
        "label": "Inicio de eliminatorias",
        "date": "29 jun 2026"
      },
      "semiFinals": {
        "label": "Semifinales",
        "date": "8-9 jul 2026"
      },
      "thirdPlace": {
        "label": "Tercer puesto",
        "date": "18 jul 2026"
      },
      "final": {
        "label": "Final",
        "date": "19 jul 2026"
      }
    },
    "more": {
      "title": "Mas sobre el Mundial 2026",
      "groupsLink": "Grupos del Mundial 2026 — Equipos y clasificaciones",
      "homeLink": "Crea tu porra del Mundial 2026 gratis entre amigos"
    },
    "cta": {
      "title": "Predice todos los partidos con tu pena",
      "subtitle": "Crea tu porra gratis en Sabios, invita a tus amigos y compite prediciendo los 104 partidos del Mundial 2026. Ranking en vivo, más de 100 predicciones.",
      "button": "Crear cuenta gratis",
      "disclaimer": "Sin apuestas con dinero real · Pago unico solo para liga PRO"
    },
    "footer": {
      "tagline": "Sabios · Porra del Mundial 2026",
      "privacy": "Politica de privacidad"
    },
    "meta": {
      "title": "Calendario Mundial 2026 — Fechas, Horarios, Sedes y Partidos | Sabios",
      "description": "Calendario completo del Mundial 2026: fechas de fase de grupos, octavos, cuartos, semifinales y final. Las 16 sedes en USA, Mexico y Canada. Crea tu porra gratis en Sabios.",
      "keywords": "calendario mundial 2026, fechas mundial 2026, horarios mundial 2026, sedes mundial 2026, partidos mundial 2026, copa del mundo 2026, porra mundial"
    }
  },
  "grupos": {
    "header": "Grupos Mundial 2026",
    "h1": "Grupos del Mundial 2026 — Todos los equipos y clasificaciones",
    "groupLabel": "Grupo {{letter}}",
    "intro": {
      "p1": "La Copa Mundial de la FIFA 2026 marca un hito historico: por primera vez participan <strong class=\"text-white\">48 selecciones</strong> repartidas en <strong class=\"text-white\">12 grupos de 4 equipos</strong>. El torneo se celebra en tres paises — Estados Unidos, Mexico y Canada — del <strong class=\"text-white\">11 de junio al 19 de julio de 2026</strong>.",
      "p2": "Los dos primeros de cada grupo y los ocho mejores terceros avanzan a la ronda de 32, un formato ampliado que garantiza mas partidos y mas emociones desde la primera jornada. A continuacion puedes ver los 12 grupos con las selecciones que se esperan en cada uno, basados en el ranking FIFA y la clasificacion confirmada hasta la fecha.",
      "p3Before": "Consulta tambien el",
      "p3Link": "calendario completo del Mundial 2026",
      "p3After": "con fechas, horarios y sedes de cada fase."
    },
    "more": {
      "title": "Mas sobre el Mundial 2026",
      "calendarLink": "Calendario del Mundial 2026 — Fechas, horarios y sedes",
      "homeLink": "Crea tu porra del Mundial 2026 gratis entre amigos"
    },
    "cta": {
      "title": "Quieres hacer tu porra?",
      "subtitle": "Crea tu liga gratis en Sabios, invita a tu pena y predice los resultados de los 48 equipos del Mundial 2026. Ranking en vivo con cada gol.",
      "button": "Crear cuenta gratis",
      "disclaimer": "Sin apuestas con dinero real · Pago unico solo para liga PRO"
    },
    "footer": {
      "tagline": "Sabios · Porra del Mundial 2026",
      "privacy": "Politica de privacidad"
    },
    "meta": {
      "title": "Grupos del Mundial 2026 — Equipos, Sorteo y Clasificaciones | Sabios",
      "description": "Descubre los 12 grupos del Mundial 2026 con las 48 selecciones clasificadas. Consulta equipos, sorteo, clasificaciones y crea tu porra gratis en Sabios.",
      "keywords": "grupos mundial 2026, sorteo mundial 2026, equipos mundial 2026, clasificacion mundial 2026, copa del mundo 2026, porra mundial, quiniela mundial"
    },
    "teams": {
      "cze": "Chequia",
      "mex": "México",
      "rsa": "Sudáfrica",
      "kor": "Corea del Sur",
      "bih": "Bosnia y Herzegovina",
      "can": "Canadá",
      "qat": "Catar",
      "sui": "Suiza",
      "bra": "Brasil",
      "mar": "Marruecos",
      "hai": "Haití",
      "sco": "Escocia",
      "tur": "Turquía",
      "usa": "Estados Unidos",
      "par": "Paraguay",
      "aus": "Australia",
      "ger": "Alemania",
      "cuw": "Curazao",
      "civ": "Costa de Marfil",
      "ecu": "Ecuador",
      "swe": "Suecia",
      "ned": "Países Bajos",
      "jpn": "Japón",
      "tun": "Túnez",
      "bel": "Bélgica",
      "egy": "Egipto",
      "irn": "Irán",
      "nzl": "Nueva Zelanda",
      "esp": "España",
      "cpv": "Cabo Verde",
      "ksa": "Arabia Saudí",
      "uru": "Uruguay",
      "irq": "Irak",
      "fra": "Francia",
      "sen": "Senegal",
      "nor": "Noruega",
      "arg": "Argentina",
      "alg": "Argelia",
      "aut": "Austria",
      "jor": "Jordania",
      "cod": "R.D. Congo",
      "por": "Portugal",
      "uzb": "Uzbekistán",
      "col": "Colombia",
      "eng": "Inglaterra",
      "cro": "Croacia",
      "gha": "Ghana",
      "pan": "Panamá"
    }
  },
};
