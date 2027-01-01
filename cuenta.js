// Ventana del perfil: entrar con Google, ver el progreso, cambiar el nombre, salir o borrarlo todo. También lo sube a la nube.
(function (raiz) {
  const { crear, icono } = Tablero;
  const { boton, rango, mostrarEn } = Controles;
  const ESPERA_MS = 4000; // junta varios aciertos seguidos en una sola subida
  const NOMBRE_MAX = 16;
  const AVISOS = {
    "auth/popup-closed-by-user": "",
    "auth/cancelled-popup-request": "",
    "auth/popup-blocked": "El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y vuelve a intentarlo.",
    "auth/user-mismatch": "Esa no es la cuenta de Google de este perfil.",
    "auth/operation-not-allowed": "Los perfiles todavía no están activados.",
    PERMISSION_DENIED: "La nube no lo ha permitido. Cierra el perfil, vuelve a abrirlo y prueba otra vez.",
    "auth/unauthorized-domain": "Los perfiles no están activados en esta página.",
  };
  const SIN_CONEXION = "No se ha podido conectar. Comprueba tu conexión y vuelve a intentarlo.";

  const dialogo = document.getElementById("perfil");
  let juego = null; // { usadas, alTraerUsadas, alCambiar, alSincronizar }
  let usadasTraidas = false;
  let enCurso = null;
  let aviso = 0;

  // --- Nube ---

  /** @returns {Promise<"guardado" | "fuera" | "borrado">} «fuera»: hay que volver a entrar con Google */
  async function subir() {
    const perfil = Perfil.leer();
    const { uid } = perfil;
    if (await Nube.quienHaEntrado() !== uid) return "fuera";
    const seCrea = perfil.renombrado || Boolean(perfil.envio?.nombre);
    if (!usadasTraidas) {
      const nube = await Nube.leerPerfil(uid);
      if (!nube && !seCrea) { // se borró desde otro dispositivo: no se vuelve a crear
        Perfil.cerrar();
        await Nube.salir();
        juego.alCambiar();
        return "borrado";
      }
      juego.alTraerUsadas(Perfil.desagruparUsadas(nube?.usadas));
      usadasTraidas = true;
    } else if (!Perfil.faltaSubir(perfil)) {
      return "guardado";
    }
    const envio = Perfil.prepararEnvio();
    const usadas = Perfil.agruparUsadas(juego.usadas());
    const nube = await Nube.cambiarPerfil(uid, (actual) => Perfil.fusionar(actual, envio, usadas));
    if (Perfil.leer()?.uid === uid) Perfil.confirmar(nube); // puede haber cerrado sesión mientras tanto
    await ponerAlDiaPuesto(uid, nube);
    juego.alSincronizar();
    return "guardado";
  }

  /** Solo si ya había querido aparecer. Si falla, el progreso está a salvo y se corrige en la próxima subida. */
  async function ponerAlDiaPuesto(uid, { nombre, puntos }) {
    try {
      if (!await Nube.estaEnClasificacion(uid)) return;
      if (Propuestas.nombreValido(nombre)) await Nube.ponerEnClasificacion(uid, { nombre, puntos });
      else await Nube.quitarDeClasificacion(uid);
    } catch (error) {
      console.warn("No se ha podido actualizar la clasificación", error);
    }
  }

  /** @returns {Promise<"ninguno" | "guardado" | "fuera" | "borrado" | "sin-conexion">} */
  function sincronizar() {
    if (!Perfil.leer()) return Promise.resolve("ninguno");
    enCurso ??= subir().catch((error) => {
      console.warn("No se ha podido subir el perfil", error); // queda guardado aquí y se reintenta
      return "sin-conexion";
    }).finally(() => { enCurso = null; });
    return enCurso;
  }

  function guardarPronto() {
    clearTimeout(aviso);
    aviso = setTimeout(sincronizar, ESPERA_MS);
  }

  // --- Ventana ---

  const mostrar = (titulo, ...partes) => mostrarEn(dialogo, titulo, ...partes);
  const cerrar = (texto = "Volver al juego") => {
    const nodo = boton(texto, "boton claro");
    nodo.onclick = () => dialogo.close();
    return nodo;
  };
  const pie = (...botones) => {
    const nodo = crear("div", "carta-pie");
    nodo.append(...botones);
    return nodo;
  };
  function letreroDeError() {
    const nodo = crear("p", "error");
    nodo.setAttribute("role", "alert");
    return nodo;
  }

  /** Mientras dura la acción el botón no se puede volver a pulsar; si falla, lo explica. */
  const alPulsar = (nodo, error, accion) => {
    nodo.onclick = async () => {
      nodo.disabled = true;
      error.textContent = "";
      try {
        await accion();
      } catch (fallo) {
        console.warn(fallo);
        error.textContent = AVISOS[fallo.code] ?? SIN_CONEXION;
      }
      nodo.disabled = false;
    };
  };

  function privacidad() {
    const nodo = crear("p", "nota", "Google le da al juego tu nombre, tu correo y tu foto, pero los demás jugadores solo ven el nombre que elijas aquí. ");
    const enlace = crear("a", "", "Qué se guarda y cómo borrarlo");
    Object.assign(enlace, { href: "privacidad.html", target: "_blank", rel: "noopener" });
    nodo.append(enlace);
    return nodo;
  }

  /** Cambiar de identidad deja libre el sitio en una partida a distancia. */
  function avisoDeSala() {
    let hay = false;
    try { hay = Boolean(localStorage.getItem("tetravial.sala")); } catch { /* sin almacenamiento no hay sala */ }
    return hay ? [crear("p", "nota", "Tienes una partida online a medias. Termínala antes: con otra cuenta no podrás volver a tu sitio.")] : [];
  }

  /** El botón se activa con la conexión ya hecha: si no, el navegador bloquearía la ventana de Google. */
  function botonGoogle(texto, error, alEntrar) {
    const nodo = boton("Conectando…");
    nodo.disabled = true;
    Nube.preparar().then(() => {
      nodo.textContent = texto;
      nodo.disabled = false;
    }).catch((fallo) => {
      console.warn(fallo);
      nodo.textContent = texto;
      error.textContent = SIN_CONEXION;
    });
    alPulsar(nodo, error, async () => alEntrar(await Nube.entrarConGoogle()));
    return nodo;
  }

  async function alEntrar(uid) {
    const nube = await Nube.leerPerfil(uid);
    if (!nube) return pantallaNombre(uid);
    return estrenar({ uid, nombre: nube.nombre, esNuevo: false });
  }

  async function estrenar(datos) {
    Perfil.abrir(datos);
    usadasTraidas = false;
    juego.alCambiar();
    return pantallaPerfil();
  }

  function pantallaEntrar() {
    const error = letreroDeError();
    mostrar("Guarda tu progreso",
      crear("p", "", "Entra con tu cuenta de Google y tendrás tus puntos y tu rango en cualquier móvil u ordenador."),
      ...avisoDeSala(), privacidad(),
      crear("p", "nota", "Si tienes menos de 14 años, pide permiso a tu madre, padre o tutor."),
      error, pie(cerrar(), botonGoogle("Continuar con Google", error, alEntrar)));
  }

  /** @param {string | null} uid null si solo cambia el nombre de su perfil */
  function pantallaNombre(uid) {
    const formulario = crear("form", "propuesta");
    const nombre = crear("input");
    Object.assign(nombre, { type: "text", maxLength: NOMBRE_MAX, autocomplete: "nickname", value: Perfil.leer()?.nombre ?? "" });
    const etiqueta = crear("label", "campo");
    etiqueta.append(crear("span", "", "Tu nombre en el juego"), nombre);
    const error = letreroDeError();
    const guardar = crear("button", "boton", uid ? "Crear mi perfil" : "Guardar el nombre");
    formulario.append(etiqueta,
      crear("p", "nota", "Lo verán los demás jugadores: mejor un apodo que tu nombre completo. Los puntos que tenga ya ese nombre en este navegador pasan a tu perfil."),
      error, pie(cerrar("Cancelar"), guardar));
    formulario.onsubmit = (e) => {
      e.preventDefault();
      const elegido = nombre.value.replace(/\s+/g, " ").trim();
      if (!Rangos.de(elegido)) {
        error.textContent = elegido ? "Ese nombre lo usa el juego. Elige otro." : "Escribe un nombre.";
        return nombre.focus();
      }
      if (!Propuestas.nombreValido(elegido)) {
        error.textContent = "Elige otro nombre, sin palabras ofensivas, enlaces ni signos raros.";
        return nombre.focus();
      }
      if (uid) return estrenar({ uid, nombre: elegido, esNuevo: true });
      Perfil.renombrar(elegido);
      juego.alCambiar();
      return pantallaPerfil();
    };
    mostrar(uid ? "Elige tu nombre" : "Cambiar el nombre", formulario);
    nombre.focus();
  }

  function listaDeTemas(temas) {
    const lista = crear("ul", "aciertos");
    const nota = ({ id }) => (temas[id]?.total ? temas[id].bien / temas[id].total : -1);
    [...TEMAS].sort((a, b) => nota(b) - nota(a)).forEach((tema) => {
      const { bien, total } = temas[tema.id] ?? { bien: 0, total: 0 };
      const fila = crear("li");
      const dibujo = crear("i", "ficha");
      dibujo.style.background = tema.color;
      dibujo.append(icono(tema.icono));
      fila.append(dibujo, crear("span", "", tema.nombre), crear("span", "cuenta", total ? `${bien} de ${total}` : "Sin jugar"));
      lista.append(fila);
    });
    return lista;
  }

  /** Aparecer o no en la clasificación: nadie sale sin pedirlo. */
  async function opcionDeClasificacion(uid, error) {
    const nodo = crear("div", "opcion-clasificacion");
    const pintar = (aparece) => {
      const cambiar = boton(aparece ? "Quitarme de la clasificación" : "Aparecer en la clasificación", "boton claro");
      alPulsar(cambiar, error, async () => {
        if (aparece) await Nube.quitarDeClasificacion(uid);
        else if (!await apuntarse(uid, error)) return;
        pintar(!aparece);
        nodo.querySelector("button").focus();
      });
      nodo.replaceChildren(crear("h3", "", "Clasificación"), crear("p", "", aparece
        ? "Apareces: cualquiera puede ver tu nombre en el juego, tu rango y tus puntos."
        : "No apareces. Si te apuntas, cualquiera podrá ver tu nombre en el juego, tu rango y tus puntos. Nunca tu correo ni tu foto."), cambiar);
    };
    pintar(await Nube.estaEnClasificacion(uid));
    return nodo;
  }

  /** @returns {Promise<boolean>} */
  async function apuntarse(uid, error) {
    const { nombre, puntos } = await Nube.leerPerfil(uid);
    if (!Propuestas.nombreValido(nombre)) {
      error.textContent = "Con ese nombre no se puede aparecer. Cámbialo y vuelve a intentarlo.";
      return false;
    }
    await Nube.ponerEnClasificacion(uid, { nombre, puntos });
    return true;
  }

  const ESTADOS = {
    guardado: "Guardado en tu cuenta.",
    "sin-conexion": "Sin conexión: está guardado aquí y se subirá cuando vuelva.",
    fuera: "La sesión ha caducado. Entra otra vez para seguir guardando.",
  };

  function pantallaPerfil() {
    const perfil = Perfil.leer();
    const { puntos, jugadas, ganadas, temas } = Perfil.progreso(perfil);
    const { numero, faltan, siguiente } = Rangos.segunPuntos(puntos);
    const suRango = crear("p", "ascenso");
    suRango.append(rango(numero, `, ${puntos.toLocaleString("es")} puntos`));
    const error = letreroDeError();
    const estado = crear("p", "nota", "Guardando…");
    estado.setAttribute("role", "status");
    const cambiar = boton("Cambiar el nombre", "boton claro");
    cambiar.onclick = () => pantallaNombre(null);
    const salir = boton("Cerrar sesión", "boton claro");
    alPulsar(salir, error, cerrarSesion);
    const borrar = boton("Borrar mi perfil", "boton claro");
    borrar.onclick = pantallaBorrar;
    const acciones = crear("div", "acciones");
    acciones.append(cambiar, salir, borrar);
    mostrar(perfil.nombre, suRango,
      crear("p", "", siguiente ? `Te faltan ${faltan.toLocaleString("es")} puntos para «${siguiente}».` : "Tienes el rango más alto."),
      crear("p", "", `Partidas terminadas: ${jugadas}. Ganadas: ${ganadas}.`),
      crear("h3", "", "Aciertos por tema"), listaDeTemas(temas), estado, error, acciones, pie(cerrar()));

    const antes = JSON.stringify(Perfil.progreso(perfil));
    sincronizar().then((como) => {
      if (!estado.isConnected) return;
      if (como === "borrado") return pantallaEntrar();
      const ahora = Perfil.leer();
      if (JSON.stringify(Perfil.progreso(ahora)) !== antes || ahora.nombre !== perfil.nombre) return pantallaPerfil();
      estado.textContent = ESTADOS[como];
      if (como === "guardado") {
        opcionDeClasificacion(perfil.uid, error).then((opcion) => estado.before(opcion))
          .catch((fallo) => console.warn("No se ha podido mirar la clasificación", fallo));
      }
      if (como === "fuera") estado.after(botonGoogle("Volver a entrar", error, volverAEntrar));
    });
  }

  async function volverAEntrar(uid) {
    if (uid === Perfil.leer().uid) return pantallaPerfil();
    await Nube.salir();
    throw Object.assign(new Error("Otra cuenta"), { code: "auth/user-mismatch" });
  }

  async function cerrarSesion() {
    await sincronizar();
    const perfil = Perfil.leer();
    if (perfil && Perfil.faltaSubir(perfil)) return pantallaSalirSinGuardar();
    return salirDelTodo();
  }

  async function salirDelTodo() {
    await Nube.salir();
    Perfil.cerrar();
    juego.alCambiar();
    dialogo.close();
  }

  function pantallaSalirSinGuardar() {
    const error = letreroDeError();
    const salir = boton("Salir y perderlos");
    alPulsar(salir, error, salirDelTodo);
    mostrar("Hay puntos sin guardar",
      crear("p", "", "No se ha podido subir lo último que has ganado. Si cierras la sesión ahora, se pierde."), error, pie(cerrar(), salir));
  }

  function pantallaBorrar() {
    const error = letreroDeError();
    const borrar = boton("Borrar para siempre");
    borrar.disabled = true;
    Nube.preparar().then(() => { borrar.disabled = false; }).catch((fallo) => {
      console.warn(fallo);
      error.textContent = SIN_CONEXION;
    });
    alPulsar(borrar, error, async () => {
      if (!await Nube.borrarCuenta()) return pantallaPerfil(); // la sesión ha caducado: allí se vuelve a entrar
      Perfil.cerrar();
      juego.alCambiar();
      return mostrar("Perfil borrado", crear("p", "", "Ya no queda nada tuyo en la nube. Puedes seguir jugando sin perfil."), pie(cerrar()));
    });
    mostrar("Borrar mi perfil",
      crear("p", "", "Se borrarán tu nombre, tus puntos, tu rango, tus aciertos y tu puesto en la clasificación, en todos los dispositivos. No se puede deshacer."),
      crear("p", "nota", "Google te pedirá que confirmes quién eres."), error, pie(cerrar("Cancelar"), borrar));
  }

  async function abrir() {
    if (Perfil.leer()) return pantallaPerfil();
    return pantallaEntrar();
  }

  function iniciar(entorno) {
    juego = entorno;
    sincronizar();
  }

  raiz.Cuenta = { iniciar, abrir, sincronizar, guardarPronto };
})(globalThis);
