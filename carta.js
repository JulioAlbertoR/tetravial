// La carta que se levanta del tablero: preguntas y elección de tema.
(function (raiz) {
  const { crear, icono, esperar } = Tablero;
  const AVISO_SEGUNDOS = 10;
  const LEE_MS = 3000;
  const LEE_ONLINE_MS = 6000; // a distancia no se puede tener esperando a los demás
  const temaDe = (id) => TEMAS.find((t) => t.id === id);
  const dialogo = document.getElementById("carta");

  // La carta no se puede cerrar sin contestar.
  dialogo.addEventListener("cancel", (e) => e.preventDefault());
  dialogo.addEventListener("keydown", (e) => { if (e.key === "Escape") e.preventDefault(); });

  // Algunos móviles la cierran igualmente con el gesto de volver: se levanta otra vez.
  let enJuego = false;
  dialogo.addEventListener("close", () => { if (enJuego) dialogo.showModal(); });

  function cabecera(tema, nota) {
    const nodo = crear("div", "carta-tema");
    nodo.style.background = tema.color;
    nodo.append(icono(tema.icono), crear("span", "", tema.nombre), crear("span", "", nota));
    return nodo;
  }

  function abrir(...partes) {
    enJuego = true;
    dialogo.replaceChildren(...partes);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
    const titulo = dialogo.querySelector("h2");
    titulo.id = "carta-titulo";
    titulo.tabIndex = -1;
    titulo.focus();
  }

  const pulsar = (boton) => new Promise((seguir) => { boton.onclick = () => seguir(); });

  /** Barra que se vacía; avisa cuando queda poco y al llegar a cero. Se para con parar(). */
  function crearReloj(segundos, alQuedarPoco, alAcabar) {
    const barra = crear("div", "reloj");
    const nivel = crear("i");
    barra.append(nivel);
    const fin = performance.now() + segundos * 1000;
    let avisado = false;
    const pulso = setInterval(() => {
      const queda = Math.max(0, fin - performance.now());
      if (!avisado && queda <= AVISO_SEGUNDOS * 1000) {
        avisado = true;
        alQuedarPoco();
      }
      nivel.style.transform = `scaleX(${queda / (segundos * 1000)})`;
      if (queda > 0) return;
      clearInterval(pulso);
      alAcabar();
    }, 100);
    return { barra, parar: () => clearInterval(pulso) };
  }

  /**
   * Muestra una pregunta y devuelve si se ha acertado y si se gastó una ayuda.
   * «interactiva» es que contesta quien está delante; «decidir» recibe cómo preguntarle y devuelve la respuesta
   * que vale: su posición en la lista (-1 si se acabó el tiempo) y si gastó la ayuda.
   * @param {{ pregunta: { texto: string, correcta: string, malas: string[] }, respuestas: string[], tema: string,
   *           nota: string, jugador: Jugador, segundos: number, interactiva: boolean, online: boolean,
   *           decidir: (persona: () => Promise<{ r: number, ayuda: boolean }>) => Promise<{ r: number, ayuda: boolean }> }} datos
   * @returns {Promise<{ acierto: boolean, gastaAyuda: boolean }>}
   */
  async function preguntar({ pregunta, respuestas, tema, nota, jugador, segundos, interactiva, online, decidir }) {
    const lista = crear("div", "respuestas");
    const pie = crear("div", "carta-pie");
    const aviso = crear("p");
    aviso.setAttribute("role", "status");
    const cuerpo = crear("div", "carta-cuerpo");
    pie.append(aviso);
    cuerpo.append(crear("h2", "", pregunta.texto), lista, pie);

    let gastaAyuda = false;
    let elegir;
    const eleccion = new Promise((seguir) => { elegir = seguir; });
    const botones = respuestas.map((texto) => {
      const boton = crear("button", "", texto);
      boton.type = "button";
      boton.disabled = !interactiva;
      // El segundo toque de un doble clic en la carta anterior no cuenta como respuesta.
      boton.onclick = (e) => { if (e.detail <= 1) elegir({ r: respuestas.indexOf(texto), ayuda: gastaAyuda }); };
      lista.append(boton);
      return boton;
    });

    const reloj = segundos && interactiva ? crearReloj(segundos,
      () => { aviso.textContent = `Quedan ${AVISO_SEGUNDOS} segundos.`; }, () => elegir({ r: -1, ayuda: gastaAyuda })) : null;
    const ayuda = crear("button", "boton claro", `Quitar dos respuestas (${jugador.ayudas})`);
    if (interactiva && jugador.ayudas > 0) {
      ayuda.type = "button";
      ayuda.onclick = () => {
        gastaAyuda = true;
        const fuera = Logica.barajar(pregunta.malas).slice(0, 2);
        botones.filter((b) => fuera.includes(b.textContent)).forEach((b) => {
          b.disabled = true;
          b.classList.add("descartada");
        });
        ayuda.remove();
        dialogo.querySelector("h2").focus();
      };
      pie.append(ayuda);
    }

    abrir(cabecera(temaDe(tema), nota), ...(reloj ? [reloj.barra] : []), cuerpo);

    if (!interactiva) aviso.textContent = `${jugador.nombre} está pensando…`;

    const decision = await decidir(() => eleccion);
    const elegida = respuestas[decision.r];
    reloj?.parar();
    ayuda.remove();
    const acierto = elegida === pregunta.correcta;
    botones.forEach((boton) => {
      boton.disabled = true;
      if (boton.textContent === pregunta.correcta) {
        boton.classList.add("buena");
        boton.append(crear("span", "", "Correcta"));
      } else if (boton.textContent === elegida) {
        boton.classList.add("mala");
        boton.append(crear("span", "", "Fallo"));
      }
    });
    if (acierto) Sonido.acierto(); else Sonido.fallo();
    aviso.textContent = acierto ? "¡Respuesta correcta!"
      : `${elegida === undefined ? "Se acabó el tiempo. Era" : "La respuesta era"}: ${pregunta.correcta}.`;

    if (!interactiva) {
      await esperar(LEE_MS);
    } else {
      const seguir = crear("button", "boton", "Continuar");
      seguir.type = "button";
      pie.append(seguir);
      seguir.focus();
      await Promise.race([pulsar(seguir), ...(online ? [esperar(LEE_ONLINE_MS)] : [])]);
    }
    return { acierto, gastaAyuda: decision.ayuda, elegida: decision.r };
  }

  /**
   * Deja elegir entre varios temas.
   * @template {{ tema: string, detalle?: string }} T
   * @param {{ titulo: string, opciones: T[] }} datos
   * @returns {Promise<T>}
   */
  function elegirTema({ titulo, opciones }) {
    return new Promise((seguir) => {
      const cuerpo = crear("div", "carta-cuerpo");
      const lista = crear("div", "temas");
      opciones.forEach((opcion) => {
        const tema = temaDe(opcion.tema);
        const boton = crear("button");
        boton.type = "button";
        boton.style.background = tema.color;
        boton.append(icono(tema.icono), crear("span", "", opcion.detalle ? `${tema.nombre}, de ${opcion.detalle}` : tema.nombre));
        boton.onclick = () => seguir(opcion);
        lista.append(boton);
      });
      cuerpo.append(crear("h2", "", titulo), lista);
      abrir(cuerpo);
    });
  }

  function cerrar() {
    enJuego = false;
    if (dialogo.open) dialogo.close();
  }

  raiz.Carta = { preguntar, elegirTema, cerrar, crearReloj, AVISO_SEGUNDOS, temaDe };
})(globalThis);
