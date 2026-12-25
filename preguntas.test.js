const test = require("node:test");
const assert = require("node:assert/strict");
const TEMAS = require("./temas.js");
const { leerPreguntas } = require("./logica.js");

for (const { id, nombre } of TEMAS) {
  require(`./preguntas/${id}.js`);
  const preguntas = leerPreguntas(globalThis.BANCO[id]);

  test(`${nombre}: 100 preguntas o más y suficientes de cada dificultad`, () => {
    assert.ok(preguntas.length >= 100);
    for (const d of [1, 2, 3, 4]) {
      assert.ok(preguntas.filter((p) => p.dificultad === d).length >= 20, `pocas de dificultad ${d}`);
    }
  });

  test(`${nombre}: sin respuestas ni enunciados repetidos`, () => {
    for (const p of preguntas) {
      assert.equal(new Set([p.correcta, ...p.malas].map((r) => r.toLowerCase())).size, 4, p.texto);
    }
    assert.equal(new Set(preguntas.map((p) => p.texto)).size, preguntas.length);
  });
}
