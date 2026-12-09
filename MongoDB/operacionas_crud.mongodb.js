use("top7_db");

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
    "Los +2 y +4 se pueden acumular",
    "Las cartas del mismo número se pueden juntar y botar todas a la vez",
    "Cuando juegan 2 jugadores y uno tira cambio de sentido (reversa), funciona como salto de turno"
  ],
  "penalizacion_no_decir_uno": "Robar 2 cartas",
  "activo": true
});

use("top7_db");
db.reglas_personalizadas.insertOne({
  "_id": "Regla_desempate_1",
  "Descripcion": "En caso de cualquier tipo de empate todos los jugadores que empataron deben jugar cachipun y el mejor de tres es el ganador"
});


use("top7_db");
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

use("top7_db");
db.reglas_personalizadas.find();

use("top7_db");
db.reglas_personalizadas.find({
  "juego": "Pokémon TCG"
});

use("top7_db");
db.reglas_personalizadas.find({
  "expansiones_permitidas": "Obsidian Flames"
});

use("top7_db");
db.reglas_personalizadas.find({
  "jugadores.maximo": { "$gte": 4 }
});

use("top7_db");
db.reglas_personalizadas.updateOne(
  { "_id": "regla_casual_uno_01" },
  {
    "$push": {
      "reglas_personalizadas": "Regla del 7-0: Al jugar un 7 cambias tu mano con otro jugador"
    }
  }
);

use("top7_db");
db.reglas_personalizadas.updateOne(
  { "_id": "regla_torneo_catan_01" },
  {
    "$set": {
      "puntos_victoria_para_ganar": 12,
      "tiempo_maximo_turno_segundos": 120
    }
  }
);


use("top7_db");
db.reglas_personalizadas.deleteOne({
  "_id": "regla_casual_uno_01"
});

use("top7_db");
db.reglas_personalizadas.deleteMany({
  "activo": false
});
