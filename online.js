// Pantallas para jugar a distancia: entrar con un código, esperar en la sala y empezar.
(function (raiz) {
  const { crear, peon, COLORES_JUGADOR } = Tablero;
  const { boton, selector, grupo, rango, NIVELES, nivelesDe, nombreNivel, METAS } = Controles;
  const LETRAS = "BCDFGHJKLMNPQRSTVWXYZ23456789"; // sin vocales, para que no salgan palabras
  const LARGO_CODIGO = 5;
  const PUESTOS = Logica.MAX_JUGADORES;
  const CLAVE_SALA = "tetravial.sala";
  const CLAVE_NOMBRE = "tetravial.nombre";
  const CLAVE_CREADAS = "tetravial.salas"; // [código, fecha] de las salas que he abierto
  const CLAVE_VOLVER = "tetravial.volver"; // código de la sala en la que se juega otra partida
  const ESPERA_FINAL_MS = 8000; // para que cada uno vea el final antes de volver a la sala
  const JUGADAS_DE_COMIENZO = 10;
  const JUGADAS_ASENTADAS = 15;
  const DIA_MS = 24 * 60 * 60 * 1000;
  const TIEMPOS = [["30", "30 segundos"], ["90", "90 segundos"]];
  const SIN_CONEXION = "No se ha podido conectar. Comprueba tu conexión y vuelve a intentarlo.";

  let entorno = null; // { panel, version, alEmpezar }

  function recordar(clave, valor) {
    try {
      if (valor === null) localStorage.removeItem(clave); else localStorage.setItem(clave, valor);
    } catch { /* sin almacenamiento: solo se pierde la comodidad de recordarlo */ }
  }
  function recordado(clave) {
    try { return localStorage.getItem(clave) ?? ""; } catch { return ""; }
  }

  const limpiarCodigo = (texto) => texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, LARGO_CODIGO);
  const codigoNuevo = () =>
    [...crypto.getRandomValues(new Uint32Array(LARGO_CODIGO))].map((n) => LETRAS[n % LETRAS.length]).join("");
  const enlaceDe = (codigo) => `${location.origin}${location.pathname}?sala=${codigo}`;
  const volverAlInicio = () => location.assign(location.pathname);

  // --- Entrar ---

  function pantallaEntrada({ codigo = "", aviso = "" } = {}) {
    const { panel } = entorno;
    const formulario = crear("form", "formulario");
    const error = crear("p", "error", aviso);
    error.setAttribute("role", "alert");
    const nombre = crear("input");
    Object.assign(nombre, { type: "text", name: "nombre", maxLength: 16, autocomplete: "nickname", value: Perfil.leer()?.nombre ?? recordado(CLAVE_NOMBRE) });
    const nivel = selector("nivel", "Dificultad de tus preguntas", NIVELES, "2");
    const suRango = crear("p", "nota");
    const mostrarRango = () => {
      const mio = Rangos.de(nombre.value);
      suRango.replaceChildren(...(mio ? [rango(mio.numero, `, ${mio.puntos} puntos`)] : []));
    };
    nombre.oninput = mostrarRango;
    mostrarRango();
    const quien = crear("div", "dos");
    quien.append(campo("Tu nombre", nombre), campo("Dificultad", nivel));

    const casillaCodigo = crear("input", "codigo");
    Object.assign(casillaCodigo, { type: "text", name: "codigo", autocomplete: "off", value: codigo, maxLength: 12 });
    casillaCodigo.oninput = () => { casillaCodigo.value = limpiarCodigo(casillaCodigo.value); };
    const entrar = crear("button", codigo ? "boton" : "boton claro", "Entrar en la sala");
    const union = crear("div", "union");
    union.append(campo("Código de la sala", casillaCodigo), entrar);
    const nueva = boton("Crear una sala", codigo ? "boton claro" : "boton");
    const volver = boton("Volver al inicio", "boton claro");
    volver.onclick = volverAlInicio;

    const intentar = async (accion) => {
      const miNombre = nombre.value.replace(/\s+/g, " ").trim();
      const yo = { nombre: miNombre, nivel: Number(nivel.value), rango: Rangos.de(miNombre)?.numero ?? 1 };
      error.textContent = yo.nombre ? "" : "Escribe tu nombre para que te reconozcan.";
      if (!yo.nombre) return nombre.focus();
      recordar(CLAVE_NOMBRE, yo.nombre);
      const botones = [entrar, nueva];
      botones.forEach((b) => { b.disabled = true; });
      error.textContent = "";
      try {
        error.textContent = await accion(yo) ?? "";
      } catch (fallo) {
        console.error(fallo);
        error.textContent = SIN_CONEXION;
      }
      botones.forEach((b) => { b.disabled = false; });
      return undefined;
    };
    nueva.onclick = () => intentar(crearSala);
    formulario.onsubmit = (e) => {
      e.preventDefault();
      intentar((yo) => entrarEnSala(casillaCodigo.value, yo));
    };
    formulario.append(quien, suRango, ...(codigo ? [union, error, nueva] : [nueva, union, error]));
    panel.replaceChildren(crear("h2", "", "Jugar online"),
      crear("p", "", "Cada uno juega desde su móvil u ordenador. Crea una sala y comparte el enlace, o entra con el código que te han dado."),
      formulario,
      crear("p", "nota", "Los demás verán el nombre que escribas y tu rango. La sala se guarda en Firebase, un servicio de Google."), volver);
    (nombre.value ? (codigo ? entrar : nueva) : nombre).focus({ preventScroll: true });
  }

  function campo(etiqueta, control) {
    const nodo = crear("label", "campo");
    nodo.append(crear("span", "", etiqueta), control);
    return nodo;
  }

  /** Borra de la nube mis salas de hace más de un día y apunta la nueva. */
  async function limpiarSalas(nueva) {
    let creadas = [];
    try { creadas = JSON.parse(recordado(CLAVE_CREADAS) || "[]"); } catch { /* lista dañada: se empieza otra */ }
    const vieja = ([, fecha]) => Date.now() - fecha > DIA_MS;
    recordar(CLAVE_CREADAS, JSON.stringify([...creadas.filter((s) => !vieja(s)), [nueva, Date.now()]]));
    await Promise.all(creadas.filter(vieja).map(([codigo]) => Nube.cambiar(codigo, "", null)));
  }

  /** @returns {Promise<string | undefined>} el problema, si lo hay */
  async function crearSala(yo) {
    const uid = await Nube.entrar();
    const codigo = codigoNuevo();
    const creada = await Nube.crear(codigo, {
      v: entorno.version, anfitrion: uid, fase: "sala", meta: 4, segundos: 30,
      asientos: { 0: { ...yo, uid, maquina: false } },
    });
    if (!creada) return "No se ha podido crear la sala. Prueba otra vez.";
    limpiarSalas(codigo).catch((error) => console.warn("No se han podido borrar las salas viejas", error));
    abrirSala(codigo, uid);
    return undefined;
  }

  /** @param {{ nombre: string, nivel: number, rango: number } | null} yo null si vuelve a su sitio para otra partida */
  async function entrarEnSala(codigo, yo) {
    if (codigo.length !== LARGO_CODIGO) return `El código tiene ${LARGO_CODIGO} letras o números.`;
    const uid = await Nube.entrar();
    const sala = await Nube.leer(codigo);
    if (!sala) return "No hay ninguna sala con ese código.";
    if (sala.v !== entorno.version) return "La sala usa otra versión del juego. Recargad la página y cread una sala nueva.";
    const asientos = { ...sala.asientos };
    const mio = Object.keys(asientos).find((i) => asientos[i].uid === uid);
    if (mio === undefined) {
      if (!yo) return "Ya no estás en la sala.";
      if (sala.fase !== "sala") return "Esa partida ya ha empezado.";
      if (!await ocuparSitio(codigo, asientos, { ...yo, uid, maquina: false })) return "La sala está llena.";
    } else if (sala.fase === "sala") {
      const actual = Rangos.de(asientos[mio].nombre)?.numero; // puede haber subido en la partida anterior
      if (actual && actual !== asientos[mio].rango) await Nube.cambiar(codigo, `asientos/${mio}/rango`, actual);
    }
    abrirSala(codigo, uid);
    return undefined;
  }

  async function ocuparSitio(codigo, asientos, datos) {
    for (let i = 0; i < PUESTOS; i++) {
      if (!asientos[i] && await Nube.cambiar(codigo, `asientos/${i}`, datos)) return true;
    }
    return false;
  }

  /** Las primeras jugadas, que ya no cambian una vez hay unas cuantas más: distinguen una partida de la siguiente. */
  const primerasDe = (sala) =>
    JSON.stringify(Array.from({ length: JUGADAS_DE_COMIENZO }, (_, n) => sala.registro?.[n] ?? null));

  // --- Sala de espera ---

  function abrirSala(codigo, uid) {
    recordar(CLAVE_SALA, codigo);
    history.replaceState(null, "", `?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(location.search)), sala: codigo })}`);
    const mesa = Mesa.crearMesa({
      uid, escribir: (n, texto) => Nube.apuntar(codigo, n, texto),
      alRezagarse: (si) => { Tablero.acelerar(si); Sonido.callar(si); },
    });
    let empezada = false;
    let cerrada = false;
    let avisarAlJuego = () => {};
    let dejarDeMirar = () => {};
    let ausentarse = () => {};
    let volviendo = false;
    let comienzo = null;
    /** Sin conexión se puede perder el paso por la sala y encontrarse ya con otra partida. */
    const esOtraPartida = (sala) => {
      if (comienzo) return primerasDe(sala) !== comienzo;
      if (sala.registro?.[JUGADAS_ASENTADAS] !== undefined) comienzo = primerasDe(sala);
      return false;
    };
    let haTerminado = () => {};
    const terminada = new Promise((seguir) => { haTerminado = seguir; });
    /** Empezar de cero la página es la forma segura de dejar atrás la partida anterior, vaya por donde vaya. */
    const volverALaSala = async () => {
      if (volviendo) return;
      volviendo = true;
      await Promise.race([terminada, new Promise((seguir) => setTimeout(seguir, ESPERA_FINAL_MS))]);
      try { sessionStorage.setItem(CLAVE_VOLVER, codigo); } catch { /* tendrá que pulsar «Entrar en la sala» */ }
      location.reload();
    };
    const salir = (aviso) => {
      dejarDeMirar();
      ausentarse();
      recordar(CLAVE_SALA, null);
      pantallaEntrada({ aviso });
    };
    const alCambiar = (datos) => {
      const sala = datos?.fase ? datos : null; // al borrarse la sala puede quedar un instante solo mi marca de presencia
      if (empezada) {
        if (volviendo) return undefined;
        if (sala && (sala.fase === "sala" || esOtraPartida(sala))) return volverALaSala();
        cerrada = !sala;
        mesa.actualizar(sala);
        return avisarAlJuego();
      }
      if (!sala) return salir("La sala se ha cerrado.");
      if (!Object.values({ ...sala.asientos }).some((a) => a.uid === uid)) return salir("Ya no estás en la sala.");
      mesa.actualizar(sala);
      if (sala.fase === "sala") return pintarSala(codigo, uid, sala);
      empezada = true;
      const asientos = Object.keys(sala.asientos).sort().map((i) => sala.asientos[i]);
      const jugadores = asientos.map((a) => ({ nombre: a.nombre, esMaquina: a.maquina, nivel: a.nivel }));
      return entorno.alEmpezar(Logica.crearPartida({ jugadores, meta: sala.meta }), {
        ...mesa, segundos: sala.segundos, rangos: asientos.map((a) => a.rango), terminar: () => { recordar(CLAVE_SALA, null); haTerminado(); },
        soyAnfitrion: sala.anfitrion === uid,
        reabrir: () => Nube.reabrir(codigo).then(() => true, (error) => { console.error(error); return false; }),
        esperaDeSala: () => {
          const i = asientos.findIndex((a) => a.uid === sala.anfitrion);
          if (cerrada || i < 0) return "La sala se ha cerrado.";
          return mesa.conectado(i) ? `Si ${asientos[i].nombre} abre otra partida, entrarás sin hacer nada.`
            : `${asientos[i].nombre} no tiene conexión. Solo quien creó la sala puede abrir otra partida.`;
        },
        alCambiar: (avisar) => { avisarAlJuego = avisar; },
      });
    };
    ausentarse = Nube.estarPresente(codigo, uid);
    dejarDeMirar = Nube.vigilar(codigo, alCambiar, (error) => { console.error(error); salir(SIN_CONEXION); });
  }

  async function compartir(codigo, enlace) {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "Tetravial", text: `Juega conmigo a Tetravial. Sala ${codigo}`, url: enlace });
        return "";
      } catch (error) {
        if (error.name === "AbortError") return "";
      }
    }
    try {
      await navigator.clipboard.writeText(enlace);
      return "Enlace copiado. Pégalo donde quieras.";
    } catch {
      return `Copia este enlace: ${enlace}`;
    }
  }

  function filaAsiento(codigo, uid, sala, i, color) {
    const asiento = sala.asientos[i];
    const soyAnfitrion = sala.anfitrion === uid;
    const fila = crear("li", asiento.uid === uid ? "jugador con-turno" : "jugador");
    const detalles = [
      asiento.uid === uid && "tú", asiento.uid === sala.anfitrion && "anfitrión", asiento.maquina && "la juega el ordenador",
      !asiento.maquina && !sala.presencia?.[asiento.uid] && "sin conexión",
    ].filter(Boolean).join(", ");
    const nombre = crear("b", "", asiento.nombre);
    if (detalles) nombre.append(crear("small", "", detalles));
    fila.append(peon(color), nombre);
    if (asiento.uid === uid || (asiento.maquina && soyAnfitrion)) {
      const nivel = selector(`nivel${i}`, `${asiento.maquina ? "Nivel" : "Dificultad"} de ${asiento.nombre}`, nivelesDe(asiento.maquina), String(asiento.nivel));
      nivel.onchange = () => cambiar(codigo, `asientos/${i}/nivel`, Number(nivel.value));
      fila.append(nivel);
    } else {
      fila.append(crear("span", "cuenta", nombreNivel(asiento.maquina, asiento.nivel)));
    }
    if (Rangos.esRango(asiento.rango)) fila.append(rango(asiento.rango));
    if (soyAnfitrion && asiento.uid !== uid) {
      const quitar = boton("Quitar", "enlace");
      quitar.setAttribute("aria-label", `Quitar a ${asiento.nombre}`);
      quitar.onclick = () => cambiar(codigo, `asientos/${i}`, null);
      fila.append(quitar);
    }
    return fila;
  }

  async function cambiar(codigo, ruta, valor) {
    try {
      if (await Nube.cambiar(codigo, ruta, valor)) return;
    } catch (error) {
      console.error(error);
    }
    const aviso = entorno.panel.querySelector(".error");
    if (aviso) aviso.textContent = "No se ha podido hacer ese cambio.";
  }

  function pintarSala(codigo, uid, sala) {
    const { panel } = entorno;
    const enFoco = document.activeElement?.name; // la pantalla se rehace con cada cambio
    const soyAnfitrion = sala.anfitrion === uid;
    const ocupados = Object.keys(sala.asientos).sort();
    const libre = Array.from({ length: PUESTOS }, (_, i) => String(i)).find((i) => !sala.asientos[i]);
    const titulo = crear("h2", "", "Sala ");
    titulo.append(crear("span", "codigo", codigo));
    const error = crear("p", "error");
    error.setAttribute("role", "status");

    const invitar = boton("Compartir el enlace", ocupados.length > 1 ? "boton claro" : "boton");
    invitar.name = "invitar";
    const copiado = crear("p", "nota");
    copiado.setAttribute("role", "status");
    invitar.onclick = async () => { copiado.textContent = await compartir(codigo, enlaceDe(codigo)); };

    const lista = crear("ul", "jugadores");
    lista.append(...ocupados.map((i, orden) => filaAsiento(codigo, uid, sala, i, COLORES_JUGADOR[orden])));
    const partes = [titulo, crear("p", "", "Comparte el enlace o dicta el código. Pueden entrar hasta seis jugadores."), invitar, copiado, lista];

    if (soyAnfitrion) {
      if (libre !== undefined) {
        const maquina = boton("Añadir una máquina", "boton claro");
        maquina.onclick = () => cambiar(codigo, `asientos/${libre}`, { nombre: `Máquina ${Number(libre) + 1}`, nivel: 2, maquina: true });
        partes.push(maquina);
      }
      const metas = grupo("Fichas para llegar a la final", "meta", METAS, String(sala.meta));
      metas.onchange = (e) => cambiar(codigo, "meta", Number(e.target.value));
      const tiempos = grupo("Tiempo para contestar", "segundos", TIEMPOS, String(sala.segundos));
      tiempos.onchange = (e) => cambiar(codigo, "segundos", Number(e.target.value));
      const empezar = boton("Empezar la partida");
      empezar.disabled = ocupados.length < 2;
      empezar.onclick = () => cambiar(codigo, "fase", "juego");
      partes.push(metas, tiempos, ...(empezar.disabled ? [crear("p", "nota", "Hacen falta al menos dos jugadores.")] : []), empezar);
    } else {
      const anfitrion = Object.values(sala.asientos).find((a) => a.uid === sala.anfitrion)?.nombre ?? "el anfitrión";
      partes.push(crear("p", "", `${sala.meta} fichas para la final y ${sala.segundos} segundos por pregunta.`),
        crear("p", "", `Esperando a que ${anfitrion} empiece la partida.`));
    }
    const salir = boton(soyAnfitrion ? "Cerrar la sala" : "Salir de la sala", "boton claro");
    salir.onclick = async () => {
      const mio = ocupados.find((i) => sala.asientos[i].uid === uid);
      recordar(CLAVE_SALA, null);
      await cambiar(codigo, soyAnfitrion ? "" : `asientos/${mio}`, null);
      volverAlInicio();
    };
    panel.replaceChildren(...partes, error, salir);
    if (enFoco) (panel.querySelector(`[name="${enFoco}"]:checked`) ?? panel.querySelector(`[name="${enFoco}"]`))?.focus({ preventScroll: true });
  }

  /** @returns {string | null} la sala a la que volvía antes de recargar; solo vale una vez */
  function vuelveA() {
    try {
      const codigo = sessionStorage.getItem(CLAVE_VOLVER);
      sessionStorage.removeItem(CLAVE_VOLVER);
      return codigo;
    } catch {
      return null;
    }
  }

  async function regresar(codigo) {
    const aviso = crear("p", "", "Volviendo a la sala…");
    aviso.setAttribute("role", "status");
    entorno.panel.replaceChildren(crear("h2", "", "Otra partida"), aviso);
    let problema = SIN_CONEXION;
    try {
      problema = await entrarEnSala(codigo, null);
    } catch (error) {
      console.error(error);
    }
    if (problema) pantallaEntrada({ codigo, aviso: problema });
  }

  /** @param {{ panel: HTMLElement, version: number, alEmpezar: (partida: Partida, mesa: object) => void, codigo?: string }} datos */
  function abrir({ codigo = "", ...datos }) {
    entorno = datos;
    const sala = limpiarCodigo(codigo || recordado(CLAVE_SALA));
    if (sala && vuelveA() === sala) regresar(sala); else pantallaEntrada({ codigo: sala });
  }

  raiz.Online = { abrir };
})(globalThis);
