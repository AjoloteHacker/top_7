// Datos fieles extraídos de Scripts/pobla/poblar_tablas.sql y MongoDB/operacionas_crud.mongodb.js

window.TOP7_DATA = {};
window.TOP7_DATA.SUCURSALES = [
  {
    id: 1,
    nombre: "Top 7 Providencia",
    ciudad: "Santiago",
    region: "Región Metropolitana de Santiago",
    comuna: "Providencia",
    direccion: "Av. Providencia 1234",
    telefono: "+56 2 2345 6701",
    email: "providencia@top7.cl",
    horario: "10:30 - 20:30 hrs",
    destacado: "Casa matriz · Mesas de torneo TCG y biblioteca abierta",
    equipo: [
      { nombre: "Matías González", cargo: "Gerente de Sucursal" },
      { nombre: "Camila Muñoz", cargo: "Vendedor" },
      { nombre: "Felipe Contreras", cargo: "Cajero" },
      { nombre: "Valentina Silva", cargo: "Anfitrión de Eventos" }
    ]
  },
  {
    id: 2,
    nombre: "Top 7 Viña del Mar",
    ciudad: "Viña del Mar",
    region: "Región de Valparaíso",
    comuna: "Viña del Mar Centro",
    direccion: "Av. San Martín 520",
    telefono: "+56 32 276 5502",
    email: "vina@top7.cl",
    horario: "11:00 - 21:00 hrs",
    destacado: "Zona costa · Talleres de rol y noches familiares",
    equipo: [
      { nombre: "Sebastián Morales", cargo: "Gerente de Sucursal" },
      { nombre: "Javiera Fuentes", cargo: "Vendedor" },
      { nombre: "Nicolás Araya", cargo: "Encargado de Bodega" },
      { nombre: "Francisca Tapia", cargo: "Anfitrión de Eventos" }
    ]
  },
  {
    id: 3,
    nombre: "Top 7 Concepción",
    ciudad: "Concepción",
    region: "Región del Biobío",
    comuna: "Concepción Centro",
    direccion: "Barros Arana 780",
    telefono: "+56 41 291 8803",
    email: "concepcion@top7.cl",
    horario: "10:00 - 20:00 hrs",
    destacado: "Sede sur · Clasificatorios regionales y maratones",
    equipo: [
      { nombre: "Diego Sepúlveda", cargo: "Gerente de Sucursal" },
      { nombre: "Constanza Herrera", cargo: "Vendedor" },
      { nombre: "Tomás Vargas", cargo: "Cajero" },
      { nombre: "Antonia Cárdenas", cargo: "Encargado de Bodega" }
    ]
  }
];

window.TOP7_DATA.CATEGORIAS_PRODUCTO = [
  "Todas",
  "Juegos Estratégicos",
  "Juegos Familiares",
  "Juegos de Cartas",
  "Cartas Coleccionables",
  "Juegos de Rol",
  "Rompecabezas",
  "Accesorios"
];

window.TOP7_DATA.METODOS_PAGO = [
  "Webpay",
  "Tarjeta de Débito",
  "Tarjeta de Crédito",
  "Transferencia Bancaria",
  "Efectivo"
];

// Fórmula exacta de poblar_tablas.sql: MOD(s.id * 17 + p.id * 13, 40) + 2
function calcularStockInicial(productoId) {
  return {
    1: ((1 * 17 + productoId * 13) % 40) + 2,
    2: ((2 * 17 + productoId * 13) % 40) + 2,
    3: ((3 * 17 + productoId * 13) % 40) + 2
  };
}

