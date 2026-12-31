const test = require("node:test");
const assert = require("node:assert/strict");
const Rangos = require("./rangos.js");
const P = require("./perfil.js");

const navegador = (rangos = []) => {
  const datos = new Map([["tetravial.rangos", JSON.stringify(rangos)]]);
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => { datos.set(k, v); }, removeItem: (k) => { datos.delete(k); } };
};
const ganar = (nav, puntos, extra = {}) => { Rangos.sumar(P.leer(nav).nombre, puntos, nav); P.anotar({ puntos, ...extra }, nav); };
/** Sube lo pendiente. @returns lo que queda en la nube */
const subir = (nav, nube) => {
  const nueva = P.fusionar(nube, P.prepararEnvio(nav), {});
  P.confirmar(nueva, nav);
  return nueva;
};
const puntos = (nav) => P.progreso(P.leer(nav)).puntos;

test("al crear el perfil, los puntos de ese nombre pasan a él", () => {
  const nav = navegador([["ana", 300], ["eva", 50]]);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: true }, nav);
  const nube = subir(nav, null);
  assert.deepEqual([nube.nombre, nube.puntos, puntos(nav), Rangos.de("Ana", nav).puntos], ["Ana", 300, 300, 300]);
  assert.equal(Rangos.de("Eva", nav).puntos, 50);
});

test("lo ganado en dos dispositivos se suma, no se pisa", () => {
  const movil = navegador(), pc = navegador();
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: true }, movil);
  let nube = subir(movil, null);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: false }, pc);
  nube = subir(pc, nube);
  ganar(movil, 100, { jugadas: 1, temas: { cine: { bien: 1, total: 2 } } });
  ganar(pc, 40, { jugadas: 1, ganadas: 1, temas: { cine: { bien: 1, total: 1 }, arte: { bien: 0, total: 1 } } });
  nube = subir(pc, subir(movil, nube));
  nube = subir(movil, nube);
  assert.deepEqual([nube.puntos, nube.jugadas, nube.ganadas, puntos(movil), puntos(pc)], [140, 2, 1, 140, 140]);
  assert.deepEqual(nube.temas, { cine: { bien: 2, total: 3 }, arte: { bien: 0, total: 1 } });
});

test("si se corta al guardar, el mismo envío no suma dos veces y no se pierde lo ganado entretanto", () => {
  const nav = navegador();
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: true }, nav);
  ganar(nav, 10);
  let nube = P.fusionar(null, P.prepararEnvio(nav), {}); // llega, pero no nos enteramos
  ganar(nav, 5);
  nube = subir(nav, nube);
  assert.deepEqual([nube.puntos, puntos(nav), P.faltaSubir(P.leer(nav))], [10, 15, true]);
  nube = subir(nav, nube);
  assert.deepEqual([nube.puntos, puntos(nav), P.faltaSubir(P.leer(nav))], [15, 15, false]);
});

test("el cambio de nombre llega al otro dispositivo sin perder puntos", () => {
  const movil = navegador(), pc = navegador([["anita", 7]]);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: true }, movil);
  ganar(movil, 20);
  let nube = subir(movil, null);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: false }, pc);
  nube = subir(pc, nube);
  P.renombrar("Anita", movil);
  nube = subir(movil, nube);
  nube = subir(pc, nube);
  assert.equal(nube.nombre, "Anita");
  assert.deepEqual([P.leer(pc).nombre, puntos(pc), Rangos.de("Anita", pc).puntos, Rangos.de("Ana", pc).puntos], ["Anita", 27, 27, 0]);
  nube = subir(pc, nube);
  assert.equal(nube.puntos, 27);
});

test("cambiar solo una mayúscula no duplica los puntos", () => {
  const nav = navegador([["ana", 30]]);
  P.abrir({ uid: "u", nombre: "ana", esNuevo: true }, nav);
  P.renombrar("Ana", nav);
  assert.deepEqual([P.leer(nav).nombre, puntos(nav)], ["Ana", 30]);
});

test("cerrar sesión quita los puntos de este navegador y volver a entrar no los duplica", () => {
  const nav = navegador([["ana", 30]]);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: true }, nav);
  let nube = subir(nav, null);
  P.cerrar(nav);
  assert.deepEqual([P.leer(nav), Rangos.de("Ana", nav).puntos], [null, 0]);
  P.abrir({ uid: "u", nombre: "Ana", esNuevo: false }, nav);
  nube = subir(nav, nube);
  assert.equal(puntos(nav), 30);
});

test("sin perfil, o con uno estropeado, se juega igual", () => {
  const nav = navegador();
  P.anotar({ puntos: 5 }, nav);
  nav.setItem("tetravial.perfil", "{mal");
  assert.deepEqual([P.leer(nav), P.es("Ana", nav)], [null, false]);
});

test("las preguntas vistas van y vuelven igual", () => {
  const lista = ["historia:4", "cine:0", "historia:12"];
  assert.deepEqual(P.agruparUsadas(lista), { historia: "4,12", cine: "0" });
  assert.deepEqual(P.desagruparUsadas(P.agruparUsadas(lista)).sort(), [...lista].sort());
  assert.deepEqual(P.desagruparUsadas({ cine: "1,x,<b>" }), ["cine:1"]);
});

test("todas las preguntas vistas caben en el perfil de la nube", () => {
  const MAXIMO_POR_TEMA = 2000; // el tope de reglas-firebase.json
  const TEMAS = require("./temas.js");
  for (const { id } of TEMAS) {
    require(`./preguntas/${id}.js`);
    const total = globalThis.BANCO[id].trim().split("\n").length;
    const { [id]: vistas } = P.agruparUsadas(Array.from({ length: total }, (_, i) => `${id}:${i}`));
    assert.ok(vistas.length <= MAXIMO_POR_TEMA, id);
  }
});
