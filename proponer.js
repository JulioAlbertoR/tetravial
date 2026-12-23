// Ventana para mandar una pregunta propia. Llega a un formulario de Google y no entra en el juego hasta revisarla.
(function (raiz) {
  const { crear } = Tablero;
  const BUZON = "https://docs.google.com/forms/d/e/1FAIpQLScP8W2xS5eujpdbee3FrCVqqfvYXKhh4Jb_L6YpnkMjyqSAfQ/formResponse";
  const CAMPO = "entry.1994434888";
  const CLAVE_ENVIOS = "tetravial.envios";
  const ENVIOS_POR_DIA = 10;
  const IDS = TEMAS.map((t) => t.id);
  const dialogo = document.getElementById("proponer");

  const hoy = () => new Date().toLocaleDateString("sv");

  function enviosDeHoy() {
    try {
      const { dia, cuantos } = JSON.parse(localStorage.getItem(CLAVE_ENVIOS)) ?? {};
      return dia === hoy() && Number.isInteger(cuantos) ? cuantos : 0;
    } catch {
      return 0; // guardado ilegible o navegador sin almacenamiento
    }
  }

  function apuntarEnvio() {
    try {
      localStorage.setItem(CLAVE_ENVIOS, JSON.stringify({ dia: hoy(), cuantos: enviosDeHoy() + 1 }));
    } catch (error) {
      console.warn("No se ha podido apuntar el envío", error); // solo sirve para el límite diario
    }
  }

  function campo(etiqueta, control) {
    const nodo = crear("label", "campo");
    nodo.append(crear("span", "", etiqueta), control);
    return nodo;
  }

  function entrada(nombre, maximo) {
    const nodo = crear("input");
    Object.assign(nodo, { type: "text", name: nombre, maxLength: maximo, autocomplete: "off", required: true });
    return nodo;
  }

  function selector(nombre, opciones) {
    const nodo = crear("select");
    nodo.name = nombre;
    opciones.forEach(([valor, texto]) => nodo.add(new Option(texto, valor)));
    return nodo;
  }

  function botonCerrar(texto) {
    const nodo = crear("button", "boton claro", texto);
    nodo.type = "button";
    nodo.onclick = () => dialogo.close();
    return nodo;
  }

  function mostrar(titulo, ...partes) {
    const cuerpo = crear("div", "carta-cuerpo");
    const cabecera = crear("h2", "", titulo);
    cabecera.id = "proponer-titulo";
    cabecera.tabIndex = -1;
    cuerpo.append(cabecera, ...partes);
    dialogo.replaceChildren(cuerpo);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
    cabecera.focus();
  }

  function mostrarGracias() {
    const otra = crear("button", "boton", "Proponer otra");
    otra.type = "button";
    otra.onclick = abrir;
    const pie = crear("div", "carta-pie");
    pie.append(botonCerrar("Volver al juego"), otra);
    mostrar("Pregunta enviada", crear("p", "", "Gracias. La revisaremos y, si está bien, aparecerá en el juego."), pie);
  }

  function leerFormulario(formulario) {
    const datos = new FormData(formulario);
    return Propuestas.ordenar({
      tema: datos.get("tema"), dificultad: datos.get("dificultad"), texto: datos.get("texto"),
      correcta: datos.get("correcta"), malas: datos.getAll("mala"),
    });
  }

  /** Google no deja leer su respuesta desde otra web: solo se sabe si ha habido conexión. */
  const enviar = (propuesta) => fetch(BUZON, {
    method: "POST", mode: "no-cors", credentials: "omit",
    body: new URLSearchParams({ [CAMPO]: Propuestas.escribir(propuesta) }),
  });

  function abrir() {
    if (enviosDeHoy() >= ENVIOS_POR_DIA) {
      mostrar("Ya has enviado muchas hoy", crear("p", "", `Se pueden proponer ${ENVIOS_POR_DIA} preguntas al día. Vuelve mañana con más.`), botonCerrar("Volver al juego"));
      return;
    }
    const formulario = crear("form", "propuesta");
    formulario.noValidate = true; // los avisos los damos en el propio formulario
    const error = crear("p", "error");
    error.setAttribute("role", "alert");
    const mandar = crear("button", "boton", "Enviar la pregunta");
    const fila = crear("div", "dos");
    fila.append(
      campo("Tema", selector("tema", [["", "Elige uno"], ...TEMAS.map((t) => [t.id, t.nombre])])),
      campo("Dificultad", selector("dificultad", [["1", "Fácil"], ["2", "Normal"], ["3", "Difícil"]])));
    const malas = crear("fieldset");
    malas.append(crear("legend", "", "Tres respuestas falsas"), ...[1, 2, 3].map((n) => {
      const nodo = entrada("mala", Propuestas.RESPUESTA_MAX);
      nodo.setAttribute("aria-label", `Respuesta falsa ${n}`);
      return nodo;
    }));
    const pie = crear("div", "carta-pie");
    pie.append(botonCerrar("Cancelar"), mandar);
    formulario.append(fila,
      campo("Pregunta", entrada("texto", Propuestas.PREGUNTA_MAX)),
      campo("Respuesta correcta", entrada("correcta", Propuestas.RESPUESTA_MAX)), malas,
      crear("p", "nota", "Se revisa antes de publicarse y puede corregirse. Se guarda en un formulario de Google, sin tu nombre: no escribas datos personales tuyos ni de nadie."),
      error, pie);

    formulario.onsubmit = async (e) => {
      e.preventDefault();
      const propuesta = leerFormulario(formulario);
      const existentes = propuesta.tema ? Logica.leerPreguntas(BANCO[propuesta.tema]).map((p) => p.texto) : [];
      error.textContent = Propuestas.problema(propuesta, IDS, existentes) ?? "";
      if (error.textContent) return;
      mandar.disabled = true;
      mandar.textContent = "Enviando…";
      try {
        await enviar(propuesta);
      } catch (fallo) {
        console.error(fallo);
        error.textContent = "No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.";
        mandar.disabled = false;
        mandar.textContent = "Enviar la pregunta";
        return;
      }
      apuntarEnvio();
      if (dialogo.open) mostrarGracias();
    };
    mostrar("Propón una pregunta", formulario);
  }

  raiz.Proponer = { abrir };
})(globalThis);