window.TOP7_DATA.PRODUCTOS = [
  {
    id: 1,
    sku: "JM-EST-001",
    nombre: "Catan",
    precio: 54900,
    minJugadores: 3,
    maxJugadores: 4,
    descripcion: "Clásico de colonización y comercio de recursos.",
    editorial: "Devir Chile",
    marca: "Catan Studio",
    idioma: "Español",
    categoria: "Juegos Estratégicos",
    destacado: true
  },
  {
    id: 2,
    sku: "JM-FAM-002",
    nombre: "Ticket to Ride Europa",
    precio: 49900,
    minJugadores: 2,
    maxJugadores: 5,
    descripcion: "Conecta ciudades europeas construyendo rutas de tren.",
    editorial: "Asmodee Chile",
    marca: "Days of Wonder",
    idioma: "Español",
    categoria: "Juegos Familiares",
    destacado: true
  },
  {
    id: 3,
    sku: "JM-FAM-003",
    nombre: "Carcassonne",
    precio: 27900,
    minJugadores: 2,
    maxJugadores: 5,
    descripcion: "Colocación de losetas para construir un paisaje medieval.",
    editorial: "Devir Chile",
    marca: "Z-Man Games",
    idioma: "Español",
    categoria: "Juegos Familiares",
    destacado: false
  },
  {
    id: 4,
    sku: "JM-EST-004",
    nombre: "Pandemic",
    precio: 44900,
    minJugadores: 2,
    maxJugadores: 4,
    descripcion: "Juego cooperativo para detener cuatro enfermedades.",
    editorial: "Asmodee Chile",
    marca: "Z-Man Games",
    idioma: "Español",
    categoria: "Juegos Estratégicos",
    destacado: true
  },
  {
    id: 5,
    sku: "JM-FAM-005",
    nombre: "Dixit",
    precio: 36900,
    minJugadores: 3,
    maxJugadores: 6,
    descripcion: "Juego de imaginación con cartas ilustradas.",
    editorial: "Asmodee Chile",
    marca: "Libellud",
    idioma: "Español",
    categoria: "Juegos Familiares",
    destacado: true
  },
  {
    id: 6,
    sku: "JM-EST-006",
    nombre: "7 Wonders",
    precio: 39900,
    minJugadores: 3,
    maxJugadores: 7,
    descripcion: "Desarrollo de civilizaciones en tres eras.",
    editorial: "Asmodee Chile",
    marca: "Repos Production",
    idioma: "Español",
    categoria: "Juegos Estratégicos",
    destacado: false
  },
  {
    id: 7,
    sku: "TCG-MTG-007",
    nombre: "Mazo Commander Magic: The Gathering",
    precio: 24900,
    minJugadores: 2,
    maxJugadores: 4,
    descripcion: "Mazo preconstruido de 100 cartas.",
    editorial: "Wizards of the Coast Latam",
    marca: "Wizards of the Coast",
    idioma: "Español",
    categoria: "Cartas Coleccionables",
    destacado: true
  },
  {
    id: 8,
    sku: "TCG-MTG-008",
    nombre: "Sobre Draft Booster Magic (Inglés)",
    precio: 5900,
    minJugadores: 2,
    maxJugadores: 2,
    descripcion: "Sobre de 15 cartas para draft.",
    editorial: "Wizards of the Coast Latam",
    marca: "Wizards of the Coast",
    idioma: "Inglés",
    categoria: "Cartas Coleccionables",
    destacado: false
  },
  {
    id: 9,
    sku: "ROL-DND-009",
    nombre: "Starter Kit Dungeons & Dragons",
    precio: 29900,
    minJugadores: 3,
    maxJugadores: 6,
    descripcion: "Kit de inicio con aventura, dados y hojas de personaje.",
    editorial: "Wizards of the Coast Latam",
    marca: "Wizards of the Coast",
    idioma: "Español",
    categoria: "Juegos de Rol",
    destacado: true
  },
  {
    id: 10,
    sku: "ROL-DND-010",
    nombre: "Manual del Jugador D&D",
    precio: 39900,
    minJugadores: null,
    maxJugadores: null,
    descripcion: "Reglas básicas para crear personajes y jugar.",
    editorial: "Wizards of the Coast Latam",
    marca: "Wizards of the Coast",
    idioma: "Español",
    categoria: "Juegos de Rol",
    destacado: false
  },
  {
    id: 11,
    sku: "PUZ-RAV-011",
    nombre: "Rompecabezas Paisaje 1000 piezas",
    precio: 19900,
    minJugadores: 1,
    maxJugadores: 4,
    descripcion: "Puzzle de 1000 piezas con paisaje sureño.",
    editorial: "Ravensburger Chile",
    marca: "Ravensburger",
    idioma: "Español",
    categoria: "Rompecabezas",
    destacado: false
  },
  {
    id: 12,
    sku: "PUZ-RAV-012",
    nombre: "Rompecabezas Ciudad 2000 piezas",
    precio: 29900,
    minJugadores: 1,
    maxJugadores: 4,
    descripcion: "Puzzle de gran formato de 2000 piezas.",
    editorial: "Ravensburger Chile",
    marca: "Ravensburger",
    idioma: "Español",
    categoria: "Rompecabezas",
    destacado: false
  },
  {
    id: 13,
    sku: "JM-FAM-013",
    nombre: "Monopoly Clásico",
    precio: 29900,
    minJugadores: 2,
    maxJugadores: 6,
    descripcion: "Compra, vende e intercambia propiedades.",
    editorial: "Hasbro Chile",
    marca: "Hasbro",
    idioma: "Español",
    categoria: "Juegos Familiares",
    destacado: false
  },
  {
    id: 14,
    sku: "CAR-UNO-014",
    nombre: "UNO",
    precio: 7900,
    minJugadores: 2,
    maxJugadores: 10,
    descripcion: "Clásico de cartas de colores y números.",
    editorial: "Hasbro Chile",
    marca: "Hasbro",
    idioma: "Español",
    categoria: "Juegos de Cartas",
    destacado: false
  },
  {
    id: 15,
    sku: "JM-FAM-015",
    nombre: "Jenga",
    precio: 14900,
    minJugadores: 2,
    maxJugadores: 8,
    descripcion: "Torre de bloques de madera de equilibrio.",
    editorial: "Hasbro Chile",
    marca: "Hasbro",
    idioma: "Español",
    categoria: "Juegos Familiares",
    destacado: false
  },
  {
    id: 16,
    sku: "ACC-FUN-016",
    nombre: "Fundas Protectoras 100 un.",
    precio: 4900,
    minJugadores: null,
    maxJugadores: null,
    descripcion: "Fundas estándar para proteger cartas.",
    editorial: "Ediciones MyL",
    marca: "Mitos y Leyendas",
    idioma: "Español",
    categoria: "Accesorios",
    destacado: false
  },
  {
    id: 17,
    sku: "ACC-DAD-017",
    nombre: "Set de Dados Poliédricos 7 piezas",
    precio: 6900,
    minJugadores: null,
    maxJugadores: null,
    descripcion: "Set completo de dados para juegos de rol.",
    editorial: "Wizards of the Coast Latam",
    marca: "Wizards of the Coast",
    idioma: "Español",
    categoria: "Accesorios",
    destacado: false
  },
  {
    id: 18,
    sku: "ACC-TAP-018",
    nombre: "Tapete de Juego Neopreno",
    precio: 14900,
    minJugadores: null,
    maxJugadores: null,
    descripcion: "Tapete antideslizante para cartas.",
    editorial: "Ediciones MyL",
    marca: "Mitos y Leyendas",
    idioma: "Español",
    categoria: "Accesorios",
    destacado: false
  },
  {
    id: 19,
    sku: "TCG-MYL-019",
    nombre: "Mazo Inicial Mitos y Leyendas",
    precio: 9900,
    minJugadores: 2,
    maxJugadores: 2,
    descripcion: "Mazo de inicio del TCG chileno Mitos y Leyendas.",
    editorial: "Ediciones MyL",
    marca: "Mitos y Leyendas",
    idioma: "Español",
    categoria: "Cartas Coleccionables",
    destacado: true
  },
  {
    id: 20,
    sku: "CAR-EXP-020",
    nombre: "Exploding Kittens",
    precio: 19900,
    minJugadores: 2,
    maxJugadores: 5,
    descripcion: "Juego de cartas de riesgo con gatos explosivos.",
    editorial: "Devir Chile",
    marca: "Exploding Kittens",
    idioma: "Español",
    categoria: "Juegos de Cartas",
    destacado: true
  }
].map((p) => ({
  ...p,
  stockMinimo: 5,
  stockPorSucursal: calcularStockInicial(p.id)
}));

