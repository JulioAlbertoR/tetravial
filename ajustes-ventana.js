// La ventana de la rueda dentada. Se abre al lado del tablero para ver cada cambio al momento.
(function () {
  const { crear, icono, peon, COLORES_JUGADOR } = Tablero;
  const { boton, grupo, mostrarEn } = Controles;
  const COLOR_MUESTRA = COLORES_JUGADOR[0];
  const DIENTES = 8;
  const NOMBRES = {
    mesa: { "mantel-azul": "Mantel azul", "mantel-rojo": "Mantel rojo", "tapete-verde": "Tapete verde", "tapete-granate": "Tapete granate", madera: "Madera", marmol: "Mármol", espacio: "Espacio" },
    tablero: { azul: "Azul", verde: "Verde", granate: "Granate", morado: "Morado", negro: "Negro" },
    fichas: { clasica: "Clásicas", ajedrez: "Peones de ajedrez", parchis: "Fichas de parchís" },
    dados: { blanco: "Blancos", rojo: "Rojos", azul: "Azules", verde: "Verdes", dorado: "Dorados", negro: "Negros", jugador: "Del que tira" },
  };
  const dialogo = document.getElementById("ajustes");
  const rueda = document.getElementById("rueda");

  /** Una rueda dentada: cada diente es una meseta por fuera y el hueco, otra por dentro. */
  function dibujoDeRueda() {
    const punto = (radio, diente) => {
      const angulo = (diente / DIENTES) * 2 * Math.PI;
      return `${(12 + Math.sin(angulo) * radio).toFixed(2)} ${(12 - Math.cos(angulo) * radio).toFixed(2)}`;
    };
    const borde = Array.from({ length: DIENTES }, (_, i) =>
      [punto(10.5, i - 0.17), punto(10.5, i + 0.17), punto(7.8, i + 0.29), punto(7.8, i + 0.71)].join("L")).join("L");
    return `M${borde}ZM15.200 12a3.200 3.200 0 1 1-6.400 0 3.200 3.200 0 0 1 6.400 0z`;
  }

  const porciones = (colores) => colores.map((color, i) =>
    `${color} ${(i / colores.length) * 360}deg ${((i + 1) / colores.length) * 360}deg`).join();

  /** Un trozo de lo que se elige: las mesas, tableros y fichas los pinta estilo.css, igual que los de verdad. */
  function muestra(clave, valor) {
    const nodo = crear("i", `muestra muestra-${clave}`);
    nodo.dataset[clave] = valor;
    if (clave === "fichas") nodo.append(peon(COLOR_MUESTRA));
    if (clave === "dados") nodo.style.background = Dado.COLORES[valor] ?? `conic-gradient(${porciones(COLORES_JUGADOR)})`;
    return nodo;
  }

  function ajuste(titulo, clave, opciones) {
    const campo = grupo(titulo, clave, opciones, Ajustes.actuales()[clave]);
    campo.onchange = (e) => Ajustes.cambiar({ [clave]: e.target.value });
    return campo;
  }

  function conMuestras(titulo, clave) {
    const campo = ajuste(titulo, clave, Object.entries(NOMBRES[clave]));
    campo.querySelector(".opciones").classList.add("con-muestras");
    campo.querySelectorAll("label").forEach((etiqueta) => {
      etiqueta.querySelector("span").prepend(muestra(clave, etiqueta.querySelector("input").value));
    });
    return campo;
  }

  function pie() {
    const reponer = boton("Restablecer", "boton claro");
    reponer.onclick = () => {
      Ajustes.cambiar(Ajustes.deFabrica());
      Sonido.silenciar(false);
      mostrar();
    };
    const listo = boton("Listo");
    listo.onclick = () => dialogo.close();
    const nodo = crear("div", "carta-pie");
    nodo.append(reponer, listo);
    return nodo;
  }

  function mostrar() {
    const resolucion = ajuste("Resolución del tablero", "resolucion", [["alta", "Alta"], ["baja", "Baja"]]);
    resolucion.append(crear("p", "nota", "La baja es más sencilla y va más fluida en ordenadores lentos."));
    const sonido = grupo("Sonido", "sonido", [["si", "Activado"], ["no", "Desactivado"]], Sonido.enSilencio() ? "no" : "si");
    sonido.onchange = (e) => Sonido.silenciar(e.target.value === "no");
    mostrarEn(dialogo, "Ajustes",
      ajuste("Vista", "vista", [["inclinada", "Inclinada"], ["arriba", "Desde arriba"]]), sonido,
      ...[["Mesa", "mesa"], ["Color del tablero", "tablero"], ["Fichas", "fichas"], ["Dados", "dados"]].map((datos) => conMuestras(...datos)),
      resolucion, ajuste("Tamaño del texto", "texto", [["normal", "Normal"], ["grande", "Grande"]]), pie());
  }

  rueda.append(icono(dibujoDeRueda()));
  rueda.onclick = () => {
    scrollTo(0, 0); // en el móvil, el tablero está arriba del todo
    mostrar();
  };
  dialogo.onclick = (e) => { if (e.target === dialogo) dialogo.close(); }; // tocar fuera
})();
