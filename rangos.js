// Los 12 rangos. Se sube con puntos y nunca se baja. Los puntos van con el nombre y se guardan en este navegador.
(function (raiz) {
  const CLAVE = "tetravial.rangos";
  const RANGOS = [
    ["Principiante", 0], ["Aprendiz", 150], ["Estudiante", 400], ["Concursante", 800],
    ["Rata de biblioteca", 1500], ["Especialista", 2500], ["Cerebrito", 4000], ["Eminencia", 6000],
    ["Enciclopedia andante", 8500], ["Genio", 12000], ["Leyenda", 16000], ["Mente suprema", 20000],
  ].map(([nombre, desde], i) => ({ numero: i + 1, nombre, desde }));
  const POR_ACIERTO = { 1: 5, 2: 10, 3: 15, 4: 25 }; // según la dificultad de la pregunta
  const POR_GANAR = { 4: 50, 7: 100, 11: 200 }; // según las fichas: partida corta, media o larga
  const POR_NIVEL = { 1: 1, 2: 1.5, 3: 2, 4: 3 }; // la victoria vale más con preguntas más difíciles
  const CONTRA_PERSONAS = 2; // con algún rival humano, todo vale el doble que contra máquinas

  const porRival = (rivales) => (rivales.some((r) => !r.esMaquina) ? CONTRA_PERSONAS : 1);

  /** @param {{ dificultad: number, rivales: { esMaquina: boolean }[] }} datos */
  const porAcierto = ({ dificultad, rivales }) => POR_ACIERTO[dificultad] * porRival(rivales);

  /** Sin rivales no hay a quién ganar, así que solo puntúan los aciertos. */
  const porGanar = ({ meta, nivel, rivales }) =>
    (rivales.length ? POR_GANAR[meta] * POR_NIVEL[nivel] * porRival(rivales) : 0);

  const esRango = (numero) => Number.isInteger(numero) && numero >= 1 && numero <= RANGOS.length;
  const clave = (nombre) => nombre.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  /** Quien no escribe su nombre («Jugador 1») no acumula: podría ser cualquiera. */
  const cuenta = (nombre) => clave(nombre) !== "" && !/^(jugador|máquina) \d$/.test(clave(nombre));

  /** @returns {{ numero: number, nombre: string, puntos: number, faltan: number, siguiente: string | null }} */
  function segunPuntos(puntos) {
    const rango = RANGOS.findLast((r) => puntos >= r.desde);
    const siguiente = RANGOS[rango.numero] ?? null;
    return { numero: rango.numero, nombre: rango.nombre, puntos,
      faltan: siguiente ? siguiente.desde - puntos : 0, siguiente: siguiente?.nombre ?? null };
  }

  /** Lista de [nombre, puntos]; lo que esté mal guardado se ignora. */
  function leer(almacen) {
    try {
      const lista = JSON.parse(almacen.getItem(CLAVE) ?? "[]");
      return Array.isArray(lista) ? lista.filter((par) => Array.isArray(par) && typeof par[0] === "string"
        && Number.isSafeInteger(par[1]) && par[1] >= 0) : [];
    } catch {
      return []; // guardado ilegible o navegador sin almacenamiento
    }
  }

  const puntosDe = (nombre, almacen) => new Map(leer(almacen)).get(clave(nombre)) ?? 0;

  /** @returns el rango de ese nombre en este navegador, o null si no es un nombre propio */
  const de = (nombre, almacen = raiz.localStorage) => (cuenta(nombre) ? segunPuntos(puntosDe(nombre, almacen)) : null);

  /** @param {number | null} puntos null borra el nombre */
  function poner(nombre, puntos, almacen = raiz.localStorage) {
    const otros = leer(almacen).filter(([quien]) => quien !== clave(nombre));
    try {
      almacen.setItem(CLAVE, JSON.stringify(puntos === null ? otros : [...otros, [clave(nombre), puntos]]));
    } catch (error) {
      console.warn("No se han podido guardar los puntos", error); // se puede seguir jugando
    }
  }

  /** Suma puntos. @returns {{ rango: object, sube: boolean } | null} */
  function sumar(nombre, puntos, almacen = raiz.localStorage) {
    const antes = de(nombre, almacen);
    if (!antes) return null;
    const rango = segunPuntos(antes.puntos + puntos);
    poner(nombre, rango.puntos, almacen);
    return { rango, sube: rango.numero > antes.numero };
  }

  const api = { RANGOS, POR_ACIERTO, POR_GANAR, porAcierto, porGanar, esRango, segunPuntos, clave, de, poner, sumar };
  raiz.Rangos = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
