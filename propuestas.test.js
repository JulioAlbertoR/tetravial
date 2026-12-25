const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const TEMAS = require("./temas.js");
const P = require("./propuestas.js");
const { leerPreguntas } = require("./logica.js");

const ids = TEMAS.map((t) => t.id);
const buena = { tema: "cine", dificultad: "2", texto: " qué actor  hizo de Neo en «Matrix»", correcta: "Keanu Reeves", malas: ["Tom Hanks", "Matt Damon", "Will Smith"] };
const problema = (cambios, existentes) => P.problema(P.ordenar({ ...buena, ...cambios }), ids, existentes);

test("ordena los espacios y pone los signos de interrogación", () => {
  assert.equal(P.ordenar(buena).texto, "¿qué actor hizo de Neo en «Matrix»?");
  assert.equal(problema({}), null);
});

test("escribir y leer una propuesta la deja igual", () => {
  const ordenada = P.ordenar(buena);
  assert.deepEqual(P.leer(P.escribir(ordenada)), ordenada);
});

test("frena lo que no cumple las normas", () => {
  const casos = {
    "sin tema": { tema: "" }, "tema inventado": { tema: "__proto__" }, "sin dificultad": { dificultad: "9" },
    "respuesta vacía": { correcta: "  " }, "faltan falsas": { malas: ["a", "b"] }, "corta": { texto: "¿Eh?" },
    "larga": { texto: "a b ".repeat(60) }, "respuestas iguales": { malas: ["KEANU  reeves", "b", "c"] },
    "enlace": { texto: "¿Has visto www.ejemplo.com alguna vez?" }, "correo": { correcta: "ana@ejemplo.org" },
    "teléfono": { correcta: "612 345 678" }, "insulto": { correcta: "Un CABRÓN" }, "gritos": { texto: "¿QUIÉN ES EL MEJOR JUGADOR DE TODOS?" },
    "letras repetidas": { correcta: "jaaaaaaaa" }, "separador": { correcta: "a|b" }, "código": { correcta: "${alert(1)}" }, "etiqueta": { correcta: "<b>x</b>" },
  };
  for (const [nombre, cambios] of Object.entries(casos)) assert.equal(typeof problema(cambios), "string", nombre);
});

test("frena las repetidas aunque cambien tildes o signos", () => {
  assert.match(problema({}, ["¿Que actor hizo de Neo en Matrix?"]), /ya está/);
  assert.equal(problema({}, ["¿Quién dirigió «Metrópolis»?"]), null);
});

test("no molesta a respuestas normales: números, años y siglas", () => {
  for (const correcta of ["1492", "300.000 km/s", "H2O", "E. T.", "+", "3,14"]) assert.equal(problema({ correcta }), null, correcta);
});

test("todas las preguntas del juego cumplen las normas de contenido", () => {
  for (const id of ids) {
    require(`./preguntas/${id}.js`);
    for (const p of leerPreguntas(globalThis.BANCO[id])) {
      assert.equal(P.problema(P.ordenar({ ...p, tema: id }), ids), null, p.texto);
    }
  }
});

test("las preguntas de la gente se suman al banco y cumplen las normas", () => {
  const BANCO = Object.fromEntries(ids.map((id) => [id, "\n1|base|a|b|c|d\n"]));
  vm.runInNewContext(fs.readFileSync(`${__dirname}/preguntas/comunidad.js`, "utf8"), { BANCO });
  for (const id of ids) {
    for (const p of leerPreguntas(BANCO[id]).slice(1)) assert.equal(P.problema(P.ordenar({ ...p, tema: id }), ids), null, p.texto);
  }
});
