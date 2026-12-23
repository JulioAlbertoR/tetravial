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

  const NIVELES = [["1", "Fácil"], ["2", "Normal"], ["3", "Difícil"]];
  const METAS = [["4", "4, corta"], ["7", "7, media"], ["11", "11, larga"]];

  raiz.Controles = { boton, selector, grupo, NIVELES, METAS };
})(globalThis);
