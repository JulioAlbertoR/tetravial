const test = require("node:test");
const assert = require("node:assert/strict");
const TEMAS = require("./temas.js");
const L = require("./logica.js");

const ids = TEMAS.map((t) => t.id);
const nueva = (meta = 4) => L.crearPartida({
  meta,
  jugadores: [{ nombre: "Ana", nivel: 1 }, { nombre: "Bot", esMaquina: true, nivel: 2 }],
});
/** Copia de la partida con cambios en un jugador. */
const con = (partida, i, cambios) => ({
  ...partida, jugadores: partida.jugadores.map((j, n) => (n === i ? { ...j, ...cambios } : j)),
});

test("el tablero tiene 48 casillas, 4 esquinas y los 11 temas en cada lado", () => {
  const tablero = L.crearTablero(ids);
  assert.equal(tablero.length, 48);
  assert.deepEqual([0, 12, 24, 36].map((i) => tablero[i].tipo), ["comodin", "robo", "ayuda", "doble"]);
  for (const lado of [0, 12, 24, 36]) {
    const temas = tablero.slice(lado + 1, lado + 12).map((c) => c.tema);
    assert.deepEqual([...temas].sort(), [...ids].sort());
  }
});

test("con dos dados solo se puede mover la suma, en ambos sentidos", () => {
  assert.deepEqual(L.destinos(0, [2, 5]).map((d) => d.casilla), [7, 41]);
  assert.deepEqual(L.destinos(10, [3, 3]).map((d) => d.casilla), [16, 4]);
});

test("con un dado solo se puede mover ese dado, en ambos sentidos", () => {
  assert.deepEqual(L.destinos(0, [4]).map((d) => d.casilla), [4, 44]);
});

test("solo hay dobles con dos dados iguales", () => {
  assert.deepEqual([[3, 3], [3, 4], [3]].map((d) => L.sonDobles(d)), [true, false, false]);
});

test("el recorrido pasa casilla a casilla y da la vuelta al tablero", () => {
  assert.deepEqual(L.recorrido(46, { pasos: 4, sentido: 1 }), [47, 0, 1, 2]);
  assert.deepEqual(L.recorrido(1, { pasos: 3, sentido: -1 }), [0, 47, 46]);
});

test("en el sorteo gana el número más alto y, si hay empate, siguen solo los empatados", () => {
  const tiradas = (...valores) => valores.map((valor, indice) => ({ indice, valor }));
  assert.deepEqual(L.masAltos(tiradas(2, 6, 3)), [1]);
  assert.deepEqual(L.masAltos(tiradas(5, 1, 5, 4)), [0, 2]);
  assert.deepEqual(L.masAltos([{ indice: 0, valor: 1 }, { indice: 2, valor: 4 }]), [2]);
});

test("acertar da la ficha del tema, una sola vez, sin tocar la partida original", () => {
  const antes = nueva();
  const { partida, ganadas } = L.anotar(antes, { acierto: true, tipo: "tema", tema: "musica" });
  assert.deepEqual(ganadas, ["musica"]);
  assert.deepEqual(partida.jugadores[0].fichas, ["musica"]);
  assert.deepEqual(antes.jugadores[0].fichas, []);
  assert.deepEqual(L.anotar(partida, { acierto: true, tipo: "tema", tema: "musica" }).ganadas, []);
});

test("fallar no da nada", () => {
  const { partida, ganadas } = L.anotar(nueva(), { acierto: false, tipo: "doble", tema: "musica" });
  assert.deepEqual(ganadas, []);
  assert.deepEqual(partida.jugadores[0].fichas, []);
});

test("la casilla doble da dos fichas distintas", () => {
  const { partida } = L.anotar(nueva(), { acierto: true, tipo: "doble", tema: "musica" }, ids, () => 0);
  assert.equal(new Set(partida.jugadores[0].fichas).size, 2);
});

test("robar pasa la ficha del rival al jugador", () => {
  const antes = con(nueva(), 1, { fichas: ["cine", "arte"] });
  assert.deepEqual(L.robables(antes), [{ tema: "cine", victima: 1 }, { tema: "arte", victima: 1 }]);
  const { partida } = L.anotar(antes, { acierto: true, tipo: "robo", tema: "cine", victima: 1 });
  assert.deepEqual(partida.jugadores.map((j) => j.fichas), [["cine"], ["arte"]]);
});

test("no se puede robar lo que ya tienes", () => {
  const repetida = con(con(nueva(), 0, { fichas: ["cine"] }), 1, { fichas: ["cine"] });
  assert.deepEqual(L.robables(repetida), []);
});

