// Las ventanas «Información» y «Apoyar», iguales a las de los demás programas de Tessivar.
(function (raiz) {
  // Común a todos los programas gratuitos. Solo un enlace: no se carga nada de Ko-fi.
  const URL_APOYO = "https://ko-fi.com/tessivar";
  // El QR de esa dirección ya dibujado, para que salga también sin conexión.
  const LADO_QR = 25;
  const DIBUJO_QR = "M0 0h7v1h-7zM10 0h2v1h-2zM13 0h4v1h-4zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h2v1h-2zM13 1h3v1h-3zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM14 2h1v1h-1zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h4v1h-4zM14 3h1v1h-1zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h2v1h-2zM13 4h1v1h-1zM15 4h2v1h-2zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM11 5h3v1h-3zM15 5h2v1h-2zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM9 7h3v1h-3zM0 8h1v1h-1zM3 8h1v1h-1zM5 8h2v1h-2zM8 8h1v1h-1zM11 8h7v1h-7zM19 8h1v1h-1zM2 9h2v1h-2zM5 9h1v1h-1zM7 9h1v1h-1zM10 9h1v1h-1zM13 9h1v1h-1zM16 9h3v1h-3zM24 9h1v1h-1zM0 10h3v1h-3zM4 10h3v1h-3zM8 10h1v1h-1zM10 10h1v1h-1zM13 10h1v1h-1zM16 10h2v1h-2zM23 10h2v1h-2zM3 11h3v1h-3zM7 11h1v1h-1zM9 11h1v1h-1zM11 11h1v1h-1zM13 11h1v1h-1zM17 11h3v1h-3zM0 12h1v1h-1zM3 12h4v1h-4zM8 12h2v1h-2zM12 12h2v1h-2zM16 12h1v1h-1zM18 12h1v1h-1zM21 12h1v1h-1zM23 12h2v1h-2zM1 13h1v1h-1zM3 13h1v1h-1zM5 13h1v1h-1zM7 13h5v1h-5zM14 13h1v1h-1zM17 13h3v1h-3zM21 13h2v1h-2zM24 13h1v1h-1zM0 14h1v1h-1zM3 14h1v1h-1zM5 14h2v1h-2zM8 14h2v1h-2zM11 14h3v1h-3zM16 14h1v1h-1zM19 14h2v1h-2zM22 14h1v1h-1zM24 14h1v1h-1zM1 15h2v1h-2zM4 15h1v1h-1zM7 15h4v1h-4zM13 15h2v1h-2zM16 15h1v1h-1zM20 15h1v1h-1zM23 15h1v1h-1zM0 16h2v1h-2zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM10 16h1v1h-1zM15 16h8v1h-8zM8 17h1v1h-1zM10 17h4v1h-4zM15 17h2v1h-2zM20 17h2v1h-2zM24 17h1v1h-1zM0 18h7v1h-7zM9 18h2v1h-2zM13 18h4v1h-4zM18 18h1v1h-1zM20 18h2v1h-2zM23 18h2v1h-2zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h4v1h-4zM14 19h3v1h-3zM20 19h5v1h-5zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM10 20h5v1h-5zM16 20h6v1h-6zM23 20h1v1h-1zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h2v1h-2zM12 21h1v1h-1zM19 21h4v1h-4zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM9 22h1v1h-1zM12 22h3v1h-3zM16 22h1v1h-1zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM10 23h4v1h-4zM15 23h3v1h-3zM21 23h1v1h-1zM0 24h7v1h-7zM8 24h3v1h-3zM13 24h1v1h-1zM15 24h2v1h-2zM19 24h1v1h-1zM23 24h2v1h-2z";

  if (typeof module !== "undefined") {
    module.exports = { URL_APOYO, LADO_QR, DIBUJO_QR };
    return;
  }

  const { crear } = Tablero;
  const { boton, mostrarEn } = Controles;
  const SVG = "http://www.w3.org/2000/svg";
  const MARGEN_QR = 4; // el borde blanco que necesitan los lectores

  function enlace(texto, url, clase = "") {
    const nodo = crear("a", clase, texto);
    Object.assign(nodo, { href: url, target: "_blank", rel: "noopener" });
    nodo.append(crear("span", "oculto", " (se abre en una pestaña nueva)"));
    return nodo;
  }

  function botonCerrar(dialogo) {
    const cerrar = boton("Cerrar", "boton claro");
    cerrar.onclick = () => dialogo.close();
    return cerrar;
  }

  function codigoQr() {
    const marco = crear("div", "qr");
    const dibujo = document.createElementNS(SVG, "svg");
    const lado = LADO_QR + 2 * MARGEN_QR;
    dibujo.setAttribute("viewBox", `${-MARGEN_QR} ${-MARGEN_QR} ${lado} ${lado}`);
    dibujo.setAttribute("role", "img");
    dibujo.setAttribute("aria-label", "Código QR para invitar a un café en Ko-fi");
    dibujo.setAttribute("shape-rendering", "crispEdges");
    const trazo = document.createElementNS(SVG, "path");
    trazo.setAttribute("d", DIBUJO_QR);
    dibujo.append(trazo);
    marco.append(dibujo, crear("span", "nota", "Escanéalo con el móvil"));
    return marco;
  }

  function abrirApoyo() {
    const dialogo = document.getElementById("apoyar");
    const acciones = crear("div", "acciones");
    acciones.append(enlace("Invitar a un café en Ko-fi", URL_APOYO, "boton"), botonCerrar(dialogo));
    mostrarEn(dialogo, "Apoya Tetravial",
      crear("p", "", "Tetravial es gratis y lo seguirá siendo. Si te lo pasas bien, puedes invitarme a un café en Ko-fi: me ayuda a mantener este juego y mis otras apps gratuitas."),
      crear("p", "nota", "Es totalmente voluntario y no desbloquea nada. El pago lo gestiona Ko-fi en su web."),
      codigoQr(), acciones);
  }

  /** @param {{ version: number, preguntas: number }} datos */
  function abrirInformacion({ version, preguntas }) {
    const dialogo = document.getElementById("informacion");
    const ficha = crear("dl", "datos");
    [
      ["Versión", String(version)],
      ["Creador", "Tessivar"],
      ["Preguntas", `${preguntas.toLocaleString("es", { useGrouping: "always" })} de ${TEMAS.length} temas`],
      ["Sonido de los dados", "Kenney (kenney.nl), licencia CC0"],
    ].forEach(([nombre, valor]) => ficha.append(crear("dt", "", nombre), crear("dd", "", valor)));
    const privacidad = crear("p", "nota", "Sin anuncios y sin necesidad de cuenta. ");
    privacidad.append(enlace("Qué datos se guardan", "privacidad.html"));
    const contacto = crear("p", "nota", "¿Has visto un fallo o tienes una idea? ");
    contacto.append(enlace("Escríbelo en la página del proyecto", "https://github.com/JulioAlbertoR/tetravial/issues"), ".");
    mostrarEn(dialogo, "Información de Tetravial",
      crear("p", "", "Un juego de preguntas para jugar en familia, online o contra la máquina, en el navegador o como aplicación."),
      ficha, privacidad, contacto, botonCerrar(dialogo));
  }

  /** Los dos botones de la pantalla de inicio. */
  function botones(datos) {
    const fila = crear("div", "acciones");
    const informacion = boton("Información", "boton claro");
    informacion.onclick = () => abrirInformacion(datos);
    const apoyar = boton("Apoyar", "boton claro");
    apoyar.onclick = abrirApoyo;
    fila.append(informacion, apoyar);
    return fila;
  }

  raiz.Informacion = { botones };
})(globalThis);
