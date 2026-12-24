// El perfil de quien juega en este navegador. Aquí se guarda y se calcula; cuenta.js lo enseña y lo sube a la nube.
// Lo ganado se sube como suma, no como total: así jugar en dos dispositivos no borra puntos.
(function (raiz) {
  const CLAVE = "tetravial.perfil";
  const VACIO = { puntos: 0, jugadas: 0, ganadas: 0, temas: {} }; // temas: id -> { bien, total }

  const sumarTemas = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((id) =>
    [id, { bien: (a[id]?.bien ?? 0) + (b[id]?.bien ?? 0), total: (a[id]?.total ?? 0) + (b[id]?.total ?? 0) }]));

  /** @returns el progreso `a` más lo que traiga `b`, que puede venir incompleto */
  const sumar = (a, b) => ({
    puntos: (a.puntos ?? 0) + (b?.puntos ?? 0),
    jugadas: (a.jugadas ?? 0) + (b?.jugadas ?? 0),
    ganadas: (a.ganadas ?? 0) + (b?.ganadas ?? 0),
    temas: sumarTemas(a.temas ?? {}, b?.temas ?? {}),
  });
  const hayAlgo = (progreso) => progreso.puntos > 0 || progreso.jugadas > 0 || Object.keys(progreso.temas).length > 0;

  /**
   * Lo guardado: `base` es lo último que se sabe de la nube; `envio`, lo que se está subiendo; `pendiente`, lo ganado después.
   * @returns {{ uid: string, nombre: string, renombrado: boolean, base: object, envio: object | null, pendiente: object } | null}
   */
  function leer(almacen = raiz.localStorage) {
    try {
      const valor = JSON.parse(almacen.getItem(CLAVE));
      return typeof valor?.uid === "string" && typeof valor.nombre === "string" && valor.base && valor.pendiente ? valor : null;
    } catch {
      return null; // guardado ilegible o navegador sin almacenamiento
    }
  }

  function guardar(perfil, almacen) {
    try {
      if (perfil) almacen.setItem(CLAVE, JSON.stringify(perfil)); else almacen.removeItem(CLAVE);
    } catch (error) {
      console.warn("No se ha podido guardar el perfil", error); // se puede seguir jugando
    }
  }

  const progreso = (perfil) => sumar(sumar(perfil.base, perfil.envio), perfil.pendiente);
  const es = (nombre, almacen = raiz.localStorage) => {
    const perfil = leer(almacen);
    return perfil !== null && Rangos.clave(perfil.nombre) === Rangos.clave(nombre);
  };

  /** Los rangos se miran por el nombre: el del perfil enseña siempre los puntos del perfil. */
  function asentar(perfil, almacen) {
    guardar(perfil, almacen);
    Rangos.poner(perfil.nombre, progreso(perfil).puntos, almacen);
    return perfil;
  }

  /** Los puntos que este navegador tuviera ya con ese nombre pasan al perfil. */
  const adoptar = (perfil, nombre, almacen) =>
    ({ ...perfil, nombre, pendiente: sumar(perfil.pendiente, { puntos: Rangos.de(nombre, almacen)?.puntos ?? 0 }) });

  /** @param {boolean} esNuevo si todavía no existe en la nube */
  function abrir({ uid, nombre, esNuevo }, almacen = raiz.localStorage) {
    const perfil = { uid, nombre, renombrado: esNuevo, base: VACIO, envio: null, pendiente: VACIO };
    return asentar(adoptar(perfil, nombre, almacen), almacen);
  }

  function renombrar(nombre, almacen = raiz.localStorage) {
    const perfil = leer(almacen);
    if (es(nombre, almacen)) return asentar({ ...perfil, nombre, renombrado: true }, almacen);
    Rangos.poner(perfil.nombre, null, almacen);
    return asentar({ ...adoptar(perfil, nombre, almacen), renombrado: true }, almacen);
  }

  /** Olvida el perfil en este navegador. En la nube sigue igual. */
  function cerrar(almacen = raiz.localStorage) {
    const perfil = leer(almacen);
    if (perfil) Rangos.poner(perfil.nombre, null, almacen);
    guardar(null, almacen);
  }

  /** Suma lo que acaba de ganar; los puntos ya los ha sumado Rangos a su nombre. */
  function anotar(ganado, almacen = raiz.localStorage) {
    const perfil = leer(almacen);
    if (perfil) guardar({ ...perfil, pendiente: sumar(perfil.pendiente, ganado) }, almacen);
  }

  /**
   * Aparta lo pendiente para subirlo. Si un envío anterior quedó a medias, repite ese mismo.
   * @returns el envío, o null si no hay nada nuevo
   */
  function prepararEnvio(almacen = raiz.localStorage) {
    const perfil = leer(almacen);
    if (perfil.envio) return perfil.envio;
    if (!hayAlgo(perfil.pendiente) && !perfil.renombrado) return null;
    const envio = { ...perfil.pendiente, id: crypto.randomUUID(), ...(perfil.renombrado ? { nombre: perfil.nombre } : {}) };
    guardar({ ...perfil, renombrado: false, envio, pendiente: VACIO }, almacen);
    return envio;
  }

  /** Lo que debe quedar en la nube. Un envío que ya llegó no se suma otra vez. */
  function fusionar(nube, envio, usadas) {
    if (!envio || nube?.envio === envio.id) return { ...nube, usadas };
    return { ...sumar(nube ?? VACIO, envio), nombre: envio.nombre ?? nube?.nombre ?? "", envio: envio.id, usadas };
  }

  /** La nube ha respondido: lo enviado ya está dentro de su total. */
  function confirmar(nube, almacen = raiz.localStorage) {
    const antes = leer(almacen);
    if (!antes.renombrado && !es(nube.nombre, almacen)) { // le han cambiado el nombre en otro dispositivo
      Rangos.poner(antes.nombre, null, almacen);
      return asentar({ ...adoptar(antes, nube.nombre, almacen), base: sumar(nube), envio: null }, almacen);
    }
    const nombre = antes.renombrado ? antes.nombre : nube.nombre;
    return asentar({ ...antes, nombre, base: sumar(nube), envio: null }, almacen);
  }

  const faltaSubir = (perfil) => perfil.envio !== null || perfil.renombrado || hayAlgo(perfil.pendiente);

  // Las preguntas ya vistas son «historia:4» en el navegador y { historia: "4,7" } en la nube, que ocupa menos.
  const agruparUsadas = (lista) => lista.reduce((grupos, clave) => {
    const [tema, i] = clave.split(":");
    return { ...grupos, [tema]: grupos[tema] ? `${grupos[tema]},${i}` : i };
  }, {});
  const desagruparUsadas = (grupos) => Object.entries(grupos ?? {}).flatMap(([tema, puestos]) =>
    String(puestos).split(",").filter((i) => /^\d+$/.test(i)).map((i) => `${tema}:${i}`));

  const api = { leer, progreso, es, abrir, renombrar, cerrar, anotar, prepararEnvio, fusionar, confirmar, faltaSubir,
    agruparUsadas, desagruparUsadas };
  raiz.Perfil = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
