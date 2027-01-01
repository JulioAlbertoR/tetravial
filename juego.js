// Une las reglas (logica.js) con lo que se ve (tablero.js y carta.js).
(function () {
  const L = Logica;
  const { crear, icono, peon, rotulo, esperar, ESQUINAS, COLORES_JUGADOR } = Tablero;
  const { temaDe } = Carta;
  const { boton, selector, grupo, rango, nivelesDe, nombreNivel, METAS } = Controles;
  const VERSION = Number(new URL(document.currentScript.src).searchParams.get("v"));
  const IDS = TEMAS.map((t) => t.id);
  const PREGUNTAS = Object.fromEntries(IDS.map((id) => [id, L.leerPreguntas(BANCO[id])]));
  const CASILLAS = L.crearTablero(IDS);
  const CLAVE_PARTIDA = "tetravial.partida";
  const CLAVE_USADAS = "tetravial.usadas";
  const PAUSA_MS = 1000;
  const PUESTOS = Array.from({ length: L.MAX_JUGADORES }, (_, i) => i);
  const SEGUNDOS = 30;
  const SEGUNDOS_PARA_TIRAR = 30; // solo a distancia

  const panel = document.getElementById("panel");
  const tablero = Tablero.montar(document.getElementById("tablero"), CASILLAS);
  const voz = document.getElementById("voz"); // lo que oye quien usa lector de pantalla
  let partida = null;
  /** La partida a distancia (mesa.js y online.js), o null si se juega en una sola pantalla. */
  let mesa = null;
  let puntosGanados = {}; // en esta partida: índice del jugador -> puntos
  let contestadaAqui = false; // la última pregunta
  let participa = false; // si aquí se ha decidido algo: volver a una partida online ya jugada no cuenta
  let sinTirar = 0; // turnos seguidos perdidos por no tirar
  let ascenso = null; // { nombre, numero } de quien acaba de subir de rango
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

  const guardarPartida = (valor) => { if (!mesa) guardar(CLAVE_PARTIDA, valor); };

  // --- Decisiones ---

  /** Si el turno es de la persona que está delante de esta pantalla. */
  const meToca = () => !L.actual(partida).esMaquina && (!mesa || mesa.esMio(partida.turno));

  /** Todo lo que no es seguro (azar o elección) pasa por aquí, para que a distancia valga lo mismo para todos. */
  function decidir(persona, maquina, limite = null) {
    const { esMaquina } = L.actual(partida);
    const aqui = () => { participa = true; return persona(); };
    if (mesa) return mesa.decidir({ asiento: partida.turno, esMaquina, persona: aqui, maquina, limite });
    return esMaquina ? maquina() : aqui();
  }
  const sortear = (azar) => decidir(async () => azar(), async () => azar());
  const puestoAlAzar = (lista) => Math.floor(Math.random() * lista.length);

  /** A distancia, las decisiones vienen de otro dispositivo: no se dan por buenas sin mirar. */
  function comprobar(correcta) {
    if (!correcta) throw new Error("Decisión no válida");
  }

  const salir = () => (mesa ? location.assign(location.pathname) : location.reload());

  // --- Rangos ---

  /** Si es una persona que juega en este dispositivo: sus puntos se guardan aquí. */
  const esDeAqui = (indice) => !partida.jugadores[indice].esMaquina && (!mesa || mesa.esMio(indice));

  /** @returns {number | null} */
  function rangoDe(indice) {
    if (esDeAqui(indice)) return Rangos.de(partida.jugadores[indice].nombre)?.numero ?? null;
    const numero = mesa?.rangos[indice];
    return Rangos.esRango(numero) ? numero : null;
  }

  const rivales = () => partida.jugadores.filter((_, i) => i !== partida.turno);

  /** Si ese jugador es el dueño del perfil de este navegador, lo que gana va también a su perfil. */
  function anotarEnPerfil(indice, ganado) {
    if (!esDeAqui(indice) || !Perfil.es(partida.jugadores[indice].nombre)) return;
    Perfil.anotar(ganado);
    Cuenta.guardarPronto();
  }

  function premiar(puntos) {
    if (!puntos) return;
    const { nombre } = L.actual(partida);
    const premio = Rangos.sumar(nombre, puntos);
    if (!premio) return;
    anotarEnPerfil(partida.turno, { puntos });
    puntosGanados = { ...puntosGanados, [partida.turno]: (puntosGanados[partida.turno] ?? 0) + puntos };
    if (premio.sube) ascenso = { nombre, numero: premio.rango.numero };
  }

  function avisoDeAscenso() {
    const nodo = crear("p", "ascenso", `¡${ascenso.nombre} sube de rango! `);
    nodo.append(rango(ascenso.numero));
    return nodo;
  }

  /** Al terminar: lo que ha ganado cada persona de este dispositivo y lo que le falta para subir. */
  function resumenDePuntos() {
    const lista = crear("ul", "resumen");
    Object.entries(puntosGanados).forEach(([indice, puntos]) => {
      const { nombre } = partida.jugadores[indice];
      const { siguiente, faltan } = Rangos.de(nombre);
      const meta = siguiente ? `Le faltan ${faltan} para «${siguiente}».` : "Ya tiene el rango más alto.";
      lista.append(crear("li", "", `${nombre} gana ${puntos} puntos. ${meta}`));
    });
    return lista;
  }

  // --- Panel ---

  function filaJugador(jugador, indice) {
    const fila = crear("li", indice === partida.turno ? "jugador con-turno" : "jugador");
    const progreso = jugador.enFinal ? "En la final" : `${jugador.fichas.length} de ${partida.meta} fichas`;
    const estado = sorteo ? sorteo.notas[indice] ?? "Le falta tirar" : progreso;
    const cuenta = crear("span", "cuenta", estado);
    const corte = crear("small", "corte", "Sin conexión. ");
    corte.hidden = !mesa || mesa.conectado(indice);
    cuenta.prepend(corte);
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
    const numero = rangoDe(indice);
    fila.append(peon(COLORES_JUGADOR[indice]), crear("b", "", jugador.nombre), cuenta, ...(numero ? [rango(numero)] : []),
      ...(jugador.esMaquina ? [crear("small", "rango", nombreNivel(true, jugador.nivel))] : []), fichero);
    return fila;
  }

  /** Alguien se ha ido o ha vuelto: solo cambia su letrero. */
  function pintarConexiones() {
    panel.querySelectorAll(".corte").forEach((corte, i) => { corte.hidden = mesa.conectado(i); });
  }

  const tituloTurno = () => `${mesa && meToca() ? "Te toca," : "Turno de"} ${L.actual(partida).nombre}`;

  /** Pinta el panel: de quién es el turno, qué puede hacer y cómo va cada uno. */
  function pintar(mensaje, ...acciones) {
    const turno = crear("section", "turno");
    const titulo = crear("h2", "", sorteo?.titulo ?? tituloTurno());
    const texto = crear("p", "", mensaje);
    voz.textContent = `${titulo.textContent}. ${mensaje}`;
    turno.append(titulo, texto, ...(ascenso ? [avisoDeAscenso()] : []), ...acciones);
    const lista = crear("ul", "jugadores");
    lista.append(...partida.jugadores.map(filaJugador));
    const fuera = boton("Salir al inicio", "boton claro");
    fuera.onclick = salir; // la partida se guarda tras cada tirada; online, se puede volver a entrar
    panel.replaceChildren(turno, lista, fuera);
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

  /** @returns {Promise<0 | 1 | 2>} cuántos dados quiere tirar; 0 si hay límite y se acaba el tiempo */
  function pedirCuantosDados(mensaje, conLimite) {
    let reloj = null;
    const eleccion = new Promise((seguir) => {
      const fila = crear("div", "tiradas");
      const aviso = crear("p");
      aviso.setAttribute("role", "status");
      if (conLimite) {
        reloj = Carta.crearReloj(SEGUNDOS_PARA_TIRAR,
          () => { aviso.textContent = `Quedan ${Carta.AVISO_SEGUNDOS} segundos para tirar.`; }, () => seguir(0));
      }
      [1, 2].forEach((cuantos) => {
        const accion = boton(cuantos === 1 ? "Tirar 1 dado" : "Tirar 2 dados");
        accion.onclick = () => seguir(cuantos);
        fila.append(accion);
      });
      pintar(mensaje, ...(reloj ? [reloj.barra, aviso] : []), fila);
      fila.firstElementChild.focus({ preventScroll: true });
    });
    return eleccion.finally(() => reloj?.parar());
  }

  // --- Turno ---

  const nombreCasilla = (casilla) =>
    casilla.tipo === "tema" ? temaDe(casilla.tema).nombre : ESQUINAS[casilla.tipo].nombre;

  /** «4», o «4 y 2, total 6». */
  const contarDados = (dados) =>
    dados.length === 1 ? `${dados[0]}` : `${dados[0]} y ${dados[1]}, total ${dados[0] + dados[1]}`;

  /** @returns {Promise<number>} cuál de las opciones */
  function pedirDestino(dados, opciones) {
    const jugador = L.actual(partida);
    const mensaje = `Has sacado ${contarDados(dados)}. Elige hacia qué lado mover.`;
    return new Promise((seguir) => {
      const elegir = (opcion) => seguir(opciones.indexOf(opcion));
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
    if (mesa && !meToca()) pintar("Está eligiendo el tema de su pregunta.");
    const i = await decidir(
      async () => opciones.indexOf(await Carta.elegirTema({ titulo, opciones })), async () => opciones.indexOf(L.temaMaquina(L.actual(partida), opciones)));
    comprobar(opciones[i]);
    return opciones[i];
  }

  async function preguntar(tema, nota) {
    const jugador = L.actual(partida);
    const banco = PREGUNTAS[tema];
    const { i, orden } = await sortear(() => {
      const elegida = L.elegirPregunta(banco, tema, jugador.nivel, usadas);
      usadas = elegida.usadas;
      return { i: banco.indexOf(elegida.pregunta), orden: L.barajar([0, 1, 2, 3]) };
    });
    comprobar(banco[i] && [...orden].sort().join() === "0,1,2,3");
    usadas = [...new Set([...usadas, `${tema}:${i}`])];
    guardar(CLAVE_USADAS, usadas);
    const pregunta = banco[i];
    const todas = [pregunta.correcta, ...pregunta.malas];
    const respuestas = orden.map((n) => todas[n]);
    const responderMaquina = async () => {
      await esperar(L.tiempoDeLectura(pregunta));
      const acierta = L.aciertaMaquina(jugador);
      return { r: respuestas.indexOf(acierta ? pregunta.correcta : L.alAzar(pregunta.malas)), ayuda: false };
    };
    let mia = null; // lo que se ha contestado aquí: ni la máquina ni el repaso de una partida online dan puntos
    const { acierto, gastaAyuda, elegida } = await Carta.preguntar({
      pregunta, respuestas, tema, nota, jugador, interactiva: meToca(), online: Boolean(mesa),
      segundos: mesa ? mesa.segundos : partida.conReloj && SEGUNDOS,
      decidir: (persona) => decidir(async () => (mia = await persona()), responderMaquina),
    });
    contestadaAqui = mia !== null && mia.r === elegida;
    if (contestadaAqui) anotarEnPerfil(partida.turno, { temas: { [tema]: { bien: acierto ? 1 : 0, total: 1 } } });
    if (acierto && contestadaAqui) premiar(Rangos.porAcierto({ dificultad: pregunta.dificultad, rivales: rivales() }));
    if (gastaAyuda && jugador.ayudas > 0) partida = L.cambiar(partida, { ayudas: jugador.ayudas - 1 });
    return acierto;
  }

  /** Decide qué se juega en la casilla. Sin fichas que robar, el robo funciona como comodín. */
  async function prepararReto(casilla) {
    const jugador = L.actual(partida);
    const pendientes = L.faltan(jugador, IDS);
    if (casilla.tipo === "tema") return { tipo: "tema", tema: casilla.tema, nota: jugador.nombre };
    if (casilla.tipo === "doble") {
      const { i, azar } = await sortear(() => ({ i: puestoAlAzar(pendientes), azar: Math.random() }));
      comprobar(pendientes[i] && azar >= 0 && azar < 1);
      return { tipo: "doble", tema: pendientes[i], azar, nota: "Vale dos fichas" };
    }
    if (casilla.tipo === "ayuda") {
      const i = await sortear(() => puestoAlAzar(pendientes));
      comprobar(pendientes[i]);
      return { tipo: "ayuda", tema: pendientes[i], nota: "Si aciertas, ganas un 50 %" };
    }
    const botin = casilla.tipo === "robo" ? L.robables(partida) : [];
    if (botin.length) {
      const elegida = await elegirTema("¿Qué ficha quieres robar?",
        botin.map((b) => {
          const { nombre, enFinal } = partida.jugadores[b.victima];
          return { ...b, enFinal, detalle: enFinal ? `${nombre}, que está en el centro` : nombre };
        }));
      return { tipo: "robo", ...elegida, nota: `Robo a ${partida.jugadores[elegida.victima].nombre}` };
    }
    const { tema } = await elegirTema("Elige el tema de tu pregunta", pendientes.map((t) => ({ tema: t })));
    return { tipo: "comodin", tema, nota: "Comodín" };
  }

  /** @returns {Promise<{ acierto: boolean, mensaje: string }>} */
  async function resolverCasilla() {
    const casilla = CASILLAS[L.actual(partida).pos];
    const reto = await prepararReto(casilla);
    const acierto = await preguntar(reto.tema, reto.nota);
    Carta.cerrar();
    const resultado = L.anotar(partida, { ...reto, acierto }, IDS, () => reto.azar);
    const rival = partida.jugadores[reto.victima];
    partida = resultado.partida;
    if (!acierto) return { acierto, mensaje: reto.tipo === "ayuda" ? "Esta vez no hay ayuda." : "Esta vez no hay ficha." };
    if (reto.tipo === "ayuda") return { acierto, mensaje: "Ganas una ayuda para quitar dos respuestas." };
    const nombres = resultado.ganadas.map((t) => temaDe(t).nombre).join(" y ");
    const mensaje = nombres ? `Ficha conseguida: ${nombres}.` : "Correcto. Esa ficha ya la tenías.";
    if (!rival?.enFinal || partida.jugadores[reto.victima].enFinal) return { acierto, mensaje };
    const expulsion = `${mensaje} ${rival.nombre} pierde su sitio en el centro.`;
    pintar(expulsion);
    await tablero.moverPeon(reto.victima, [rival.pos]);
    return { acierto, mensaje: expulsion };
  }

  const tirarDado = () => 1 + Math.floor(Math.random() * 6);
  const esDado = (n) => Number.isInteger(n) && n >= 1 && n <= 6;

  /** A distancia se avisa de cada turno, porque quien espera puede no estar mirando. */
  function sonarTurno() {
    if (!mesa) return;
    if (meToca()) Sonido.miTurno(); else Sonido.turnoAjeno();
  }

  /** El jugador del turno tira un dado para el sorteo. @returns {Promise<number>} */
  async function tirarEnSorteo(mensaje) {
    sonarTurno();
    if (!meToca()) pintar(mensaje);
    const valor = await decidir(
      async () => { await pedirPulsacion(mensaje, "Tirar el dado"); return tirarDado(); },
      async () => { await esperar(PAUSA_MS); return tirarDado(); });
    comprobar(esDado(valor));
    pintar("El dado está rodando…");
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
    if (mesa || partida.jugadores.every((j) => j.esMaquina)) {
      pintar(aviso);
      await esperar(PAUSA_MS * 2);
    } else {
      await pedirPulsacion(aviso, "Empezar la partida");
    }
    sorteo = null;
  }

  /** @returns {Promise<{ perdido?: boolean, dobles?: boolean }>} «perdido» si a distancia no ha tirado a tiempo */
  async function tirarYMover(mensaje) {
    const jugador = L.actual(partida);
    const tirar = (cuantos) => Array.from({ length: cuantos }, tirarDado);
    if (!meToca()) pintar(mensaje);
    // Si nadie ha tirado en toda una ronda no se pierden más turnos: una sala olvidada no acabaría nunca.
    const conLimite = Boolean(mesa) && sinTirar < partida.jugadores.length;
    const dados = await decidir(
      async () => tirar(await pedirCuantosDados(mensaje, conLimite)),
      async () => { await esperar(PAUSA_MS); return tirar(L.dadosMaquina(jugador)); },
      conLimite ? { ms: SEGUNDOS_PARA_TIRAR * 1000, valor: [] } : null);
    if (conLimite && Array.isArray(dados) && !dados.length) {
      sinTirar++;
      return { perdido: true };
    }
    sinTirar = 0;
    comprobar([1, 2].includes(dados.length) && dados.every(esDado));
    pintar(dados.length === 1 ? "El dado está rodando…" : "Los dados están rodando…");
    partida = L.sumarTirada(partida);
    await tablero.tirarDados(dados);

    const opciones = L.destinos(jugador.pos, dados);
    if (!meToca()) pintar(`Ha salido ${contarDados(dados)}.`);
    const elegido = await decidir(
      () => pedirDestino(dados, opciones),
      async () => opciones.indexOf(L.destinoMaquina(CASILLAS, jugador, opciones)));
    tablero.ofrecer([], null);
    opciones.forEach((o) => tablero.senalar(o.casilla, false));
    const destino = opciones[elegido];
    comprobar(destino);
    pintar(`Ha salido ${contarDados(dados)}. Mueve hasta ${nombreCasilla(CASILLAS[destino.casilla])}.`);
    if (!meToca()) await esperar(PAUSA_MS);
    await tablero.moverPeon(partida.turno, L.recorrido(jugador.pos, destino));
    partida = L.cambiar(partida, { pos: destino.casilla });
    return { dobles: L.sonDobles(dados) };
  }

  async function turnoNormal() {
    let mensaje = "Elige si tiras uno o dos dados.";
    for (;;) {
      const { perdido, dobles } = await tirarYMover(mensaje);
      if (perdido) return avisar(`Han pasado ${SEGUNDOS_PARA_TIRAR} segundos sin tirar: pierde el turno.`);
      const resultado = await resolverCasilla();
      const sigue = L.sigueTirando(partida, { acierto: resultado.acierto, dobles });
      guardarPartida(sigue ? partida : L.pasarTurno(partida)); // salir y volver no deshace la tirada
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

  /** A distancia no hace falta pulsar: los demás están esperando. */
  async function avisar(mensaje, textoBoton = "Pasar el turno") {
    if (!mesa && meToca()) return pedirPulsacion(mensaje, textoBoton);
    pintar(mensaje);
    return esperar(PAUSA_MS * 2);
  }

  /** @returns {Promise<boolean>} si el jugador gana la partida */
  async function turnoFinal() {
    const reglas = `La final: ${L.PREGUNTAS_FINAL} preguntas de temas distintos. Con ${L.ACIERTOS_FINAL} aciertos ganas la partida.`;
    await avisar(reglas, "Jugar la final");
    let aciertos = 0;
    const temas = await sortear(() => L.barajar(IDS).slice(0, L.PREGUNTAS_FINAL));
    comprobar(temas.length === L.PREGUNTAS_FINAL && temas.every((t) => IDS.includes(t)));
    for (const [i, tema] of temas.entries()) {
      if (await preguntar(tema, `Final: ${i + 1} de ${L.PREGUNTAS_FINAL}, ${aciertos} ${aciertos === 1 ? "acierto" : "aciertos"}`)) aciertos++;
      const fallos = i + 1 - aciertos;
      if (L.superaFinal(aciertos) || fallos > L.PREGUNTAS_FINAL - L.ACIERTOS_FINAL) break;
    }
    Carta.cerrar();
    if (L.superaFinal(aciertos)) return true;
    guardarPartida(L.pasarTurno(partida));
    await avisar("No ha podido ser. En el próximo turno puedes volver a intentar la final.");
    return false;
  }

  /** Al terminar a distancia: quien creó la sala la vuelve a abrir y los demás entran solos. */
  function otraEnLaSala() {
    const nota = crear("p", "nota");
    nota.setAttribute("role", "status");
    if (mesa.soyAnfitrion) {
      const abrir = boton("Otra partida en esta sala");
      abrir.onclick = async () => {
        abrir.disabled = true;
        nota.textContent = "Abriendo la sala…";
        if (await mesa.reabrir()) return;
        nota.textContent = "No se ha podido abrir la sala. Comprueba tu conexión y vuelve a intentarlo.";
        abrir.disabled = false;
      };
      return [abrir, nota];
    }
    const explicar = () => { nota.textContent = mesa.esperaDeSala(); };
    mesa.alCambiar(() => { pintarConexiones(); explicar(); });
    explicar();
    return [nota];
  }

  function celebrar() {
    const ganador = L.actual(partida);
    guardarPartida(null);
    mesa?.terminar();
    Aplicacion.mantenerPantalla(false);
    if (contestadaAqui) premiar(Rangos.porGanar({ meta: partida.meta, nivel: ganador.nivel, rivales: rivales() }));
    const delPerfil = partida.jugadores.findIndex((j, i) => esDeAqui(i) && Perfil.es(j.nombre));
    if (participa && delPerfil >= 0) anotarEnPerfil(delPerfil, { jugadas: 1, ganadas: delPerfil === partida.turno ? 1 : 0 });
    Cuenta.sincronizar();
    Sonido.victoria();
    const otra = boton("Jugar otra partida");
    otra.onclick = salir;
    pintar("Ha superado la final.", resumenDePuntos(), ...(mesa ? otraEnLaSala() : [otra]));
    panel.querySelector("h2").textContent = `¡${ganador.nombre} gana la partida!`;
    if (!mesa) panel.lastElementChild.remove(); // «Salir al inicio» haría lo mismo
    panel.querySelector(".turno .boton")?.focus({ preventScroll: true }); // que se vea el tablero
    tablero.celebrar(partida.turno, ganador.nombre);
  }

  /** @param {boolean} esNueva las partidas guardadas ya tienen decidido el turno */
  async function jugar(inicial, esNueva, mesaOnline = null) {
    mesa = mesaOnline;
    mesa?.alCambiar(pintarConexiones);
    Aplicacion.mantenerPantalla(true);
    partida = inicial;
    tablero.ponerPeones(partida.jugadores);
    scrollTo(0, 0);
    try {
      if (esNueva && partida.jugadores.length > 1) await sortearSalida();
      for (;;) {
        guardarPartida(partida);
        ascenso = null;
        sonarTurno();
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
      recargar.onclick = salir;
      panel.replaceChildren(crear("h2", "", "La partida se ha parado por un error"),
        crear("p", "", mesa ? "Vuelve al inicio, pulsa «Jugar online» y entra otra vez con el mismo código."
          : "Vuelve al inicio y pulsa «Seguir la partida»: está guardada desde la última tirada."), recargar);
    }
  }

  // --- Pantalla de inicio ---

  function asiento(i) {
    const fila = crear("div", "asiento");
    const nombre = crear("input");
    Object.assign(nombre, { type: "text", name: `nombre${i}`, maxLength: 16, autocomplete: "off" });
    nombre.setAttribute("aria-label", `Nombre del jugador ${i + 1}`);
    const tipo = selector(`tipo${i}`, `Quién juega en el puesto ${i + 1}`,
      [["persona", "Persona"], ["maquina", "Máquina"], ["nadie", "Nadie"]], ["persona", "maquina"][i] ?? "nadie");
    const nivel = crear("div", "nivel");
    const elegidos = { persona: "2", maquina: "2" }; // cada tipo recuerda el suyo
    const ponerNiveles = () => {
      const esMaquina = tipo.value === "maquina";
      const clase = esMaquina ? "maquina" : "persona";
      const lista = selector(`nivel${i}`, `${esMaquina ? "Nivel de la máquina" : "Dificultad del jugador"} ${i + 1}`,
        nivelesDe(esMaquina), elegidos[clase]);
      lista.onchange = () => { elegidos[clase] = lista.value; };
      nivel.replaceChildren(lista);
    };
    const ajustar = () => {
      ponerNiveles();
      nombre.placeholder = `${tipo.value === "maquina" ? "Máquina" : "Jugador"} ${i + 1}`;
      nombre.disabled = nivel.firstChild.disabled = tipo.value === "nadie";
      fila.classList.toggle("vacio", tipo.value === "nadie");
    };
    const suRango = crear("div", "su-rango");
    const mostrarRango = () => {
      const conocido = tipo.value === "persona" ? Rangos.de(nombre.value) : null;
      suRango.replaceChildren(...(conocido?.puntos ? [rango(conocido.numero, `, ${conocido.puntos} puntos`)] : []));
    };
    tipo.onchange = () => { ajustar(); mostrarRango(); };
    nombre.oninput = mostrarRango;
    ajustar();
    if (i === 0) nombre.value = Perfil.leer()?.nombre ?? "";
    mostrarRango();
    fila.append(peon(COLORES_JUGADOR[i]), nombre, tipo, nivel, suRango);
    return fila;
  }

  function comoSeJuega() {
    const nodo = crear("details");
    const lista = crear("ul");
    [
      "Para empezar, cada jugador tira un dado: sale quien saque el número más alto. Si hay empate, los empatados repiten.",
      "Elige si tiras uno o dos dados y mueve el total exacto, hacia el lado que quieras.",
      "Si aciertas la pregunta, ganas la ficha de ese tema y vuelves a tirar, hasta tres veces por turno. Si tiras dos dados y salen iguales, repites aunque falles.",
      "Comodín: eliges tema. Robo: le quitas una ficha a un rival si aciertas; si no hay nada que robar, eliges tema. Doble: la pregunta vale dos fichas. 50 %: te toca una pregunta de un tema que te falta; si aciertas, no ganas la ficha, sino una ayuda que quita dos respuestas y que guardas hasta que la uses.",
      "Al reunir las fichas necesarias vas al centro y en tu próximo turno juegas la final. Gana quien acierte 3 de las 4 preguntas. Si antes te roban una ficha y ya no te llegan, vuelves a tu última casilla.",
      "Para jugar cada uno desde su móvil, pulsa «Jugar online», crea una sala y comparte el enlace. Si alguien se desconecta, la máquina juega por él hasta que vuelva. Da igual que unos usen la aplicación y otros el navegador.",
      `En las partidas online hay ${SEGUNDOS_PARA_TIRAR} segundos para tirar los dados. Si se acaban, pierdes el turno.`,
      "La dificultad se elige para cada jugador, así pueden jugar juntos mayores y pequeños. En «Muy difícil» solo salen preguntas para expertos.",
      "Las máquinas tienen cuatro niveles. Empanado falla mucho y mueve sin pensar; Espabilado acierta algo más de la mitad; Humano acierta tres de cada cuatro, y Demente casi nunca falla y, si puede, le roba a quien ya está en el centro.",
      "Al terminar una partida online, quien creó la sala puede abrir otra con la misma gente.",
    ].forEach((regla) => lista.append(crear("li", "", regla)));
    nodo.append(crear("summary", "", "Cómo se juega"), lista);
    return nodo;
  }

  function listaDeRangos() {
    const nodo = crear("details");
    const lista = crear("ol", "rangos");
    Rangos.RANGOS.forEach(({ numero, desde }) => {
      const fila = crear("li");
      fila.append(rango(numero), crear("span", "cuenta", `${desde.toLocaleString("es")} puntos`));
      lista.append(fila);
    });
    const { POR_ACIERTO, POR_GANAR } = Rangos;
    const reglas = crear("ul", "nota");
    [
      `Cada acierto da ${POR_ACIERTO[1]} puntos si la pregunta es fácil, ${POR_ACIERTO[2]} si es normal, ${POR_ACIERTO[3]} si es difícil y ${POR_ACIERTO[4]} si es muy difícil.`,
      `Ganar da ${POR_GANAR[4]} puntos en una partida corta, ${POR_GANAR[7]} en una media y ${POR_GANAR[11]} en una larga. Con dificultad normal es la mitad más; en difícil, el doble, y en muy difícil, el triple.`,
      "Si juegas contra alguna persona, todo vale el doble que contra máquinas.",
      "Nunca se baja de rango.",
      "Escribe siempre el mismo nombre: los puntos van con él y se guardan en este navegador. Con un perfil los tienes en todos tus dispositivos.",
    ].forEach((regla) => reglas.append(crear("li", "", regla)));
    nodo.append(crear("summary", "", "Los 12 rangos"),
      reglas, lista);
    return nodo;
  }

  function leerFormulario(formulario) {
    const datos = new FormData(formulario);
    return {
      meta: Number(datos.get("meta")),
      conReloj: datos.get("reloj") === "si",
      jugadores: PUESTOS.filter((i) => datos.get(`tipo${i}`) !== "nadie").map((i) => {
        const esMaquina = datos.get(`tipo${i}`) === "maquina";
        const nombre = datos.get(`nombre${i}`).trim() || `${esMaquina ? "Máquina" : "Jugador"} ${i + 1}`;
        return { nombre, esMaquina, nivel: Number(datos.get(`nivel${i}`)) };
      }),
    };
  }

  function abrirOnline() {
    Online.abrir({
      panel, version: VERSION, codigo: new URLSearchParams(location.search).get("sala") ?? "",
      alEmpezar: (inicial, mesaOnline) => jugar(inicial, true, mesaOnline),
    });
  }

  function mostrarInicio() {
    const titulo = crear("h1");
    titulo.append(rotulo("TETRAVIAL"), crear("span", "oculto", "Tetravial"));
    const formulario = crear("form", "formulario");
    const asientos = crear("fieldset");
    asientos.append(crear("legend", "", "Quién juega"), ...PUESTOS.map(asiento));
    const error = crear("p", "error");
    error.setAttribute("role", "alert");
    const empezar = crear("button", "boton", "Empezar la partida");
    formulario.append(asientos,
      grupo("Fichas para llegar a la final", "meta", METAS, "4"),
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
    const online = boton("Jugar online", "boton claro");
    online.onclick = abrirOnline;
    const proponer = boton("Proponer una pregunta", "boton claro");
    proponer.onclick = () => Proponer.abrir();
    const perfil = Perfil.leer();
    const cuenta = boton(perfil ? `Mi perfil: ${perfil.nombre}` : "Guardar mi progreso", "boton claro");
    cuenta.onclick = () => Cuenta.abrir();
    const clasificacion = boton("Clasificación", "boton claro");
    clasificacion.onclick = () => Clasificacion.abrir();
    panel.replaceChildren(...partes, formulario, online, cuenta, clasificacion, Aplicacion.botonInstalar(), proponer, comoSeJuega(), listaDeRangos(),
      Informacion.botones({ version: VERSION, preguntas: Object.values(PREGUNTAS).flat().length }));
    tablero.ponerPeones(PUESTOS.map(() => ({ pos: 0, enFinal: false })));
  }

  mostrarInicio();
  Cuenta.iniciar({
    usadas: () => usadas,
    alTraerUsadas: (vistas) => {
      usadas = [...new Set([...usadas, ...vistas])];
      guardar(CLAVE_USADAS, usadas);
    },
    alCambiar: mostrarInicio, // la ventana del perfil solo se abre desde el inicio
    alSincronizar: () => panel.querySelectorAll("[name^=nombre]").forEach((nombre) => nombre.oninput()),
  });
  if (new URLSearchParams(location.search).has("sala")) abrirOnline(); // enlace compartido
})();