window.TOP7_DATA.EVENTOS = [
  {
    id: 1,
    nombre: "Magic Draft Providencia",
    categoria: "Torneo",
    sucursalId: 1,
    sucursalNombre: "Top 7 Providencia",
    fecha: "18 Sep 2026",
    horario: "19:00 - 23:00",
    cupoMaximo: 16,
    inscritos: 8,
    descripcion: "Draft de 8 rondas con sobres incluidos en sede Providencia."
  },
  {
    id: 2,
    nombre: "Clasificatorio MyL Concepción",
    categoria: "Torneo",
    sucursalId: 3,
    sucursalNombre: "Top 7 Concepción",
    fecha: "26 Sep 2026",
    horario: "15:00 - 20:00",
    cupoMaximo: 24,
    inscritos: 10,
    descripcion: "Torneo clasificatorio regional de Mitos y Leyendas formato libre."
  },
  {
    id: 3,
    nombre: "Noche de Juegos Providencia",
    categoria: "Noche de Juegos",
    sucursalId: 1,
    sucursalNombre: "Top 7 Providencia",
    fecha: "02 Oct 2026",
    horario: "19:00 - 23:00",
    cupoMaximo: 30,
    inscritos: 12,
    descripcion: "Noche abierta a la comunidad con biblioteca de juegos y anfitrión."
  },
  {
    id: 9,
    nombre: "Noche de Juegos Viña",
    categoria: "Noche de Juegos",
    sucursalId: 2,
    sucursalNombre: "Top 7 Viña del Mar",
    fecha: "02 Oct 2026",
    horario: "19:00 - 23:00",
    cupoMaximo: 30,
    inscritos: 7,
    descripcion: "Noche abierta con mesas listas y anfitrión en Viña del Mar."
  },
  {
    id: 10,
    nombre: "Noche de Juegos Concepción",
    categoria: "Noche de Juegos",
    sucursalId: 3,
    sucursalNombre: "Top 7 Concepción",
    fecha: "02 Oct 2026",
    horario: "19:00 - 23:00",
    cupoMaximo: 30,
    inscritos: 6,
    descripcion: "Encuentro comunitario para probar títulos nuevos y clásicos."
  },
  {
    id: 4,
    nombre: "Primera Aventura D&D Viña",
    categoria: "Taller",
    sucursalId: 2,
    sucursalNombre: "Top 7 Viña del Mar",
    fecha: "10 Oct 2026",
    horario: "11:00 - 14:00",
    cupoMaximo: 8,
    inscritos: 6,
    descripcion: "Primera aventura guiada para nuevos jugadores de rol."
  },
  {
    id: 5,
    nombre: "Maratón Catan Concepción",
    categoria: "Torneo",
    sucursalId: 3,
    sucursalNombre: "Top 7 Concepción",
    fecha: "24 Oct 2026",
    horario: "15:00 - 21:00",
    cupoMaximo: 12,
    inscritos: 7,
    descripcion: "Torneo por mesas con puntaje acumulado."
  },
  {
    id: 6,
    nombre: "Presentación de Novedades Santiago",
    categoria: "Lanzamiento",
    sucursalId: 1,
    sucursalNombre: "Top 7 Providencia",
    fecha: "30 Oct 2026",
    horario: "18:00 - 21:00",
    cupoMaximo: 40,
    inscritos: 15,
    descripcion: "Lanzamiento de la temporada de verano con preventa y demos."
  },
  {
    id: 7,
    nombre: "Aprende a Jugar Viña",
    categoria: "Taller",
    sucursalId: 2,
    sucursalNombre: "Top 7 Viña del Mar",
    fecha: "07 Nov 2026",
    horario: "11:00 - 14:00",
    cupoMaximo: 15,
    inscritos: 5,
    descripcion: "Explicación y partidas guiadas de juegos para principiantes."
  },
  {
    id: 8,
    nombre: "Tarde Familiar Concepción",
    categoria: "Noche de Juegos",
    sucursalId: 3,
    sucursalNombre: "Top 7 Concepción",
    fecha: "14 Nov 2026",
    horario: "15:00 - 19:00",
    cupoMaximo: 20,
    inscritos: 9,
    descripcion: "Juegos para toda la familia con premios para niños."
  }
];

