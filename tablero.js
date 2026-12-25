// Dibuja el tablero, las fichas y los dados. No conoce las reglas: solo muestra lo que se le pide.
(function (raiz) {
  const SVG = "http://www.w3.org/2000/svg";
  const UNIDADES = 14; // 11 casillas de 1 y dos esquinas de 1,5
  const PASO_MS = 190;
  const TIRADA_MS = 1500;
  const BOTES = [0.38, 0.76]; // en qué parte de la tirada toca el dado el tablero
  const COLORES_JUGADOR = ["#e5262f", "#1f8f4d", "#f0b400", "#7a3fd1"];
  const HUECOS = [[-0.24, 0.02], [0.24, 0.02], [-0.24, 0.42], [0.24, 0.42]]; // sitio de cada ficha en su casilla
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
  const LAMINAS = 9; // el grosor del tablero se hace apilando láminas: así las esquinas también son redondas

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

  function peon(color) {
    const svg = crearSvg("0 0 40 64", "peon-svg");
    trazo(svg, { d: "M20 2a11 11 0 0 1 7 19.500c2 1.500 2 4 0 5 1 12 4 18 8 24 3 5 1 11-15 11S2 55.500 5 50.500c4-6 7-12 8-24-2-1-2-3.500 0-5A11 11 0 0 1 20 2z", fill: color, stroke: "#1b1f4a", "stroke-width": 2 });
    trazo(svg, { d: "M14 10a7 7 0 0 1 5-3M15 31c-1 9-3 14-6 19", fill: "none", stroke: "#fff", "stroke-opacity": 0.65, "stroke-width": 3, "stroke-linecap": "round" });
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

  function posicion(casilla, hueco) {
    const [dx, dy] = HUECOS[hueco];
    if (casilla === "centro") return { x: 7 + dx * 2.4, y: 7 + dy * 2.4 - 0.2 };
    const { fila, col } = rejilla(casilla);
    return { x: centroEje(col) + dx, y: centroEje(fila) + dy };
  }

  /** Las primeras láminas sobresalen cada vez un poco más y redondean el borde de arriba. */
  function crearGrosor() {
    return Array.from({ length: LAMINAS }, (_, i) => {
      const lamina = crear("div", "lamina");
      const hondo = (i + 1) / LAMINAS;
      const saliente = 0.09 * Math.sqrt(1 - (1 - Math.min(1, hondo * 2.5)) ** 2);
      lamina.style.setProperty("--hondo", hondo.toFixed(3));
      lamina.style.setProperty("--saliente", saliente.toFixed(3));
      return lamina;
    });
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
    meta.append(icono(ESQUINAS.comodin.icono));
    const rotuloLejano = rotulo("TETRAVIAL");
    rotuloLejano.classList.add("lejano");
    centro.append(rotuloLejano, meta, rotulo("TETRAVIAL"));
    capa.append(centro);
    const dados = [Dado.crear(), Dado.crear()];
    capa.append(...dados.flatMap((d) => [d.sombra, d.dado]));
    tableroEl.append(...crearGrosor(), capa);

    let peones = [];

    function colocar(indice, casilla) {
      const { x, y } = posicion(casilla, indice);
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
        capa.append(ficha);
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
      raiz.Sonido.dados(valores.length, quieto ? [0] : BOTES.map((parte) => (parte * TIRADA_MS * ritmo) / 1000));
      dados.forEach(({ dado, cubo, sombra, iluminar }, i) => {
        [dado, sombra].forEach((nodo) => nodo.classList.toggle("visible", i < valores.length));
        if (i >= valores.length) return;
        const [gx, gy] = Dado.GIRO_CARA[valores[i]];
        const lado = i === 0 ? -1 : 1;
        const x = lado * (1.2 + Math.random() * 0.8);
        const y = 0.3 + Math.random() * 0.8;
        const giro = Math.random() * 70 - 35;
        const en = (dx, dy, alto, z) =>
          `translate3d(calc(var(--u) * ${dx}), calc(var(--u) * ${dy}), calc(var(--u) * ${alto})) rotateZ(${z}deg)`;
        // La sombra sigue al dado por el tablero, y cuanto más alto está, más grande y tenue es.
        const debajo = (dx, dy, alto, z) => ({
          transform: `translate3d(calc(var(--u) * ${dx - alto * 0.12}), calc(var(--u) * ${dy - alto * 0.06}), 1px) rotateZ(${z}deg) scale(${1 + alto * 0.12})`,
          opacity: 1 / (1 + alto * 0.7),
        });
        const reposo = 0.56; // medio dado: apoyado en el tablero
        const final = en(x, y, reposo, giro);
        const caraFinal = `rotateX(${gx}deg) rotateY(${gy}deg)`;
        dado.style.transform = final;
        Object.assign(sombra.style, debajo(x, y, 0, giro));
        iluminar(valores[i], giro);
        cubo.style.transform = caraFinal;
        if (quieto) return;
        const tiempo = { duration: TIRADA_MS * ritmo, easing: "linear" };
        dado.animate([
          { transform: en(x + lado, 7, 5, giro - 300), easing: "ease-in" },
          { transform: en(x + lado * 0.8, 3.4, reposo + 0.2, giro - 170), offset: BOTES[0], easing: "ease-out" },
          { transform: en(x + lado * 0.5, 1.8, 2, giro - 90), offset: 0.56, easing: "ease-in" },
          { transform: en(x + lado * 0.2, y + 0.4, reposo + 0.1, giro - 30), offset: BOTES[1], easing: "ease-out" },
          { transform: en(x + lado * 0.1, y + 0.2, 0.9, giro - 10), offset: 0.87, easing: "ease-in" },
          { transform: final },
        ], tiempo);
        sombra.animate([
          { ...debajo(x + lado, 7, 4.4, giro - 300), easing: "ease-in" },
          { ...debajo(x + lado * 0.8, 3.4, 0.2, giro - 170), offset: BOTES[0], easing: "ease-out" },
          { ...debajo(x + lado * 0.5, 1.8, 1.4, giro - 90), offset: 0.56, easing: "ease-in" },
          { ...debajo(x + lado * 0.2, y + 0.4, 0.1, giro - 30), offset: BOTES[1], easing: "ease-out" },
          { ...debajo(x + lado * 0.1, y + 0.2, 0.3, giro - 10), offset: 0.87, easing: "ease-in" },
          debajo(x, y, 0, giro),
        ], tiempo);
        cubo.animate([
          { transform: `rotateX(${gx + 900}deg) rotateY(${gy - 720 * lado}deg)`, easing: "cubic-bezier(.2,.6,.4,1)" },
          { transform: caraFinal, offset: 0.9 },
          { transform: caraFinal },
        ], tiempo);
      });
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
      capa.append(cartel);
      raiz.Confeti.lanzar(capa.querySelector(".centro").getBoundingClientRect());
    }

    return { ponerPeones, moverPeon, tirarDados, ofrecer, senalar, marcarTurno, celebrar };
  }

  raiz.Tablero = { montar, crear, icono, peon, rotulo, esperar, acelerar, ESQUINAS, COLORES_JUGADOR };
})(globalThis);
