// Dibuja el tablero, las fichas y los dados. No conoce las reglas: solo muestra lo que se le pide.
(function (raiz) {
  const SVG = "http://www.w3.org/2000/svg";
  const UNIDADES = 14; // 11 casillas de 1 y dos esquinas de 1,5
  const PASO_MS = 190;
  const TIRADA_MS = 1500;
  const BOTES = [0.38, 0.76]; // en qué parte de la tirada toca el dado el tablero
  const COLORES_JUGADOR = ["#e5262f", "#1f8f4d", "#f0b400", "#7a3fd1", "#1f7ae0", "#f4f6ff"];
  // Sitio de cada ficha en su casilla: en dos filas de dos o, si son más de cuatro, de tres.
  const HUECOS = [[-0.24, 0.02], [0.24, 0.02], [-0.24, 0.42], [0.24, 0.42]];
  const HUECOS_DE_TRES = [[-0.32, 0.02], [0, 0.02], [0.32, 0.02], [-0.32, 0.42], [0, 0.42], [0.32, 0.42]];
  const ESQUINAS = {
    comodin: { nombre: "Comodín", icono: "M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z" },
    robo: { nombre: "Robo", icono: "M7 20v-6L4 9l2-1 3 3V4a1.500 1.500 0 0 1 3 0v5-6a1.500 1.500 0 0 1 3 0v6-4a1.500 1.500 0 0 1 3 0v9l-2 6z" },
    ayuda: { nombre: "50 %", icono: "M5 19L19 5M9.500 7a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19.500 17a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z" },
    doble: { nombre: "Doble", icono: "M4 4h9v9H4zM11 13v7h9v-9h-7" },
  };
  // Letras del rótulo, hechas de bloques como el propio tablero.
  const LETRAS = {
    T: ["111", "010", "010", "010", "010"], E: ["111", "100", "110", "100", "111"],
    R: ["110", "101", "110", "101", "101"], A: ["010", "101", "111", "101", "101"],
    V: ["101", "101", "101", "010", "010"], I: ["1", "1", "1", "1", "1"], L: ["100", "100", "100", "100", "111"],
  };
  const LETRAS_MINIMAS = 5; // con nombres más cortos la letra ya no crece
  // El canto del tablero. «alto» va en casillas, igual que --grosor en estilo.css, y «encoge» es lo que se ve
  // más pequeña la base por estar más lejos.
  const CANTOS = {
    alta: { cortes: 12, alto: 0.62, encoge: 0.15, redondeo: 0.09 },
    baja: { cortes: 6, alto: 0.42, encoge: 0.1, redondeo: 0 },
  };

  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");
  const RITMO_NORMAL = new URLSearchParams(location.search).has("rapido") ? 0.03 : 1; // ?rapido: para probar partidas
  let ritmo = RITMO_NORMAL;
  /** Sin esperas ni animaciones, para ponerse al día en una partida online. */
  const acelerar = (si) => { ritmo = si ? 0 : RITMO_NORMAL; };
  const esperar = (ms) => new Promise((seguir) => setTimeout(seguir, ms * ritmo));

  function crear(etiqueta, clase = "", texto = "") {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto) nodo.textContent = texto;
    return nodo;
  }

  function crearSvg(viewBox, clase) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("class", clase);
    svg.setAttribute("aria-hidden", "true");
    return svg;
  }

  function trazo(svg, atributos, etiqueta = "path") {
    const nodo = document.createElementNS(SVG, etiqueta);
    Object.entries(atributos).forEach(([clave, valor]) => nodo.setAttribute(clave, valor));
    svg.append(nodo);
    return nodo;
  }

  function icono(d) {
    const svg = crearSvg("0 0 24 24", "icono");
    trazo(svg, { d });
    return svg;
  }

  function rotulo(texto) {
    let x = 0;
    const svg = crearSvg("0 0 1 1", "rotulo");
    [...texto].forEach((letra, i) => {
      const filas = LETRAS[letra];
      filas.forEach((fila, y) => [...fila].forEach((bloque, dx) => {
        if (bloque === "1") {
          trazo(svg, { x: x + dx + 0.04, y: y + 0.04, width: 0.92, height: 0.92, fill: TEMAS[(i * 4 + 2) % TEMAS.length].color }, "rect");
        }
      }));
      x += filas[0].length + 0.8;
    });
    svg.setAttribute("viewBox", `0 0 ${x - 0.8} 5`);
    return svg;
  }

  /** La ficha de un jugador. Lleva las tres formas y estilo.css enseña la elegida: así cambian todas a la vez. */
  function peon(color) {
    const svg = crearSvg("0 0 40 64", "peon-svg");
    const forma = (clase, dentroDe = svg) => trazo(dentroDe, { class: clase, stroke: "#1b1f4a", "stroke-width": 2, "stroke-linejoin": "round", fill: color }, "g");
    const brillo = (nodo, d) => trazo(nodo, { d, fill: "none", stroke: "#fff", "stroke-opacity": 0.65, "stroke-width": 3, "stroke-linecap": "round" });
    const clasica = forma("forma-clasica");
    trazo(clasica, { d: "M20 2a11 11 0 0 1 7 19.500c2 1.500 2 4 0 5 1 12 4 18 8 24 3 5 1 11-15 11S2 55.500 5 50.500c4-6 7-12 8-24-2-1-2-3.500 0-5A11 11 0 0 1 20 2z" });
    brillo(clasica, "M14 10a7 7 0 0 1 5-3M15 31c-1 9-3 14-6 19");

    const ajedrez = forma("forma-ajedrez");
    trazo(ajedrez, { d: "M15 25c0 9-2 14-5 20h20c-3-6-5-11-5-20z" });
    trazo(ajedrez, { d: "M20 3a9.500 9.500 0 1 1 0 19 9.500 9.500 0 0 1 0-19z" });
    trazo(ajedrez, { x: 10.5, y: 21, width: 19, height: 5, rx: 2.5 }, "rect");
    trazo(ajedrez, { d: "M9 45h22c1 4 4 5 5 9H4c1-4 4-5 5-9z" });
    trazo(ajedrez, { x: 2, y: 54, width: 36, height: 8, rx: 2.5 }, "rect");
    brillo(ajedrez, "M15 11a6 6 0 0 1 4-3M17 30c0 5-1 8-2.500 11M8 58h9");

    const parchis = forma("forma-parchis");
    const dePie = trazo(parchis, { class: "de-pie" }, "g");
    trazo(dePie, { d: "M2 38v10c0 7.500 8 13.500 18 13.500s18-6 18-13.500V38z" });
    trazo(dePie, { d: "M2 38v10c0 7.500 8 13.500 18 13.500s18-6 18-13.500V38z", fill: "#04061c", "fill-opacity": 0.28 });
    trazo(dePie, { cx: 20, cy: 38, rx: 18, ry: 13.5 }, "ellipse");
    trazo(dePie, { cx: 20, cy: 38, rx: 11.5, ry: 8.2, fill: "#fff", "fill-opacity": 0.35, "stroke-opacity": 0.55, "stroke-width": 1.5 }, "ellipse");
    const tumbada = trazo(parchis, { class: "tumbada" }, "g");
    trazo(tumbada, { cx: 20, cy: 44, r: 18 }, "circle");
    trazo(tumbada, { cx: 20, cy: 44, r: 11.5, fill: "#fff", "fill-opacity": 0.35, "stroke-opacity": 0.55, "stroke-width": 1.5 }, "circle");
    return svg;
  }

  /** Fila y columna (1-13) de cada casilla: sube por la izquierda y sigue como las agujas del reloj. */
  function rejilla(i) {
    if (i <= 12) return { fila: 13 - i, col: 1 };
    if (i <= 24) return { fila: 1, col: i - 11 };
    if (i <= 36) return { fila: i - 23, col: 13 };
    return { fila: 13, col: 49 - i };
  }

  const centroEje = (n) => (n === 1 ? 0.75 : n === 13 ? UNIDADES - 0.75 : n);

  function posicion(casilla, hueco, cuantos) {
    const [dx, dy] = (cuantos > HUECOS.length ? HUECOS_DE_TRES : HUECOS)[hueco];
    if (casilla === "centro") return { x: 7 + dx * 2.4, y: 7 + dy * 2.4 - 0.2 };
    const { fila, col } = rejilla(casilla);
    return { x: centroEje(col) + dx, y: centroEje(fila) + dy };
  }

  /**
   * El canto del tablero, con sombras: visto en perspectiva, cada corte de más abajo es el mismo tablero
   * un poco más pequeño y más cerca. Así es una sola imagen, que va fluida aunque no haya tarjeta gráfica.
   * Los primeros cortes sobresalen cada vez un poco más y redondean el borde de arriba.
   */
  function grosor({ cortes: cuantos, alto, encoge, redondeo }) {
    const medida = (n) => `calc(var(--u) * ${n.toFixed(3)})`;
    const baja = (n) => `calc(var(--caida) * var(--u) * ${n.toFixed(3)})`;
    const cortes = Array.from({ length: cuantos }, (_, i) => {
      const hondo = (i + 1) / cuantos;
      const saliente = redondeo * Math.sqrt(1 - (1 - Math.min(1, hondo * 2.5)) ** 2);
      const color = redondeo ? `color-mix(in srgb, var(--canto-hondo) ${Math.round(hondo * 100)}%, var(--canto))` : "var(--canto-hondo)";
      return `0 ${baja(hondo * alto)} 0 ${medida(saliente - hondo * encoge)} ${color}`;
    });
    const enLaMesa = [
      `0 ${baja(alto)} ${medida(0.25)} ${medida(0.12 - encoge)} rgba(16, 22, 60, .55)`,
      `${medida(0.25)} calc(${baja(alto)} + ${medida(0.55)}) ${medida(1.3)} ${medida(0.15 - encoge)} rgba(20, 30, 80, .5)`,
    ];
    return [...cortes, ...enLaMesa].join();
  }

  /** Una porción por tema, con los colores de las casillas. */
  function ruedaDeTemas() {
    const giro = 360 / TEMAS.length;
    return `conic-gradient(${TEMAS.map(({ color }, i) => `${color} ${i * giro}deg ${(i + 1) * giro}deg`).join()})`;
  }

  /** Un espacio 3D encima del tablero. Cada cosa va en el suyo: juntas, el navegador las recorta entre sí en cada fotograma. */
  function espacio(...contenido) {
    const piezas = crear("div", "piezas");
    const sobre = crear("div", "sobre");
    sobre.append(...contenido);
    piezas.append(sobre);
    return { piezas, sobre };
  }

  /** Por dónde pasa un dado al rodar, en casillas desde el centro del tablero, y qué cara enseña al final. */
  function recorridoDado(valor, indice) {
    const [gx, gy] = Dado.GIRO_CARA[valor];
    const lado = indice === 0 ? -1 : 1;
    const x = lado * (1.2 + Math.random() * 0.8);
    const y = 0.3 + Math.random() * 0.8;
    const giro = Math.random() * 70 - 35;
    const reposo = Dado.LADO / 2; // medio dado: apoyado en el tablero
    return {
      sitio: [ // x, y, altura y giro
        { en: 0, valores: [x + lado, 7, 5, giro - 300], paso: "cae" },
        { en: BOTES[0], valores: [x + lado * 0.8, 3.4, reposo + 0.2, giro - 170], paso: "sube" },
        { en: 0.56, valores: [x + lado * 0.5, 1.8, 2, giro - 90], paso: "cae" },
        { en: BOTES[1], valores: [x + lado * 0.2, y + 0.4, reposo + 0.1, giro - 30], paso: "sube" },
        { en: 0.87, valores: [x + lado * 0.1, y + 0.2, 0.9, giro - 10], paso: "cae" },
        { en: 1, valores: [x, y, reposo, giro] },
      ],
      cara: [{ en: 0, valores: [gx + 900, gy - 720 * lado], paso: "frena" }, { en: 0.9, valores: [gx, gy] }],
    };
  }

  /** @param {HTMLElement} tableroEl @param {ReturnType<typeof Logica.crearTablero>} casillas */
  function montar(tableroEl, casillas) {
    const capa = crear("div", "casillas");
    const botones = casillas.map((casilla, i) => {
      const tema = TEMAS.find((t) => t.id === casilla.tema);
      const { nombre, icono: dibujo } = tema ?? ESQUINAS[casilla.tipo];
      const boton = crear("button", tema ? "casilla" : "casilla esquina");
      const { fila, col } = rejilla(i);
      boton.type = "button";
      boton.disabled = true;
      boton.tabIndex = -1; // con teclado se elige en los botones del panel
      boton.title = nombre;
      boton.style.gridArea = `${fila} / ${col}`;
      if (tema) boton.style.background = tema.color;
      boton.append(icono(dibujo));
      if (!tema) boton.append(crear("span", "", nombre));
      capa.append(boton);
      return boton;
    });
    const centro = crear("div", "centro");
    const meta = crear("div", "meta");
    meta.style.background = ruedaDeTemas();
    meta.append(icono(ESQUINAS.comodin.icono));
    const rotuloLejano = rotulo("TETRAVIAL");
    rotuloLejano.classList.add("lejano");
    centro.append(rotuloLejano, meta, rotulo("TETRAVIAL"));
    capa.append(centro);
    tableroEl.append(capa);
    const fichas = espacio();
    const dados = Dado.crearLienzo(tableroEl);
    tableroEl.after(fichas.piezas, dados.lienzo);

    let peones = [];
    let turno = 0;

    function vestirDados({ dados: color, resolucion }) {
      dados.vestir({ color: Dado.COLORES[color] ?? COLORES_JUGADOR[turno], sencillo: resolucion === "baja" });
    }
    raiz.Ajustes.alCambiar((ajustes) => {
      tableroEl.style.boxShadow = grosor(CANTOS[ajustes.resolucion]);
      vestirDados(ajustes);
    });

    function colocar(indice, casilla) {
      const { x, y } = posicion(casilla, indice, peones.length);
      peones[indice].style.left = `${(x / UNIDADES) * 100}%`;
      peones[indice].style.top = `${(y / UNIDADES) * 100}%`;
    }

    /** @param {{ pos: number, enFinal: boolean }[]} jugadores */
    function ponerPeones(jugadores) {
      peones.forEach((p) => p.remove());
      peones = jugadores.map((_, i) => {
        const ficha = crear("div", "peon");
        const figura = crear("div", "figura");
        figura.append(peon(COLORES_JUGADOR[i]));
        ficha.append(crear("div", "sombra"), figura);
        fichas.sobre.append(ficha);
        return ficha;
      });
      jugadores.forEach((j, i) => colocar(i, j.enFinal ? "centro" : j.pos));
    }

    async function moverPeon(indice, camino) {
      for (const casilla of camino) {
        colocar(indice, casilla);
        if (!sinMovimiento.matches) {
          peones[indice].querySelector("svg").animate(
            [{ transform: "none" }, { transform: "translateY(-28%)" }, { transform: "none" }],
            { duration: PASO_MS * ritmo, easing: "ease-out" });
        }
        raiz.Sonido.paso();
        await esperar(PASO_MS);
      }
    }

    /** @param {number[]} valores uno o dos; el dado que no se tira se esconde */
    async function tirarDados(valores) {
      const quieto = sinMovimiento.matches;
      vestirDados(raiz.Ajustes.actuales()); // pueden ser del color de quien tira
      raiz.Sonido.dados(valores.length, quieto ? [0] : BOTES.map((parte) => (parte * TIRADA_MS * ritmo) / 1000));
      dados.tirar(valores.map(recorridoDado), quieto ? 0 : TIRADA_MS * ritmo);
      await esperar(quieto ? 200 : TIRADA_MS + 150);
    }

    /** Ilumina las casillas a las que se puede ir; al pulsar una, avisa. */
    function ofrecer(opciones, alElegir) {
      capa.classList.toggle("eligiendo", opciones.length > 0);
      botones.forEach((boton, i) => {
        const opcion = opciones.find((o) => o.casilla === i);
        boton.disabled = !opcion;
        boton.classList.toggle("destino", Boolean(opcion));
        boton.onclick = opcion ? () => alElegir(opcion) : null;
      });
    }

    function senalar(casilla, activa) {
      botones[casilla].classList.toggle("senalada", activa);
    }

    function marcarTurno(indice) {
      turno = indice;
      peones.forEach((p, i) => p.classList.toggle("activo", i === indice));
    }

    /** Cartel de pie en el centro del tablero con quien ha ganado, y confeti. */
    function celebrar(indice, nombre) {
      const cartel = crear("div", "cartel");
      const placa = crear("div", "placa");
      cartel.setAttribute("aria-hidden", "true"); // el panel ya lo dice
      placa.style.setProperty("--letras", Math.max(LETRAS_MINIMAS, [...nombre].length));
      placa.append(peon(COLORES_JUGADOR[indice]), crear("b", "", nombre), crear("span", "", "¡gana!"));
      cartel.append(placa);
      const delante = espacio(cartel).piezas;
      tableroEl.parentElement.append(delante);
      raiz.Confeti.lanzar(capa.querySelector(".centro").getBoundingClientRect());
    }

    return { ponerPeones, moverPeon, tirarDados, ofrecer, senalar, marcarTurno, celebrar };
  }

  raiz.Tablero = { montar, crear, icono, peon, rotulo, esperar, acelerar, ESQUINAS, COLORES_JUGADOR };
})(globalThis);
