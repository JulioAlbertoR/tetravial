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