test("robar a quien está en el centro lo saca de la final si deja de tener las fichas necesarias", () => {
  const justas = con(nueva(), 1, { fichas: ["cine", "arte", "musica", "ciencia"], enFinal: true, pos: 7 });
  assert.equal(L.robables(justas).length, 4);
  const robo = { acierto: true, tipo: "robo", tema: "cine", victima: 1 };
  const sacado = L.anotar(justas, robo).partida.jugadores[1];
  assert.deepEqual([sacado.enFinal, sacado.pos, sacado.fichas.length], [false, 7, 3]);
  assert.equal(L.anotar(justas, { ...robo, acierto: false }).partida.jugadores[1].enFinal, true);
});

test("a quien le sobra una ficha, un robo no lo saca del centro", () => {
  const sobrada = con(nueva(), 1, { fichas: ["cine", "arte", "musica", "ciencia", "deportes"], enFinal: true });
  const { partida } = L.anotar(sobrada, { acierto: true, tipo: "robo", tema: "cine", victima: 1 });
  assert.equal(partida.jugadores[1].enFinal, true);
});

test("al llegar a la meta se pasa a la final y se acaba el turno", () => {
  const casi = con(nueva(), 0, { fichas: ["cine", "arte", "musica"] });
  const { partida } = L.anotar(casi, { acierto: true, tipo: "tema", tema: "ciencia" });
  assert.equal(partida.jugadores[0].enFinal, true);
  assert.equal(L.sigueTirando(partida, { acierto: true, dobles: true }), false);
});

test("se sigue tirando al acertar o con dobles, hasta tres tiradas", () => {
  const una = L.sumarTirada(nueva());
  assert.equal(L.sigueTirando(una, { acierto: true, dobles: false }), true);
  assert.equal(L.sigueTirando(una, { acierto: false, dobles: true }), true);
  assert.equal(L.sigueTirando(una, { acierto: false, dobles: false }), false);
  const tres = L.sumarTirada(L.sumarTirada(una));
  assert.equal(L.sigueTirando(tres, { acierto: true, dobles: true }), false);
});

test("el turno pasa al siguiente, vuelve al primero y pone a cero las tiradas", () => {
  const segundo = L.pasarTurno(L.sumarTirada(nueva()));
  assert.deepEqual([segundo.turno, segundo.tiradas], [1, 0]);
  assert.equal(L.pasarTurno(segundo).turno, 0);
});

test("la final se gana con tres aciertos de cuatro", () => {
  assert.equal(L.superaFinal(2), false);
  assert.equal(L.superaFinal(3), true);
});

test("lee las preguntas escritas en líneas", () => {
  assert.deepEqual(L.leerPreguntas("\n1|¿Dos y dos?|4|3|5|6\n"), [
    { dificultad: 1, texto: "¿Dos y dos?", correcta: "4", malas: ["3", "5", "6"] },
  ]);
  assert.throws(() => L.leerPreguntas("1|Sin respuestas"), /mal escrita/);
});

test("no repite preguntas hasta gastarlas y respeta el nivel", () => {
  const banco = L.leerPreguntas("1|a|1|2|3|4\n1|b|1|2|3|4\n3|c|1|2|3|4");
  const primera = L.elegirPregunta(banco, "cine", 1, [], () => 0);
  const segunda = L.elegirPregunta(banco, "cine", 1, primera.usadas, () => 0);
  assert.deepEqual([primera.pregunta.texto, segunda.pregunta.texto], ["a", "b"]);
  const tercera = L.elegirPregunta(banco, "cine", 1, [...segunda.usadas, "arte:0"], () => 0);
  assert.equal(tercera.pregunta.texto, "a");
  assert.ok(tercera.usadas.includes("arte:0"), "olvida solo las gastadas de ese tema");
  assert.equal(L.elegirPregunta(banco, "cine", 3, [], () => 0).pregunta.texto, "c");
});

test("barajar conserva todos los elementos y no cambia la lista original", () => {
  const lista = [1, 2, 3, 4];
  const barajada = L.barajar(lista);
  assert.deepEqual([...barajada].sort(), lista);
  assert.deepEqual(lista, [1, 2, 3, 4]);
});

test("la máquina va a por las fichas que le faltan", () => {
  const tablero = L.crearTablero(ids);
  const jugador = { pos: 0, fichas: ids.filter((t) => t !== tablero[5].tema) };
  const { casilla } = L.destinoMaquina(tablero, jugador, L.destinos(0, [5]));
  assert.equal(tablero[casilla].tema, tablero[5].tema);
});

const maquina = (nivel, datos = {}) => ({ esMaquina: true, nivel, pos: 0, fichas: [], ...datos });

test("la máquina acierta más cuanto mayor es su nivel", () => {
  const aciertos = (azar) => [1, 2, 3, 4].map((nivel) => L.aciertaMaquina(maquina(nivel), () => azar));
  assert.deepEqual(aciertos(0.3), [true, true, true, true]);
  assert.deepEqual(aciertos(0.5), [false, true, true, true]);
  assert.deepEqual(aciertos(0.7), [false, false, true, true]);
  assert.deepEqual(aciertos(0.9), [false, false, false, true]);
});

