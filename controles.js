// Botones y campos que comparten la pantalla de inicio y la de jugar online.
(function (raiz) {
  const { crear } = Tablero;

  function boton(texto, clase = "boton") {
    const nodo = crear("button", clase, texto);
    nodo.type = "button";
    return nodo;
  }

  function selector(nombre, etiqueta, opciones, elegida) {
    const nodo = crear("select");
    nodo.name = nombre;
    nodo.setAttribute("aria-label", etiqueta);
    opciones.forEach(([valor, texto]) => nodo.add(new Option(texto, valor, false, valor === elegida)));
    return nodo;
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

  const SIN_GANAR = "#d3d8e8";
  const COLORES_INSIGNIA = [...TEMAS.map((t) => t.color), "#1b1f4a"];

  /** Rueda de 12 porciones: hay tantas de color como el número del rango. */
  function insignia(numero) {
    const nodo = crear("i", "insignia");
    const porciones = COLORES_INSIGNIA.map((color, i) =>
      `${i < numero ? color : SIN_GANAR} ${i * 30}deg ${(i + 1) * 30}deg`);
    nodo.style.background = `conic-gradient(${porciones.join(", ")})`;
    return nodo;
  }

  /** @param {number} numero del 1 al 12 */
  function rango(numero, detalle = "") {
    const nodo = crear("small", "rango");
    nodo.append(insignia(numero), crear("span", "", `${Rangos.RANGOS[numero - 1].nombre}${detalle}`));
    return nodo;
  }

  /** Llena una ventana y la abre si no lo estaba. */
  function mostrarEn(dialogo, titulo, ...partes) {
    const cuerpo = crear("div", "carta-cuerpo");
    const cabecera = crear("h2", "", titulo);
    cabecera.id = `${dialogo.id}-titulo`;
    cabecera.tabIndex = -1;
    cuerpo.append(cabecera, ...partes);
    dialogo.replaceChildren(cuerpo);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
    cabecera.focus();
  }

  const NIVELES = [["1", "Fácil"], ["2", "Normal"], ["3", "Difícil"], ["4", "Muy difícil"]];
  const NIVELES_MAQUINA = [["1", "Empanado"], ["2", "Espabilado"], ["3", "Humano"], ["4", "Demente"]];
  const nivelesDe = (esMaquina) => (esMaquina ? NIVELES_MAQUINA : NIVELES);
  const nombreNivel = (esMaquina, nivel) => nivelesDe(esMaquina)[nivel - 1][1];
  const METAS = [["4", "4, corta"], ["7", "7, media"], ["11", "11, larga"]];

  raiz.Controles = { boton, selector, grupo, rango, mostrarEn, NIVELES, nivelesDe, nombreNivel, METAS };
})(globalThis);
