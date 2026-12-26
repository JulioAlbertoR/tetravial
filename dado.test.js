const test = require("node:test");
const assert = require("node:assert/strict");
require("./dado.js");

const { girar, GIRO_CARA, NORMAL_CARA } = globalThis.Dado;

test("cada valor deja su cara mirando hacia arriba, gire lo que gire en el tablero", () => {
  for (const cara of [1, 2, 3, 4, 5, 6]) {
    for (const giro of [-35, 0, 20]) {
      const [x, y, z] = girar(NORMAL_CARA[cara], GIRO_CARA[cara], giro);
      assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && Math.abs(z - 1) < 1e-9, `cara ${cara}: ${[x, y, z]}`);
    }
  }
});

test("los contornos de las 26 piezas miran hacia fuera, para saber cuáles se ven", () => {
  const { PIEZAS } = globalThis.Dado;
  assert.equal(PIEZAS.length, 26);
  for (const { normal, vertices: [a, b, c] } of PIEZAS) {
    const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]));
    const fuera = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(fuera.reduce((t, n, i) => t + n * normal[i], 0) > 0);
    assert.ok(a.reduce((t, n, i) => t + n * normal[i], 0) > 0);
  }
});

test("cada cara se oscurece según la luz y los puntos siempre contrastan con el dado", () => {
  const { sombrear, coloresDePuntos, COLORES } = globalThis.Dado;
  assert.equal(sombrear("#ffffff", 1), "rgb(255 255 255)");
  const brillo = (texto) => texto.match(/\d+/g).reduce((t, n) => t + Number(n), 0);
  for (const color of Object.values(COLORES)) assert.ok(brillo(sombrear(color, 0)) < brillo(sombrear(color, 1)), color);
  assert.deepEqual(["blanco", "dorado", "rojo", "azul", "verde", "negro"].map((c) => coloresDePuntos(COLORES[c]).fondo === "#ffffff"),
    [false, false, true, true, true, true]);
});

test("un recorrido empieza y acaba en sus extremos y pasa por los puntos intermedios", () => {
  const { interpolar } = globalThis.Dado;
  const recorrido = [{ en: 0, valores: [0, 10], paso: "cae" }, { en: 0.4, valores: [4, 2] }, { en: 1, valores: [8, 0] }];
  assert.deepEqual(interpolar(recorrido, 0), [0, 10]);
  assert.deepEqual(interpolar(recorrido, 0.4), [4, 2]);
  assert.deepEqual(interpolar(recorrido, 1), [8, 0]);
});
