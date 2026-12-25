const test = require("node:test");
const assert = require("node:assert/strict");
const { crearMesa, ESPERA_AUSENTE_MS, ESPERA_DORMIDO_MS, MARGEN_MS } = require("./mesa.js");

/** Una sala en memoria con reloj de mentira: cada pausa adelanta la hora. */
function montar(presentes, asientos = [{ uid: "ana" }, { uid: "eva" }, { maquina: true }]) {
  let hora = 0;
  const reloj = { ahora: () => hora, pausa: (ms) => new Promise((r) => setImmediate(() => { hora += ms; r(); })) };
  let sala = { asientos: { ...asientos }, registro: {}, presencia: Object.fromEntries(presentes.map((u) => [u, true])) };
  const mesas = {};
  const avisar = () => Object.values(mesas).forEach((m) => m.actualizar(sala));
  const cambiar = (cambios) => { sala = { ...sala, ...cambios }; avisar(); };
  const rezagos = [];
  const sentar = (uid) => {
    mesas[uid] = crearMesa({
      uid, ...reloj, alRezagarse: (si) => rezagos.push(si),
      escribir: async (n, texto) => { if (sala.registro[n] === undefined) cambiar({ registro: { ...sala.registro, [n]: texto } }); },
    });
    mesas[uid].actualizar(sala);
    return mesas[uid];
  };
  return { sentar, cambiar, hora: () => hora, sala: () => sala, rezagos };
}
const nunca = () => new Promise(() => {});
const pide = (asiento, persona, maquina = "máquina", esMaquina = false) =>
  ({ asiento, esMaquina, persona: async () => persona, maquina: async () => maquina });

test("decide la persona del turno y todos reciben lo mismo", async () => {
  const s = montar(["ana", "eva"]);
  const [ana, eva] = [s.sentar("ana"), s.sentar("eva")];
  assert.deepEqual(await Promise.all([ana.decidir(pide(0, "A")), eva.decidir(pide(0, "no debería"))]), ["A", "A"]);
  assert.deepEqual(await Promise.all([ana.decidir(pide(1, "no debería")), eva.decidir(pide(1, "E"))]), ["E", "E"]);
  assert.ok(s.hora() < ESPERA_AUSENTE_MS);
});

test("la máquina la mueve un solo dispositivo", async () => {
  const s = montar(["ana", "eva"]);
  const [ana, eva] = [s.sentar("ana"), s.sentar("eva")];
  const recibidas = await Promise.all([ana.decidir(pide(2, "", "de Ana", true)), eva.decidir(pide(2, "", "de Eva", true))]);
  assert.deepEqual(recibidas, ["de Ana", "de Ana"]);
});

test("si alguien se desconecta, otro decide por él pasado un rato", async () => {
  const s = montar(["ana"]);
  assert.equal(await s.sentar("ana").decidir(pide(1, "")), "máquina");
  assert.ok(s.hora() >= ESPERA_AUSENTE_MS && s.hora() < ESPERA_AUSENTE_MS * 2);
});

test("quien está conectado pero no contesta también acaba perdiendo la decisión", async () => {
  const s = montar(["ana", "eva"]);
  const [ana, eva] = [s.sentar("ana"), s.sentar("eva")];
  const dormida = eva.decidir({ asiento: 1, esMaquina: false, persona: nunca, maquina: nunca });
  assert.deepEqual(await Promise.all([ana.decidir(pide(1, "")), dormida]), ["máquina", "máquina"]);
  assert.ok(s.hora() >= ESPERA_DORMIDO_MS);
});

test("con límite, quien está conectado y no decide pierde la jugada, aunque su móvil esté dormido", async () => {
  const s = montar(["ana", "eva"]);
  const [ana, eva] = [s.sentar("ana"), s.sentar("eva")];
  const limite = { ms: 30000, valor: [] };
  const dormida = eva.decidir({ asiento: 1, esMaquina: false, persona: nunca, maquina: nunca, limite });
  assert.deepEqual(await Promise.all([ana.decidir({ ...pide(1, ""), limite }), dormida]), [[], []]);
  assert.ok(s.hora() >= 30000 + MARGEN_MS && s.hora() < ESPERA_DORMIDO_MS / 2);
});

test("con límite, por quien se ha desconectado sigue jugando la máquina", async () => {
  const s = montar(["ana"]);
  assert.equal(await s.sentar("ana").decidir({ ...pide(1, ""), limite: { ms: 30000, valor: [] } }), "máquina");
});

test("si vuelve a tiempo, nadie decide por ella", async () => {
  const s = montar(["ana"]);
  const ana = s.sentar("ana");
  const espera = ana.decidir(pide(1, ""));
  while (s.hora() < ESPERA_AUSENTE_MS / 2) await new Promise(setImmediate);
  s.cambiar({ presencia: { ana: true, eva: true } });
  while (s.hora() < ESPERA_AUSENTE_MS * 2) await new Promise(setImmediate);
  assert.deepEqual(s.sala().registro, {});
  s.sentar("eva").decidir(pide(1, "Eva"));
  assert.equal(await espera, "Eva");
});

test("quien vuelve a entrar repasa todo deprisa y llega al mismo punto", async () => {
  const s = montar(["ana", "eva"]);
  s.cambiar({ registro: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i, `${i * 10}`])) });
  const ana = s.sentar("ana");
  const leidas = [];
  for (let i = 0; i < 6; i++) leidas.push(await ana.decidir({ asiento: 0, esMaquina: false, persona: nunca, maquina: nunca }));
  assert.deepEqual(leidas, [0, 10, 20, 30, 40, 50]);
  assert.deepEqual([s.rezagos[0], s.rezagos.at(-1)], [true, false]);
});

test("un fallo al escribir llega a la partida", async () => {
  const mesa = crearMesa({ uid: "ana", escribir: async () => { throw new Error("sin permiso"); } });
  mesa.actualizar({ asientos: { 0: { uid: "ana" } }, presencia: { ana: true } });
  await assert.rejects(mesa.decidir(pide(0, "A")), /sin permiso/);
});
