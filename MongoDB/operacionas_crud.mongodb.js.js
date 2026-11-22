use("top7_db");


// ============================================================================
// 1. CREATE (Crear / Insertar documentos JSON en la colección)
// ============================================================================

// 1.1 Insertar un documento individual (insertOne) - Ejemplo "Uno" de preguntas.md
db.reglas_personalizadas.insertOne({
  "_id": "regla_casual_uno_01",
  "juego": "Uno",
  "categoria": "Juego de Cartas Familiar",
  "tipo_evento": "Partida Casual en Tienda",
  "autor_regla": "Comunidad Top 7",
  "jugadores": {
    "minimo": 2,
    "maximo": 10
  },
  "reglas_personalizadas": [
    "Los +2 y +4 se pueden acumular (stacking)",
    "Las cartas del mismo número se pueden juntar y botar todas a la vez",
    "Cuando juegan 2 jugadores y uno tira cambio de sentido (reversa), funciona como salto de turno"
  ],
  "penalizacion_no_decir_uno": "Robar 2 cartas",
  "activo": true
});

// 1.2 Insertar múltiples documentos con estructuras variables (insertMany)
db.reglas_personalizadas.insertMany([
  {
    "_id": "regla_tcg_pokemon_01",
    "juego": "Pokémon TCG",
    "categoria": "TCG",
    "tipo_evento": "Torneo Competitivo",
    "formato": "Limitado",
    "jugadores": {
      "minimo": 2,
      "maximo": 2
    },
    "duracion_ronda_minutos": 50,
    "mejor_de": 3,
    "expansiones_permitidas": [
      "Dominio Delta"
    ],
    "expansiones_prohibidas": [
      "Obsidian Flames"
    ],
    "reglas_especiales": [
      "Mazo exacto de 60 cartas",
      "Máximo 4 copias por carta con el mismo nombre (excepto energías básicas)",
      "6 cartas de premio por partida"
    ],
    "activo": true
  },
  {
    "_id": "regla_tcg_pokemon_02",
    "juego": "Pokémon TCG",
    "categoria": "TCG",
    "tipo_evento": "Torneo Competitivo",
    "formato": "Expandido",
    "jugadores": {
      "minimo": 2,
      "maximo": 2
    },
    "duracion_ronda_minutos": 50,
    "mejor_de": 3,
    "expansiones_permitidas": [
      "Dominio Delta",
      "Obsidian Flames",
      "Black & White en adelante"
    ],
    "cartas_baneadas": [
      "Archeops (Noble Victories)",
      "Chip-Chip Ice Axe",
      "Forest of Giant Plants"
    ],
    "reglas_especiales": [
      "Se permite el uso de cartas ACE SPEC (máximo 1 por mazo)",
      "Se permite el uso de Pokémon V, EX y GX"
    ],
    "activo": true
  },
  {
    "_id": "regla_torneo_catan_01",
    "juego": "Catan",
    "categoria": "Estrategia / Eurogame",
    "tipo_evento": "Torneo Clasificatorio Top 7",
    "jugadores": {
      "minimo": 3,
      "maximo": 4
    },
    "puntos_victoria_para_ganar": 10,
    "tiempo_maximo_turno_segundos": 90,
    "configuracion_mapa": {
      "tipo_tablero": "Variable aleatorio",
      "ladron_amistoso": true,
      "descripcion_ladron": "El ladrón no puede moverse al terreno de un jugador con solo 2 puntos de victoria"
    },
    "reglas_comercio": {
      "comercio_maritimo": true,
      "prohibido_regalar_recursos": true
    },
    "activo": true
  }
]);

// 1.3 PLANTILLA BASE PARA CREAR NUEVAS REGLAS PERSONALIZADAS
/*
db.reglas_personalizadas.insertOne({
  "_id": "regla_categoria_nombrejuego_01",   // Identificador único (o bórralo para que MongoDB genere un ObjectId automático)
  "juego": "Nombre del Juego",               // Ej: "Magic: The Gathering", "Carcassonne", "Yu-Gi-Oh!"
  "categoria": "Categoría del Juego",        // Ej: "TCG", "Estrategia / Eurogame", "Party Game", "Rol"
  "tipo_evento": "Tipo de Evento",           // Ej: "Torneo Competitivo", "Partida Casual en Tienda", "Liga Mensual"
  "formato": "Nombre del Formato (Opcional)",// Ej: "Estándar", "Commander", "Expandido"
  "autor_regla": "Autor o Comunidad",        // Ej: "Comunidad Top 7", "Juez Oficial"
  "jugadores": {
    "minimo": 2,
    "maximo": 4
  },
  "duracion_ronda_minutos": 45,              // (Opcional) Tiempo límite por ronda
  "reglas_personalizadas": [                 // Lista de reglas o modificaciones
    "Descripción de la regla personalizada 1",
    "Descripción de la regla personalizada 2"
  ],
  "elementos_prohibidos_o_baneados": [       // (Opcional) Cartas, expansiones o piezas prohibidas
    "Elemento prohibido 1"
  ],
  "configuracion_adicional": {               // (Opcional) Subdocumento para reglas específicas del juego
    "puntos_para_ganar": 10,
    "empate_permitido": false
  },
  "activo": true                             // true = regla vigente | false = regla inactiva
});
*/


// ============================================================================
// 2. READ (Leer / Consultar documentos)
// ============================================================================

// 2.1 Obtener todas las reglas registradas en la colección
db.reglas_personalizadas.find();

// 2.2 Buscar las reglas de un juego específico ("Pokémon TCG")
db.reglas_personalizadas.find({
  "juego": "Pokémon TCG"
});

// 2.3 Buscar en qué formatos está permitida la expansión "Obsidian Flames"
db.reglas_personalizadas.find({
  "expansiones_permitidas": "Obsidian Flames"
});

// 2.4 Buscar juegos que permitan 4 o más jugadores máximos ($gte = mayor o igual)
db.reglas_personalizadas.find({
  "jugadores.maximo": { "$gte": 4 }
});


// ============================================================================
// 3. UPDATE (Actualizar / Modificar documentos existentes)
// ============================================================================

// 3.1 Agregar una nueva regla personalizada al juego "Uno" usando $push (agregar a un arreglo)
db.reglas_personalizadas.updateOne(
  { "_id": "regla_casual_uno_01" },
  {
    "$push": {
      "reglas_personalizadas": "Regla del 7-0: Al jugar un 7 cambias tu mano con otro jugador"
    }
  }
);

// 3.2 Modificar un atributo existente ($set): cambiar los puntos para ganar en Catan de 10 a 12
db.reglas_personalizadas.updateOne(
  { "_id": "regla_torneo_catan_01" },
  {
    "$set": {
      "puntos_victoria_para_ganar": 12,
      "tiempo_maximo_turno_segundos": 120
    }
  }
);


// ============================================================================
// 4. DELETE (Eliminar documentos)
// ============================================================================

// 4.1 Eliminar una regla específica por su identificador (deleteOne)
db.reglas_personalizadas.deleteOne({
  "_id": "regla_casual_uno_01"
});

// 4.2 Eliminar todas las reglas que estén desactivadas (deleteMany)
db.reglas_personalizadas.deleteMany({
  "activo": false
});
