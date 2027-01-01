// La clasificación: los 50 con más puntos entre quienes han querido aparecer. Se ve sin cuenta; apuntarse se hace en el perfil.
(function (raiz) {
  const TOPE = 50; // el mismo que en reglas-firebase.json

  /**
   * De más a menos puntos; quien empata comparte puesto.
   * @param {Record<string, { nombre: string, puntos: number }> | null} lista por identificador, como llega de la nube
   * @returns {{ uid: string, nombre: string, puntos: number, puesto: number }[]}
   */
  function ordenar(lista) {
    const filas = Object.entries(lista ?? {})
      .filter(([, j]) => typeof j?.nombre === "string" && Number.isSafeInteger(j.puntos) && j.puntos >= 0)
      .map(([uid, { nombre, puntos }]) => ({ uid, nombre, puntos }))
      .sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, "es"));
    return filas.map((fila) => ({ ...fila, puesto: 1 + filas.findIndex((otra) => otra.puntos === fila.puntos) }));
  }

  if (typeof module !== "undefined") {
    module.exports = { TOPE, ordenar };
    return;
  }

  const { crear } = Tablero;
  const { boton, rango, mostrarEn } = Controles;
  const dialogo = document.getElementById("clasificacion");
  const enCifras = (puntos) => puntos.toLocaleString("es", { useGrouping: "always" });

  function tabla(filas, miUid) {
    const nodo = crear("table", "clasificacion");
    const cabecera = crear("tr");
    ["Puesto", "Jugador", "Puntos"].forEach((texto) => {
      const celda = crear("th", "", texto);
      celda.scope = "col";
      cabecera.append(celda);
    });
    const arriba = crear("thead");
    arriba.append(cabecera);
    const cuerpo = crear("tbody");
    filas.forEach(({ uid, nombre, puntos, puesto }) => {
      const fila = crear("tr", uid === miUid ? "mia" : "");
      const jugador = crear("td");
      jugador.append(crear("b", "", uid === miUid ? `${nombre} (tú)` : nombre), rango(Rangos.segunPuntos(puntos).numero));
      fila.append(crear("td", "", String(puesto)), jugador, crear("td", "", enCifras(puntos)));
      cuerpo.append(fila);
    });
    nodo.append(arriba, cuerpo);
    return nodo;
  }

  /** Qué decirle a quien mira y no está entre los primeros. */
  function miSitio(filas) {
    const perfil = Perfil.leer();
    if (!perfil) return "Para aparecer aquí, guarda tu progreso con una cuenta de Google y apúntate desde tu perfil.";
    if (filas.some(({ uid }) => uid === perfil.uid)) return null;
    const { puntos } = Perfil.progreso(perfil);
    const ultimo = filas.length < TOPE ? 0 : filas.at(-1).puntos;
    const faltan = ultimo - puntos;
    return faltan > 0
      ? `Tienes ${enCifras(puntos)} puntos. Te faltan ${enCifras(faltan)} para llegar a los ${TOPE} primeros.`
      : `Tienes ${enCifras(puntos)} puntos. Si quieres aparecer aquí, apúntate desde tu perfil.`;
  }

  function botones() {
    const fila = crear("div", "acciones");
    const perfil = boton(Perfil.leer() ? "Abrir mi perfil" : "Guardar mi progreso");
    perfil.onclick = () => {
      dialogo.close();
      Cuenta.abrir();
    };
    const cerrar = boton("Volver al juego", "boton claro");
    cerrar.onclick = () => dialogo.close();
    fila.append(perfil, cerrar);
    return fila;
  }

  async function abrir() {
    const estado = crear("p", "nota", "Cargando…");
    estado.setAttribute("role", "status");
    mostrarEn(dialogo, "Clasificación", estado, botones());
    try {
      const filas = ordenar(await Nube.leerClasificacion(TOPE));
      if (!estado.isConnected) return;
      const sitio = miSitio(filas);
      estado.textContent = filas.length ? `Los ${TOPE} jugadores con más puntos.` : "Todavía no hay nadie. Puedes ser quien la estrene.";
      estado.after(...(filas.length ? [tabla(filas, Perfil.leer()?.uid)] : []), ...(sitio ? [crear("p", "", sitio)] : []));
    } catch (error) {
      console.warn("No se ha podido leer la clasificación", error);
      if (!estado.isConnected) return;
      estado.textContent = "No se ha podido cargar la clasificación. Comprueba tu conexión.";
      const repetir = boton("Volver a intentarlo", "boton claro");
      repetir.onclick = abrir;
      estado.after(repetir);
    }
  }

  raiz.Clasificacion = { abrir };
})(globalThis);
