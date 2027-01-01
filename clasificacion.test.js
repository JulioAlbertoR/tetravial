const test = require("node:test");
const assert = require("node:assert/strict");
const { TOPE, ordenar } = require("./clasificacion.js");
const reglas = require("./reglas-firebase.json");
const { nombreValido } = require("./propuestas.js");

test("ordena de más a menos puntos y quien empata comparte puesto", () => {
  const filas = ordenar({ a: { nombre: "Ana", puntos: 50 }, b: { nombre: "Zoe", puntos: 90 }, c: { nombre: "Ángel", puntos: 50 }, d: { nombre: "Leo", puntos: 10 } });
  assert.deepEqual(filas.map((f) => [f.puesto, f.nombre, f.puntos]), [[1, "Zoe", 90], [2, "Ana", 50], [2, "Ángel", 50], [4, "Leo", 10]]);
});

test("sin nadie, o con datos estropeados, no falla", () => {
  assert.deepEqual(ordenar(null), []);
  assert.deepEqual(ordenar({ a: null, b: { nombre: 3, puntos: 1 }, c: { nombre: "Mal", puntos: "9" }, d: { nombre: "Mal", puntos: -1 } }), []);
});

test("el juego no pide más filas de las que dejan leer las reglas", () => {
  assert.match(reglas.rules.clasificacion[".read"], new RegExp(`limitToLast <= ${TOPE}$`));
});

test("en un nombre público no caben insultos, enlaces, teléfonos ni signos raros", () => {
  for (const bueno of ["Ana", "El Búho 7", "María José"]) assert.ok(nombreValido(bueno), bueno);
  for (const malo of ["Gilipollas", "www.cosa.es", "600 123 123", "<b>yo</b>", "Ana\u202e"]) assert.ok(!nombreValido(malo), malo);
});