window.TOP7_DATA.REGLAS_COMUNIDAD = [
  {
    id: "regla_torneo_catan_01",
    juego: "Catan",
    tipo: "Torneo Clasificatorio Top 7",
    jugadores: "3 a 4 jugadores",
    puntos: [
      "Victoria a 12 puntos y máximo 120 segundos por turno.",
      "Tablero variable aleatorio con regla de Ladrón Amistoso (no bloquea a jugadores con 2 PV).",
      "Comercio marítimo habilitado; prohibido regalar recursos."
    ]
  },
  {
    id: "regla_tcg_pokemon_01",
    juego: "Pokémon TCG (Limitado)",
    tipo: "Torneo Competitivo",
    jugadores: "2 jugadores",
    puntos: [
      "Rondas de 50 minutos al mejor de 3 partidas.",
      "Mazo exacto de 60 cartas y máximo 4 copias por nombre (excepto energías básicas).",
      "Expansión permitida: Dominio Delta · 6 cartas de premio."
    ]
  },
  {
    id: "regla_tcg_pokemon_02",
    juego: "Pokémon TCG (Expandido)",
    tipo: "Torneo Competitivo",
    jugadores: "2 jugadores",
    puntos: [
      "Permite expansiones desde Black & White en adelante, incluyendo cartas ACE SPEC (máx. 1) y Pokémon V, EX y GX.",
      "Cartas restringidas: Archeops (Noble Victories), Chip-Chip Ice Axe y Forest of Giant Plants."
    ]
  },
  {
    id: "regla_casual_uno_01",
    juego: "UNO (Mesas Casuales)",
    tipo: "Partida Casual en Tienda",
    jugadores: "2 a 10 jugadores",
    puntos: [
      "Los +2 y +4 se pueden acumular y se pueden juntar cartas del mismo número.",
      "Regla del 7-0: al jugar un 7 intercambias tu mano con otro jugador.",
      "En duelos de 2 personas, Reversa funciona como salto de turno."
    ]
  }
];

