const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("./rangos.js");

const almacenDe = (inicial) => {
  const datos = new Map(inicial === undefined ? [] : [["tetravial.rangos", inicial]]);
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => { datos.set(k, v); } };
};

test("hay 12 rangos con nombres distintos y cada uno pide más puntos que el anterior", () => {
  assert.equal(R.RANGOS.length, 12);
  assert.equal(new Set(R.RANGOS.map((r) => r.nombre)).size, 12);
  assert.ok(R.RANGOS.every((r, i) => i === 0 ? r.desde === 0 : r.desde > R.RANGOS[i - 1].desde));
});

test("el rango cambia justo al llegar a los puntos", () => {
  assert.deepEqual([0, 149, 150, 19999, 20000, 50000].map((p) => R.segunPuntos(p).numero), [1, 1, 2, 11, 12, 12]);
  assert.equal(R.segunPuntos(60).faltan, 90);
  assert.deepEqual([R.segunPuntos(20000).siguiente, R.segunPuntos(20000).faltan], [null, 0]);
});

test("los puntos se suman al nombre, sin distinguir mayúsculas ni espacios de más", () => {
  const almacen = almacenDe();
  assert.equal(R.sumar("Ana", 140, almacen).sube, false);
  const { sube, rango } = R.sumar(" ANA ", 10, almacen);
  assert.deepEqual([sube, rango.nombre], [true, "Aprendiz"]);
  assert.equal(R.de("Eva", almacen).puntos, 0);
});

const persona = { esMaquina: false };
const maquina = { esMaquina: true };

test("un acierto vale más cuanto más difícil, y el doble con rivales humanos", () => {
  const vale = (rivales) => [1, 2, 3].map((dificultad) => R.porAcierto({ dificultad, rivales }));
  assert.deepEqual(vale([maquina]), [5, 10, 15]);
  assert.deepEqual(vale([maquina, persona]), [10, 20, 30]);
  assert.deepEqual(vale([]), [5, 10, 15]);
});

test("ganar vale más en partidas largas, con más dificultad y contra personas", () => {
  const vale = (nivel, rivales) => [4, 7, 11].map((meta) => R.porGanar({ meta, nivel, rivales }));
  assert.deepEqual(vale(1, [maquina]), [50, 100, 200]);
  assert.deepEqual(vale(2, [maquina]), [75, 150, 300]);
  assert.deepEqual(vale(3, [persona]), [200, 400, 800]);
  assert.deepEqual(vale(3, []), [0, 0, 0]);
});

test("sin nombre propio no hay rango", () => {
  const almacen = almacenDe();
  assert.deepEqual(["Jugador 1", "Máquina 2", " "].map((n) => R.sumar(n, 50, almacen)), [null, null, null]);
});

test("un guardado estropeado o un nombre raro no rompen nada", () => {
  for (const malo of ["{", "null", "{\"a\":1}", "[[\"ana\",-5],[\"ana\",\"x\"],3]"]) assert.equal(R.de("Ana", almacenDe(malo)).puntos, 0);
  const almacen = almacenDe();
  R.sumar("__proto__", 100, almacen);
  assert.equal(R.de("__proto__", almacen).puntos, 100);
});

test("solo valen los rangos del 1 al 12", () => {
  assert.deepEqual([0, 1, 12, 13, 2.5, "3", undefined].map(R.esRango), [false, true, true, false, false, false, false]);
});
