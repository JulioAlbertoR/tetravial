// Reglas de Tetravial, sin pantalla. Funciona en el navegador y en Node (pruebas).
(function (raiz) {
  const CASILLAS = 48;
  const POR_LADO = 12;
  const ESQUINAS = ["comodin", "robo", "ayuda", "doble"];
  const MAX_JUGADORES = 6;
  const MAX_TIRADAS = 3;
  const PREGUNTAS_FINAL = 4;
  const ACIERTOS_FINAL = 3;
  const DESFASE_POR_LADO = 3; // para que los lados no repitan el mismo orden de temas
  const DIFICULTADES_POR_NIVEL = { 1: [1], 2: [2, 3], 3: [3, 4], 4: [4] };
  const LECTURA_MS = 3500;
  const LECTURA_POR_LETRA_MS = 17; // unos 5 s en una pregunta normal y 7 en las más largas
  const MAQUINA = { EMPANADO: 1, ESPABILADO: 2, HUMANO: 3, DEMENTE: 4 };
  const ACIERTO_MAQUINA = { 1: 0.35, 2: 0.55, 3: 0.75, 4: 0.95 };
  const ACIERTO_EN_FINAL = { ...ACIERTO_MAQUINA, 4: 0.8575 }; // así la mejor supera la final 9 de cada 10 veces

  /** @typedef {{ tipo: "tema", tema: string } | { tipo: "comodin" | "robo" | "ayuda" | "doble" }} Casilla */
  /** @typedef {{ casilla: number, pasos: number, sentido: 1 | -1 }} Destino */
  /** @typedef {{ nombre: string, esMaquina: boolean, nivel: 1|2|3|4, pos: number, fichas: string[], ayudas: number, enFinal: boolean }} Jugador */
  /** @typedef {{ jugadores: Jugador[], meta: number, conReloj: boolean, turno: number, tiradas: number }} Partida */

  const alAzar = (lista, azar = Math.random) => lista[Math.floor(azar() * lista.length)];

  /** @param {string[]} temas @returns {Casilla[]} */
  function crearTablero(temas) {
    return Array.from({ length: CASILLAS }, (_, i) => {
      const lado = Math.floor(i / POR_LADO);
      const hueco = i % POR_LADO;
      if (hueco === 0) return { tipo: ESQUINAS[lado] };
      return { tipo: "tema", tema: temas[(hueco - 1 + lado * DESFASE_POR_LADO) % temas.length] };
    });
  }

  const girar = (pos) => (pos + CASILLAS) % CASILLAS;

  /** El total de los dados tirados (uno o dos), en ambos sentidos. @param {number[]} dados @returns {Destino[]} */
  function destinos(pos, dados) {
    const pasos = dados.reduce((suma, dado) => suma + dado, 0);
    return [1, -1].map((sentido) => ({ casilla: girar(pos + pasos * sentido), pasos, sentido }));
  }

  /** Con un solo dado nunca hay dobles. @param {number[]} dados */
  const sonDobles = (dados) => dados.length === 2 && dados[0] === dados[1];

  /** Casillas que pisa la ficha, una a una. */
  function recorrido(pos, { pasos, sentido }) {
    return Array.from({ length: pasos }, (_, i) => girar(pos + (i + 1) * sentido));
  }

  /** @returns {Partida} */
  function crearPartida({ jugadores, meta, conReloj = true }) {
    return {
      meta, conReloj, turno: 0, tiradas: 0,
      jugadores: jugadores.map(({ nombre, esMaquina = false, nivel }) => ({
        nombre, esMaquina, nivel, pos: 0, fichas: [], ayudas: 0, enFinal: false,
      })),
    };
  }

  /**
   * Quién ha sacado el número más alto; si hay empate, todos los empatados.
   * @param {{ indice: number, valor: number }[]} tiradas @returns {number[]}
   */
  function masAltos(tiradas) {
    const mayor = Math.max(...tiradas.map((t) => t.valor));
    return tiradas.filter((t) => t.valor === mayor).map((t) => t.indice);
  }

  const actual = (partida) => partida.jugadores[partida.turno];

  /** Copia de la partida con cambios en un jugador (el del turno, si no se indica). */
  function cambiar(partida, cambios, indice = partida.turno) {
    return { ...partida, jugadores: partida.jugadores.map((j, i) => (i === indice ? { ...j, ...cambios } : j)) };
  }

  const sumarTirada = (partida) => ({ ...partida, tiradas: partida.tiradas + 1 });
  const pasarTurno = (partida) =>
    ({ ...partida, tiradas: 0, turno: (partida.turno + 1) % partida.jugadores.length });
  const faltan = (jugador, temas) => temas.filter((t) => !jugador.fichas.includes(t));

  /** Fichas de los rivales que al jugador le faltan, también las de quien espera en el centro. */
  function robables(partida) {
    const { fichas } = actual(partida);
    return partida.jugadores.flatMap((rival, victima) =>
      (victima === partida.turno ? [] : rival.fichas)
        .filter((tema) => !fichas.includes(tema))
        .map((tema) => ({ tema, victima })));
  }

  /** Si al rival ya no le llegan las fichas, sale del centro y vuelve a su última casilla. */
  function quitarFicha(partida, tema, victima) {
    const fichas = partida.jugadores[victima].fichas.filter((t) => t !== tema);
    return cambiar(partida, { fichas, enFinal: fichas.length >= partida.meta }, victima);
  }

  /**
   * Aplica el resultado de una pregunta.
   * @returns {{ partida: Partida, ganadas: string[] }}
   */
  function anotar(partida, { acierto, tipo, tema, victima }, temas = [], azar = Math.random) {
    if (!acierto) return { partida, ganadas: [] };
    const jugador = actual(partida);
    if (tipo === "ayuda") return { partida: cambiar(partida, { ayudas: jugador.ayudas + 1 }), ganadas: [] };
    const primera = faltan(jugador, [tema]);
    const otras = tipo === "doble" ? faltan(jugador, temas).filter((t) => t !== tema) : [];
    const ganadas = [...primera, ...(otras.length ? [alAzar(otras, azar)] : [])];
    const fichas = [...jugador.fichas, ...ganadas];
    const sinRobada = tipo === "robo" ? quitarFicha(partida, tema, victima) : partida;
    return { ganadas, partida: cambiar(sinRobada, { fichas, enFinal: fichas.length >= partida.meta }) };
  }

  function sigueTirando(partida, { acierto, dobles }) {
    return !actual(partida).enFinal && partida.tiradas < MAX_TIRADAS && (acierto || dobles);
  }

  const superaFinal = (aciertos) => aciertos >= ACIERTOS_FINAL;

  /** Una pregunta por línea: dificultad|pregunta|correcta|mala|mala|mala */
  function leerPreguntas(escrito) {
    return escrito.trim().split("\n").map((linea) => {
      const [dificultad, texto, correcta, ...malas] = linea.trim().split("|");
      if (!["1", "2", "3", "4"].includes(dificultad) || malas.length !== 3 || malas.includes("")) {
        throw new Error(`Pregunta mal escrita: ${linea}`);
      }
      return { dificultad: Number(dificultad), texto, correcta, malas };
    });
  }

  /** Elige una pregunta sin usar; si ya no quedan de ese tema y nivel, las vuelve a barajar. */
  function elegirPregunta(preguntas, tema, nivel, usadas, azar = Math.random) {
    const posibles = preguntas
      .map((pregunta, i) => ({ pregunta, clave: `${tema}:${i}` }))
      .filter(({ pregunta }) => DIFICULTADES_POR_NIVEL[nivel].includes(pregunta.dificultad));
    const claves = posibles.map((p) => p.clave);
    const nuevas = posibles.filter((p) => !usadas.includes(p.clave));
    const { pregunta, clave } = alAzar(nuevas.length ? nuevas : posibles, azar);
    const recordadas = nuevas.length ? usadas : usadas.filter((u) => !claves.includes(u));
    return { pregunta, usadas: [...recordadas, clave] };
  }

  function barajar(lista, azar = Math.random) {
    return lista.map((valor) => ({ valor, orden: azar() }))
      .sort((a, b) => a.orden - b.orden).map(({ valor }) => valor);
  }

  /** Una máquina juega a su nivel; por una persona que se ha ido se juega a nivel medio. */
  const nivelMaquina = (jugador) => (jugador.esMaquina ? jugador.nivel : MAQUINA.ESPABILADO);

  /** La máquina prefiere una esquina que dé ficha; luego, un tema que le falta. La más floja mueve sin pensar. */
  function destinoMaquina(tablero, jugador, opciones, azar = Math.random) {
    if (nivelMaquina(jugador) === MAQUINA.EMPANADO) return alAzar(opciones, azar);
    const valor = ({ casilla }) => {
      const { tipo, tema } = tablero[casilla];
      if (tipo === "doble") return 4;
      if (tipo === "comodin" || tipo === "robo") return 3;
      if (tipo === "tema" && !jugador.fichas.includes(tema)) return 2;
      return tipo === "ayuda" ? 1 : 0;
    };
    const mejor = Math.max(...opciones.map(valor));
    return alAzar(opciones.filter((o) => valor(o) === mejor), azar);
  }

  const aciertaMaquina = (jugador, azar = Math.random) =>
    azar() < (jugador.enFinal ? ACIERTO_EN_FINAL : ACIERTO_MAQUINA)[nivelMaquina(jugador)];

  /** Lo que tarda en contestar la máquina: lo justo para que los demás lean la pregunta y las respuestas. */
  const tiempoDeLectura = ({ texto, correcta, malas }) =>
    LECTURA_MS + [texto, correcta, ...malas].join("").length * LECTURA_POR_LETRA_MS;

  /** Con dos dados puede sacar dobles y repetir: la mejor los tira siempre. */
  const dadosMaquina = (jugador, azar = Math.random) =>
    (nivelMaquina(jugador) === MAQUINA.DEMENTE ? 2 : alAzar([1, 2], azar));

  /** Al robar, las dos mejores van a por quien ya espera en el centro. */
  function temaMaquina(jugador, opciones, azar = Math.random) {
    const enCentro = opciones.filter((o) => o.enFinal);
    return alAzar(nivelMaquina(jugador) >= MAQUINA.HUMANO && enCentro.length ? enCentro : opciones, azar);
  }

  /** Comprueba una partida leída del navegador antes de fiarse de ella. */
  function partidaValida(partida, temas) {
    const entero = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    const jugadorValido = (j) => Boolean(j) && typeof j.nombre === "string" && entero(j.nivel, 1, 4)
      && entero(j.pos, 0, CASILLAS - 1) && entero(j.ayudas, 0, 99)
      && typeof j.esMaquina === "boolean" && Array.isArray(j.fichas) && j.fichas.every((t) => temas.includes(t))
      && j.enFinal === (j.fichas.length >= partida.meta);
    return Boolean(partida) && Array.isArray(partida.jugadores)
      && entero(partida.jugadores.length, 1, MAX_JUGADORES) && partida.jugadores.every(jugadorValido)
      && entero(partida.turno, 0, partida.jugadores.length - 1) && entero(partida.meta, 1, temas.length)
      && entero(partida.tiradas, 0, MAX_TIRADAS) && typeof partida.conReloj === "boolean";
  }

  const api = {
    PREGUNTAS_FINAL, ACIERTOS_FINAL, MAX_JUGADORES, MAX_TIRADAS, alAzar, crearTablero, destinos, sonDobles, recorrido, crearPartida, masAltos,
    actual, cambiar, sumarTirada, pasarTurno, faltan, robables, anotar, sigueTirando, superaFinal,
    leerPreguntas, elegirPregunta, barajar, destinoMaquina, aciertaMaquina, dadosMaquina, temaMaquina, tiempoDeLectura, partidaValida,
  };
  raiz.Logica = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