window.TOP7_DATA.RESENAS_INICIALES = [
  {
    id: 1,
    titulo: "Excelente Catan",
    mensaje: "Llegó en perfecto estado y la edición en español es muy buena. Ideal para jugar en familia.",
    tipo: "Producto",
    autor: "Ignacio Salazar"
  },
  {
    id: 2,
    titulo: "Gran atención",
    mensaje: "El vendedor me recomendó un juego perfecto para mi grupo. Muy amable y paciente.",
    tipo: "Atención al cliente",
    autor: "María José Bravo"
  },
  {
    id: 3,
    titulo: "Torneo muy bien organizado",
    mensaje: "Las rondas partieron a la hora y el anfitrión resolvió todas las dudas de reglas.",
    tipo: "Evento",
    autor: "Cristóbal Espinoza"
  },
  {
    id: 4,
    titulo: "Local acogedor",
    mensaje: "Buen espacio para jugar, mesas cómodas y un catálogo amplio. Volveré pronto.",
    tipo: "Sucursal",
    autor: "Daniela Gutiérrez"
  },
  {
    id: 5,
    titulo: "Taller de D&D genial",
    mensaje: "Nunca había jugado rol y el taller me ayudó a entender todo en una tarde.",
    tipo: "Evento",
    autor: "Paula Campos"
  },
  {
    id: 6,
    titulo: "Buena sucursal en Concepción",
    mensaje: "Mucha variedad y precios competitivos. Recomendada para ir con amigos.",
    tipo: "Sucursal",
    autor: "Gabriel Escobar"
  },
  {
    id: 7,
    titulo: "Pandemic cooperativo",
    mensaje: "Perfecto para jugar en pareja o con amigos sin competir. Muy entretenido.",
    tipo: "Producto",
    autor: "Catalina Valdés"
  },
  {
    id: 8,
    titulo: "Noche de juegos",
    mensaje: "Muy buen ambiente, conocí gente nueva y probé juegos que no conocía.",
    tipo: "Evento",
    autor: "Benjamín Pizarro"
  }
];
