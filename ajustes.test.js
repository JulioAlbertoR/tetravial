const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Ajustes = require("./ajustes.js");

const cajon = (inicial = null) => {
  let texto = inicial;
  return { getItem: () => texto, setItem: (_, nuevo) => { texto = nuevo; } };
};

test("sin nada guardado, o con algo estropeado, sale lo de fábrica", () => {
  const roto = { getItem: () => { throw new Error("sin permiso"); } };
  for (const almacen of [cajon(), cajon("{mal"), cajon("7"), roto]) assert.deepEqual(Ajustes.leer(almacen), Ajustes.deFabrica());
});

test("lo que no se reconoce vuelve a lo de fábrica y lo demás se respeta", () => {
  const leidos = Ajustes.leer(cajon(JSON.stringify({ mesa: "madera", dados: "invisible", otro: 1 })));
  assert.deepEqual(leidos, { ...Ajustes.deFabrica(), mesa: "madera" });
});

test("cambiar un ajuste lo guarda, conserva los demás y avisa", () => {
  const almacen = cajon();
  const avisos = [];
  Ajustes.alCambiar(({ mesa, dados }) => avisos.push([mesa, dados]));
  Ajustes.cambiar({ mesa: "tapete-verde" }, almacen);
  Ajustes.cambiar({ dados: "rojo" }, almacen);
  assert.deepEqual(avisos, [["mantel-azul", "blanco"], ["tapete-verde", "blanco"], ["tapete-verde", "rojo"]]);
  assert.deepEqual(Ajustes.leer(almacen), Ajustes.actuales());
});

test("si no se puede guardar, el cambio vale igualmente", (t) => {
  t.mock.method(console, "warn", () => {});
  Ajustes.cambiar({ fichas: "parchis" }, { setItem: () => { throw new Error("lleno"); } });
  assert.equal(Ajustes.actuales().fichas, "parchis");
});

test("cada mesa, tablero y ficha tiene su estilo", () => {
  const estilo = fs.readFileSync(path.join(__dirname, "estilo.css"), "utf8");
  for (const clave of ["mesa", "tablero", "fichas"]) {
    for (const valor of Ajustes.OPCIONES[clave]) assert.ok(estilo.includes(`[data-${clave}=${valor}]`), `${clave}: ${valor}`);
  }
});
