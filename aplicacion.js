// Tetravial como aplicación: instalarla, abrirla sin conexión y que la pantalla no se apague a mitad de partida.
(function (raiz) {
  const { crear } = Tablero;
  const { boton, mostrarEn } = Controles;
  const dialogo = document.getElementById("instalar");
  const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const esTactil = matchMedia("(pointer: coarse)").matches;
  const PASOS = {
    iphone: ["Abre esta página en Safari.", "Pulsa el botón de compartir, el cuadrado con una flecha hacia arriba.", "Elige «Añadir a pantalla de inicio» y pulsa «Añadir»."],
    otros: ["Abre el menú del navegador.", "Elige «Instalar aplicación» o «Añadir a pantalla de inicio».", "Confirma y busca el icono de Tetravial entre tus aplicaciones."],
  };
  let oferta = null; // la ventana de instalar del navegador, si la ofrece
  let acceso = null; // el botón que hay ahora en la pantalla de inicio
  let jugando = false;
  let cerrojo = null; // mientras existe, la pantalla no se apaga

  const instalada = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  function explicar() {
    const lista = crear("ol", "pasos");
    PASOS[esIphone ? "iphone" : "otros"].forEach((paso) => lista.append(crear("li", "", paso)));
    const cerrar = boton("Entendido");
    cerrar.onclick = () => dialogo.close();
    mostrarEn(dialogo, "Instalar Tetravial", lista, cerrar);
  }

  async function instalar() {
    if (!oferta) return explicar();
    const ventana = oferta;
    oferta = null; // solo se puede usar una vez
    await ventana.prompt();
    return ajustarAcceso();
  }

  /** En el móvil siempre se puede instalar, aunque sea a mano; en el ordenador, solo si el navegador lo ofrece. */
  function ajustarAcceso() {
    if (acceso) acceso.hidden = instalada() || !(oferta || esTactil);
  }

  function botonInstalar() {
    acceso = boton("Instalar la aplicación", "boton claro");
    acceso.onclick = instalar;
    ajustarAcceso();
    return acceso;
  }

  raiz.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault(); // se ofrece con nuestro botón, no con un aviso encima del juego
    oferta = evento;
    ajustarAcceso();
  });
  raiz.addEventListener("appinstalled", () => {
    if (acceso) acceso.hidden = true;
  });

  // El navegador suelta el cerrojo al cambiar de aplicación: al volver hay que pedirlo otra vez.
  async function ponerCerrojo() {
    if (!jugando || document.visibilityState !== "visible" || (cerrojo && !cerrojo.released)) return;
    try {
      cerrojo = await navigator.wakeLock?.request("screen");
      if (!jugando) cerrojo?.release();
    } catch (error) {
      console.warn("La pantalla se puede apagar sola", error); // por ejemplo, con el ahorro de batería
    }
  }
  document.addEventListener("visibilitychange", ponerCerrojo);

  /** @param {boolean} si mientras dura la partida */
  function mantenerPantalla(si) {
    jugando = si;
    if (si) ponerCerrojo();
    else cerrojo?.release();
  }

  navigator.serviceWorker?.register("sw.js").catch((error) => console.warn("No se podrá abrir sin conexión", error));
  raiz.Aplicacion = { botonInstalar, mantenerPantalla };
})(globalThis);
