// Une las reglas (logica.js) con lo que se ve (tablero.js y carta.js).
(function () {
  const L = Logica;
  const { crear, icono, peon, rotulo, esperar, ESQUINAS, COLORES_JUGADOR } = Tablero;
  const { temaDe } = Carta;
  const IDS = TEMAS.map((t) => t.id);
  const PREGUNTAS = Object.fromEntries(IDS.map((id) => [id, L.leerPreguntas(BANCO[id])]));
  const CASILLAS = L.crearTablero(IDS);
  const CLAVE_PARTIDA = "tetravial.partida";
  const CLAVE_USADAS = "tetravial.usadas";
  const PAUSA_MS = 1000;

  const panel = document.getElementById("panel");
  const tablero = Tablero.montar(document.getElementById("tablero"), CASILLAS);
  const voz = document.getElementById("voz"); // lo que oye quien usa lector de pantalla
  let partida = null;
  /** @type {{ titulo: string, notas: Record<number, string> } | null} lo que muestra el panel durante el sorteo */
  let sorteo = null;
  let usadas = leer(CLAVE_USADAS, (v) => Array.isArray(v) && v.every((x) => typeof x === "string")) ?? [];

  // --- Guardado en el navegador ---

  function leer(clave, esValido) {
    try {
      const valor = JSON.parse(localStorage.getItem(clave));
      return esValido(valor) ? valor : null;
    } catch {
      return null; // guardado ilegible o navegador sin almacenamiento: se empieza de cero
    }
  }

  function guardar(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch (error) {
      console.warn("No se ha podido guardar", clave, error); // se puede seguir jugando
    }
  }

  // --- Panel ---

  function boton(texto, clase = "boton") {
    const nodo = crear("button", clase, texto);
    nodo.type = "button";
    return nodo;
  }

  function filaJugador(jugador, indice) {
    const fila = crear("li", indice === partida.turno ? "jugador con-turno" : "jugador");
    const progreso = jugador.enFinal ? "En la final" : `${jugador.fichas.length} de ${partida.meta} fichas`;
    const cuenta = crear("span", "cuenta", sorteo ? sorteo.notas[indice] ?? "Le falta tirar" : progreso);
    const fichero = crear("div", "fichero");
    TEMAS.forEach((tema) => {
      const hueco = crear("i");
      const ganada = jugador.fichas.includes(tema.id);
      hueco.title = ganada ? `${tema.nombre}: conseguida` : `${tema.nombre}: falta`;
      if (ganada) {
        hueco.className = "ganada";
        hueco.style.background = tema.color;
      }
      hueco.setAttribute("role", "img");
      hueco.setAttribute("aria-label", hueco.title);
      hueco.append(icono(tema.icono));
      fichero.append(hueco);
    });
    fila.append(peon(COLORES_JUGADOR[indice]), crear("b", "", jugador.nombre), cuenta, fichero);
    return fila;
  }

  /** Pinta el panel: de quién es el turno, qué puede hacer y cómo va cada uno. */
  function pintar(mensaje, ...acciones) {
    const turno = crear("section", "turno");
    const titulo = crear("h2", "", sorteo?.titulo ?? `Turno de ${L.actual(partida).nombre}`);
    const texto = crear("p", "", mensaje);
    voz.textContent = `${titulo.textContent}. ${mensaje}`;
    turno.append(titulo, texto, ...acciones);
    const lista = crear("ul", "jugadores");
    lista.append(...partida.jugadores.map(filaJugador));
    const salir = boton("Salir al inicio", "boton claro");
    salir.onclick = () => location.reload(); // la partida se guarda tras cada tirada
    panel.replaceChildren(turno, lista, salir);
    tablero.marcarTurno(partida.turno);
  }

  function pedirPulsacion(mensaje, textoBoton) {
    return new Promise((seguir) => {
      const accion = boton(textoBoton);
      accion.onclick = () => seguir();
      pintar(mensaje, accion);
      accion.focus({ preventScroll: true });
    });
  }

  /** @returns {Promise<1 | 2>} cuántos dados quiere tirar */
  function pedirCuantosDados(mensaje) {
    return new Promise((seguir) => {
      const fila = crear("div", "tiradas");
      [1, 2].forEach((cuantos) => {
        const accion = boton(cuantos === 1 ? "Tirar 1 dado" : "Tirar 2 dados");
        accion.onclick = () => seguir(cuantos);
        fila.append(accion);
      });
      pintar(mensaje, fila);
      fila.firstElementChild.focus({ preventScroll: true });
    });
  }

  // --- Turno ---

  const nombreCasilla = (casilla) =>
    casilla.tipo === "tema" ? temaDe(casilla.tema).nombre : ESQUINAS[casilla.tipo].nombre;

  /** «4», o «4 y 2, total 6». */
  const contarDados = (dados) =>
    dados.length === 1 ? `${dados[0]}` : `${dados[0]} y ${dados[1]}, total ${dados[0] + dados[1]}`;

  function pedirDestino(dados) {
    const jugador = L.actual(partida);
    const opciones = L.destinos(jugador.pos, dados);
    const mensaje = `Has sacado ${contarDados(dados)}. Elige hacia qué lado mover.`;
    return new Promise((seguir) => {
      const elegir = (opcion) => {
        tablero.ofrecer([], null);
        opciones.forEach((o) => tablero.senalar(o.casilla, false));
        seguir(opcion);
      };
      const lista = crear("ul", "destinos");
      opciones.forEach((opcion) => {
        const casilla = CASILLAS[opcion.casilla];
        const tema = temaDe(casilla.tema);
        const accion = boton("", tema ? "" : "blanco");
        if (tema) accion.style.background = tema.color;
        const repetida = tema && jugador.fichas.includes(tema.id) ? ", ya la tienes" : "";
        accion.append(
          icono((tema ?? ESQUINAS[casilla.tipo]).icono),
          crear("span", "", nombreCasilla(casilla)),
          crear("small", "", `${opcion.sentido === 1 ? "↻" : "↺"} ${opcion.pasos}${repetida}`));
        accion.setAttribute("aria-label", `${nombreCasilla(casilla)}, ${opcion.pasos} ${opcion.pasos === 1 ? "casilla" : "casillas"} hacia ${opcion.sentido === 1 ? "delante" : "atrás"}${repetida}`);
        accion.onclick = () => elegir(opcion);
        accion.onmouseenter = accion.onfocus = () => tablero.senalar(opcion.casilla, true);
        accion.onmouseleave = accion.onblur = () => tablero.senalar(opcion.casilla, false);
        const fila = crear("li");
        fila.append(accion);
        lista.append(fila);
      });
      pintar(mensaje, lista);
      tablero.ofrecer(opciones, elegir);
      lista.querySelector("button").focus({ preventScroll: true });
    });
  }

  async function elegirTema(titulo, opciones) {
    if (!L.actual(partida).esMaquina) return Carta.elegirTema({ titulo, opciones });
    return L.alAzar(opciones);
  }

  async function preguntar(tema, nota) {
    const jugador = L.actual(partida);
    const elegida = L.elegirPregunta(PREGUNTAS[tema], tema, jugador.nivel, usadas);
    usadas = elegida.usadas;
    guardar(CLAVE_USADAS, usadas);
    const { acierto, gastaAyuda } = await Carta.preguntar({
      pregunta: elegida.pregunta, tema, nota, jugador, conReloj: partida.conReloj,
    });
    if (gastaAyuda) partida = L.cambiar(partida, { ayudas: jugador.ayudas - 1 });
    return acierto;
  }

  /** Decide qué se juega en la casilla. Sin fichas que robar, el robo funciona como comodín. */
  async function prepararReto(casilla) {
    const jugador = L.actual(partida);
    const pendientes = L.faltan(jugador, IDS);
    if (casilla.tipo === "tema") return { tipo: "tema", tema: casilla.tema, nota: jugador.nombre };
    if (casilla.tipo === "doble") return { tipo: "doble", tema: L.alAzar(pendientes), nota: "Vale dos fichas" };
    const botin = casilla.tipo === "robo" ? L.robables(partida) : [];
    if (botin.length) {
      const elegida = await elegirTema("¿Qué ficha quieres robar?",
        botin.map((b) => ({ ...b, detalle: partida.jugadores[b.victima].nombre })));
      return { tipo: "robo", ...elegida, nota: `Robo a ${elegida.detalle}` };
    }
    const { tema } = await elegirTema("Elige el tema de tu pregunta", pendientes.map((t) => ({ tema: t })));
    return { tipo: "comodin", tema, nota: "Comodín" };
  }

  /** @returns {Promise<{ acierto: boolean, mensaje: string }>} */
  async function resolverCasilla() {
    const casilla = CASILLAS[L.actual(partida).pos];
    if (casilla.tipo === "ayuda") {
      partida = L.cambiar(partida, { ayudas: L.actual(partida).ayudas + 1 });
      return { acierto: true, mensaje: "Ganas una ayuda para quitar dos respuestas." };
    }
    const reto = await prepararReto(casilla);
    const acierto = await preguntar(reto.tema, reto.nota);
    Carta.cerrar();
    const resultado = L.anotar(partida, { ...reto, acierto }, IDS);
    partida = resultado.partida;
    if (!acierto) return { acierto, mensaje: "Esta vez no hay ficha." };
    const nombres = resultado.ganadas.map((t) => temaDe(t).nombre).join(" y ");
    return { acierto, mensaje: nombres ? `Ficha conseguida: ${nombres}.` : "Correcto. Esa ficha ya la tenías." };
  }

  const tirarDado = () => 1 + Math.floor(Math.random() * 6);

  /** El jugador del turno tira un dado para el sorteo. @returns {Promise<number>} */
  async function tirarEnSorteo(mensaje) {
    if (L.actual(partida).esMaquina) {
      pintar(mensaje);
      await esperar(PAUSA_MS);
    } else {
      await pedirPulsacion(mensaje, "Tirar el dado");
    }
    pintar("El dado está rodando…");
    const valor = tirarDado();
    await tablero.tirarDados([valor]);
    return valor;
  }

  /** Antes de empezar, cada uno tira un dado: sale el más alto y los empatados repiten. */
  async function sortearSalida() {
    const nombre = (indice) => partida.jugadores[indice].nombre;
    const anotarEnPanel = (indices, nota) => {
      sorteo = { ...sorteo, notas: { ...sorteo.notas, ...Object.fromEntries(indices.map((i) => [i, nota])) } };
    };
    sorteo = { titulo: "¿Quién empieza?", notas: {} };
    let candidatos = partida.jugadores.map((_, indice) => indice);
    let aviso = "Empieza la partida quien saque el número más alto.";
    while (candidatos.length > 1) {
      let tiradas = [];
      for (const indice of candidatos) {
        partida = { ...partida, turno: indice };
        const valor = await tirarEnSorteo(`${aviso} Tira ${nombre(indice)}.`);
        tiradas = [...tiradas, { indice, valor }];
        anotarEnPanel([indice], `Ha sacado ${valor}`);
      }
      const ganadores = L.masAltos(tiradas);
      const mayor = Math.max(...tiradas.map((t) => t.valor));
      if (ganadores.length > 1) {
        aviso = `Empate a ${mayor}: repiten ${new Intl.ListFormat("es").format(ganadores.map(nombre))}.`;
        anotarEnPanel(candidatos, "Fuera del sorteo");
        anotarEnPanel(ganadores, "Empate, repite");
      } else {
        const huboEmpate = aviso.startsWith("Empate");
        aviso = huboEmpate ? `Gana el desempate con un ${mayor}.` : `Ha sacado el número más alto: un ${mayor}.`;
      }
      candidatos = ganadores;
    }
    partida = { ...partida, turno: candidatos[0] };
    sorteo = { ...sorteo, titulo: `Empieza ${nombre(candidatos[0])}` };
    if (partida.jugadores.every((j) => j.esMaquina)) {
      pintar(aviso);
      await esperar(PAUSA_MS * 2);
    } else {
      await pedirPulsacion(aviso, "Empezar la partida");
    }
    sorteo = null;
  }

  async function tirarYMover(mensaje) {
    const jugador = L.actual(partida);
    let cuantos;
    if (jugador.esMaquina) {
      pintar(mensaje);
      await esperar(PAUSA_MS);
      cuantos = L.alAzar([1, 2]);
    } else {
      cuantos = await pedirCuantosDados(mensaje);
    }
    pintar(cuantos === 1 ? "El dado está rodando…" : "Los dados están rodando…");
    const dados = Array.from({ length: cuantos }, tirarDado);
    partida = L.sumarTirada(partida);
    await tablero.tirarDados(dados);
    const destino = jugador.esMaquina
      ? L.destinoMaquina(CASILLAS, jugador, L.destinos(jugador.pos, dados))
      : await pedirDestino(dados);
    pintar(`Ha salido ${contarDados(dados)}. Mueve hasta ${nombreCasilla(CASILLAS[destino.casilla])}.`);
    if (jugador.esMaquina) await esperar(PAUSA_MS);
    await tablero.moverPeon(partida.turno, L.recorrido(jugador.pos, destino));
    partida = L.cambiar(partida, { pos: destino.casilla });
    return L.sonDobles(dados);
  }

  async function turnoNormal() {
    let mensaje = "Elige si tiras uno o dos dados.";
    for (;;) {
      const dobles = await tirarYMover(mensaje);
      const resultado = await resolverCasilla();
      const sigue = L.sigueTirando(partida, { acierto: resultado.acierto, dobles });
      guardar(CLAVE_PARTIDA, sigue ? partida : L.pasarTurno(partida)); // salir y volver no deshace la tirada
      if (L.actual(partida).enFinal) {
        await tablero.moverPeon(partida.turno, ["centro"]);
        await avisar(`${resultado.mensaje} Ya tienes todas las que necesitas: en tu próximo turno juegas la final.`);
        return;
      }
      if (!sigue) {
        await avisar(`${resultado.mensaje} ${resultado.acierto ? "Has hecho las tres tiradas: pasa el turno." : "Pasa el turno."}`);
        return;
      }
      const motivo = resultado.acierto ? "Vuelve a tirar." : "Pero has sacado dobles: vuelve a tirar.";
      mensaje = `${resultado.mensaje} ${motivo}`;
    }
  }

  async function avisar(mensaje) {
    if (!L.actual(partida).esMaquina) return pedirPulsacion(mensaje, "Pasar el turno");
    pintar(mensaje);
    return esperar(PAUSA_MS * 2);
  }

  /** @returns {Promise<boolean>} si el jugador gana la partida */
  async function turnoFinal() {
    const jugador = L.actual(partida);
    const reglas = `La final: ${L.PREGUNTAS_FINAL} preguntas de temas distintos. Con ${L.ACIERTOS_FINAL} aciertos ganas la partida.`;
    if (jugador.esMaquina) {
      pintar(reglas);
      await esperar(PAUSA_MS * 2);
    } else {
      await pedirPulsacion(reglas, "Jugar la final");
    }
    let aciertos = 0;
    const temas = L.barajar(IDS).slice(0, L.PREGUNTAS_FINAL);
    for (const [i, tema] of temas.entries()) {
      if (await preguntar(tema, `Final: ${i + 1} de ${L.PREGUNTAS_FINAL}, ${aciertos} ${aciertos === 1 ? "acierto" : "aciertos"}`)) aciertos++;
      const fallos = i + 1 - aciertos;
      if (L.superaFinal(aciertos) || fallos > L.PREGUNTAS_FINAL - L.ACIERTOS_FINAL) break;
    }
    Carta.cerrar();
    if (L.superaFinal(aciertos)) return true;
    guardar(CLAVE_PARTIDA, L.pasarTurno(partida));
    await avisar("No ha podido ser. En el próximo turno puedes volver a intentar la final.");
    return false;
  }

  function celebrar() {
    const ganador = L.actual(partida);
    guardar(CLAVE_PARTIDA, null);
    Sonido.victoria();
    const otra = boton("Jugar otra partida");
    otra.onclick = () => location.reload();
    pintar("Ha superado la final.", otra);
    panel.querySelector("h2").textContent = `¡${ganador.nombre} gana la partida!`;
    panel.lastElementChild.remove();
    otra.focus();
  }

  /** @param {boolean} esNueva las partidas guardadas ya tienen decidido el turno */
  async function jugar(inicial, esNueva) {
    partida = inicial;
    tablero.ponerPeones(partida.jugadores);
    scrollTo(0, 0);
    try {
      if (esNueva && partida.jugadores.length > 1) await sortearSalida();
      for (;;) {
        guardar(CLAVE_PARTIDA, partida);
        if (L.actual(partida).enFinal) {
          if (await turnoFinal()) return celebrar();
        } else {
          await turnoNormal();
        }
        partida = L.pasarTurno(partida);
      }
    } catch (error) {
      console.error(error);
      Carta.cerrar();
      const recargar = boton("Volver al inicio");
      recargar.onclick = () => location.reload();
      panel.replaceChildren(crear("h2", "", "La partida se ha parado por un error"),
        crear("p", "", "Vuelve al inicio y pulsa «Seguir la partida»: está guardada desde la última tirada."), recargar);
    }
  }

  // --- Pantalla de inicio ---

  function selector(nombre, etiqueta, opciones, elegida) {
    const nodo = crear("select");
    nodo.name = nombre;
    nodo.setAttribute("aria-label", etiqueta);
    opciones.forEach(([valor, texto]) => nodo.add(new Option(texto, valor, false, valor === elegida)));
    return nodo;
  }

  function asiento(i) {
    const fila = crear("div", "asiento");
    const nombre = crear("input");
    Object.assign(nombre, { type: "text", name: `nombre${i}`, maxLength: 16, autocomplete: "off" });
    nombre.setAttribute("aria-label", `Nombre del jugador ${i + 1}`);
    const tipo = selector(`tipo${i}`, `Quién juega en el puesto ${i + 1}`,
      [["persona", "Persona"], ["maquina", "Máquina"], ["nadie", "Nadie"]], ["persona", "maquina"][i] ?? "nadie");
    const nivel = selector(`nivel${i}`, `Dificultad del jugador ${i + 1}`, [["1", "Fácil"], ["2", "Normal"], ["3", "Difícil"]], "2");
    const ajustar = () => {
      nombre.placeholder = `${tipo.value === "maquina" ? "Máquina" : "Jugador"} ${i + 1}`;
      nombre.disabled = nivel.disabled = tipo.value === "nadie";
      fila.classList.toggle("vacio", tipo.value === "nadie");
    };
    tipo.onchange = ajustar;
    ajustar();
    fila.append(peon(COLORES_JUGADOR[i]), nombre, tipo, nivel);
    return fila;
  }

  function grupo(titulo, nombre, opciones, elegida) {
    const campo = crear("fieldset");
    const fila = crear("div", "opciones");
    opciones.forEach(([valor, texto]) => {
      const etiqueta = crear("label");
      const radio = crear("input");
      Object.assign(radio, { type: "radio", name: nombre, value: valor, checked: valor === elegida });
      etiqueta.append(radio, crear("span", "", texto));
      fila.append(etiqueta);
    });
    campo.append(crear("legend", "", titulo), fila);
    return campo;
  }

  function comoSeJuega() {
    const nodo = crear("details");
    const lista = crear("ul");
    [
      "Para empezar, cada jugador tira un dado: sale quien saque el número más alto. Si hay empate, los empatados repiten.",
      "Elige si tiras uno o dos dados y mueve el total exacto, hacia el lado que quieras.",
      "Si aciertas la pregunta, ganas la ficha de ese tema y vuelves a tirar, hasta tres veces por turno. Si tiras dos dados y salen iguales, repites aunque falles.",
      "Comodín: eliges tema. Robo: le quitas una ficha a un rival si aciertas; si no hay nada que robar, eliges tema. Doble: la pregunta vale dos fichas. 50 %: ganas una ayuda que quita dos respuestas y vuelves a tirar.",
      "Al reunir las fichas necesarias vas al centro y ya no te pueden robar. Gana quien acierte 3 de las 4 preguntas de la final.",
      "La dificultad se elige para cada jugador, así pueden jugar juntos mayores y pequeños.",
    ].forEach((regla) => lista.append(crear("li", "", regla)));
    nodo.append(crear("summary", "", "Cómo se juega"), lista);
    return nodo;
  }

  function leerFormulario(formulario) {
    const datos = new FormData(formulario);
    return {
      meta: Number(datos.get("meta")),
      conReloj: datos.get("reloj") === "si",
      jugadores: [0, 1, 2, 3].filter((i) => datos.get(`tipo${i}`) !== "nadie").map((i) => {
        const esMaquina = datos.get(`tipo${i}`) === "maquina";
        const nombre = datos.get(`nombre${i}`).trim() || `${esMaquina ? "Máquina" : "Jugador"} ${i + 1}`;
        return { nombre, esMaquina, nivel: Number(datos.get(`nivel${i}`)) };
      }),
    };
  }

  function mostrarInicio() {
    const titulo = crear("h1");
    titulo.append(rotulo("TETRAVIAL"), crear("span", "oculto", "Tetravial"));
    const formulario = crear("form", "formulario");
    const asientos = crear("fieldset");
    asientos.append(crear("legend", "", "Quién juega"), ...[0, 1, 2, 3].map(asiento));
    const error = crear("p", "error");
    error.setAttribute("role", "alert");
    const empezar = crear("button", "boton", "Empezar la partida");
    formulario.append(asientos,
      grupo("Fichas para llegar a la final", "meta", [["4", "4, corta"], ["7", "7, media"], ["11", "11, larga"]], "4"),
      grupo("Tiempo para contestar", "reloj", [["si", "30 segundos"], ["no", "Sin límite"]], "si"),
      error, empezar);
    formulario.onsubmit = (e) => {
      e.preventDefault();
      const datos = leerFormulario(formulario);
      if (!datos.jugadores.length) {
        error.textContent = "Pon al menos un jugador para empezar.";
        return;
      }
      jugar(L.crearPartida(datos), true);
    };
    const guardada = leer(CLAVE_PARTIDA, (v) => L.partidaValida(v, IDS));
    const partes = [titulo];
    if (guardada) {
      const seguir = boton(`Seguir la partida de ${guardada.jugadores.map((j) => j.nombre).join(", ")}`);
      seguir.onclick = () => jugar(guardada, false);
      partes.push(seguir);
    }
    const proponer = boton("Proponer una pregunta", "boton claro");
    proponer.onclick = () => Proponer.abrir();
    panel.replaceChildren(...partes, formulario, proponer, comoSeJuega());
    tablero.ponerPeones([0, 1, 2, 3].map(() => ({ pos: 0, enFinal: false })));
  }

  const vista = document.getElementById("vista");
  vista.onclick = () => {
    const arriba = document.documentElement.classList.toggle("desde-arriba");
    vista.setAttribute("aria-pressed", String(arriba));
  };
  const sonido = document.getElementById("sonido");
  sonido.setAttribute("aria-pressed", String(Sonido.enSilencio()));
  sonido.onclick = () => sonido.setAttribute("aria-pressed", String(Sonido.alternar()));

  mostrarInicio();
})();