test("por una persona ausente se juega a nivel medio, sea cual sea su dificultad", () => {
  const ausente = (nivel, azar) => L.aciertaMaquina({ esMaquina: false, nivel }, () => azar);
  assert.deepEqual([1, 4].map((n) => [ausente(n, 0.5), ausente(n, 0.6)]), [[true, false], [true, false]]);
});

test("la máquina más floja mueve sin pensar y las demás buscan ficha", () => {
  const tablero = L.crearTablero(ids);
  const opciones = L.destinos(0, [4]);
  const fichas = ids.filter((t) => t !== tablero[4].tema);
  const elegida = (nivel) => L.destinoMaquina(tablero, maquina(nivel, { fichas }), opciones, () => 0.99);
  assert.deepEqual([1, 2, 3, 4].map((n) => elegida(n).casilla), [opciones[1].casilla, 4, 4, 4]);
});

test("la mejor máquina falla algo más en la final y las demás igual", () => {
  const aciertos = (azar, enFinal) => [1, 2, 3, 4].map((n) => L.aciertaMaquina(maquina(n, { enFinal }), () => azar));
  assert.deepEqual([aciertos(0.9, false)[3], aciertos(0.9, true)[3], aciertos(0.85, true)[3]], [true, false, true]);
  [0.3, 0.5, 0.7].forEach((azar) => assert.deepEqual(aciertos(azar, true), aciertos(azar, false)));
});

test("la máquina tarda más cuanto más hay que leer", () => {
  const corta = { texto: "a".repeat(20), correcta: "b".repeat(5), malas: ["c", "d", "e"].map((l) => l.repeat(5)) };
  assert.equal(L.tiempoDeLectura(corta), 3500 + 40 * 17);
  assert.ok(L.tiempoDeLectura({ ...corta, texto: "a".repeat(120) }) > L.tiempoDeLectura(corta));
});

test("solo la mejor máquina tira siempre dos dados", () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => L.dadosMaquina(maquina(n), () => 0)), [1, 1, 1, 2]);
});

test("las dos mejores máquinas roban a quien está en el centro", () => {
  const opciones = [{ tema: "cine", enFinal: false }, { tema: "musica", enFinal: true }];
  assert.deepEqual([1, 2, 3, 4].map((n) => L.temaMaquina(maquina(n), opciones, () => 0).tema), ["cine", "cine", "musica", "musica"]);
  assert.equal(L.temaMaquina(maquina(4), [opciones[0]], () => 0).tema, "cine", "si no hay nadie, a cualquiera");
});

test("admite hasta seis jugadores", () => {
  const de = (n) => L.crearPartida({ meta: 4, jugadores: Array.from({ length: n }, (_, i) => ({ nombre: `J${i}`, nivel: 2 })) });
  assert.deepEqual([1, 4, 6, 7].map((n) => L.partidaValida(de(n), ids)), [true, true, true, false]);
  assert.equal(L.pasarTurno({ ...de(6), turno: 5 }).turno, 0);
});

test("rechaza partidas guardadas estropeadas", () => {
  assert.equal(L.partidaValida(nueva(), ids), true);
  assert.equal(L.partidaValida(null, ids), false);
  assert.equal(L.partidaValida({ ...nueva(), turno: 9 }, ids), false);
  assert.equal(L.partidaValida(con(nueva(), 0, { fichas: ["inventado"] }), ids), false);
  assert.equal(L.partidaValida(con(nueva(), 0, { pos: 99 }), ids), false);
  assert.equal(L.partidaValida({ ...nueva(), tiradas: undefined }, ids), false);
  assert.equal(L.partidaValida(con(nueva(), 0, { fichas: ids }), ids), false, "con todas las fichas debe estar en la final");
});

test("nadie empieza con una ayuda del 50 %: solo se gana en su casilla", () => {
  const { jugadores } = L.crearPartida({ meta: 4, jugadores: [{ nombre: "Ana", nivel: 1 }, { nombre: "Máquina", esMaquina: true, nivel: 2 }] });
  assert.deepEqual(jugadores.map((j) => j.ayudas), [0, 0]);
});

test("en la casilla del 50 % acertar da una ayuda, no la ficha, y fallar no da nada", () => {
  const antes = nueva();
  const acierto = L.anotar(antes, { acierto: true, tipo: "ayuda", tema: "musica" }, ids);
  assert.deepEqual([acierto.ganadas, L.actual(acierto.partida).fichas, L.actual(acierto.partida).ayudas], [[], [], 1]);
  assert.equal(L.anotar(antes, { acierto: false, tipo: "ayuda", tema: "musica" }, ids).partida, antes);
});
