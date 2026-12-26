// Los dados: con las aristas y las esquinas rebajadas, dibujados en un lienzo con la misma perspectiva que el tablero.
// En un lienzo y no con piezas en 3D porque sin tarjeta gráfica el navegador no puede con tantas.
(function (raiz) {
  const PUNTOS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  // Giro (x, y) que deja cada cara mirando hacia arriba en el tablero.
  const GIRO_CARA = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [180, 0] };
  // Hacia dónde mira cada cara: x a la derecha, y hacia el jugador, z hacia arriba.
  const NORMAL_CARA = { 1: [0, 0, 1], 2: [1, 0, 0], 3: [0, -1, 0], 4: [0, 1, 0], 5: [-1, 0, 0], 6: [0, 0, -1] };
  const LADO = 1.12; // en casillas, como todas las medidas del tablero
  const BISEL = 0.13; // cuánto se rebaja cada arista, en partes del lado
  const PLANO = 0.5 - BISEL; // hasta dónde llega la parte lisa de cada cara
  const SEPARACION = 0.227; // entre los puntos de una cara
  const RADIO_PUNTO = 0.088;
  const LADOS_PUNTO = 16;
  const LUZ = [-0.45, 0.25, 0.86];
  const LUZ_MINIMA = -0.46; // la mesa siempre refleja algo de luz hacia abajo
  const CAPAS_SOMBRA = 4; // una dentro de otra, para que el borde quede suave
  const DENSIDAD_MAXIMA = 2;
  const UNIDADES_LADO = 14.7; // casillas que mide el tablero con el borde, igual que --u en estilo.css
  const MARGEN = 1.24; // el lienzo es algo más ancho que el tablero
  const GIRO_VISTA_MS = 700; // lo que tarda en cambiar de vista, con un poco de margen
  const DENSIDAD_SENCILLA = 1.5;
  const SIGNOS = [-1, 1];
  const COLORES = { blanco: "#ffffff", rojo: "#e0313a", azul: "#2f6fe4", verde: "#1f9a55", dorado: "#f2b632", negro: "#3a3d4d" };
  const TINTA = "#1b1f4a";
  const OSCURECE = 0.21; // cuánta tinta tiene la cara a la que no le da la luz

  const escalar = (a, b) => a.reduce((total, n, i) => total + n * b[i], 0);
  const unitario = (a) => a.map((n) => n / Math.hypot(...a));
  const cruz = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
  const mezclar = (a, b, t) => a + (b - a) * t;

  /** Un punto del dado: a qué altura está en cada eje, dado en cualquier orden. */
  const enEjes = (...pares) => pares.reduce((punto, [eje, n]) => punto.map((v, i) => (i === eje % 3 ? n : v)), [0, 0, 0]);

  function crearCara(valor) {
    const normal = NORMAL_CARA[valor];
    const u = Math.abs(normal[0]) ? [0, 1, 0] : [1, 0, 0];
    const v = cruz(normal, u);
    const en = (a, b) => normal.map((n, i) => n * 0.5 + u[i] * a + v[i] * b);
    const circulo = (hueco, radio) => {
      const [x, y] = [(((hueco - 1) % 3) - 1) * SEPARACION, (Math.ceil(hueco / 3) - 2) * SEPARACION];
      return Array.from({ length: LADOS_PUNTO }, (_, i) => {
        const angulo = (i / LADOS_PUNTO) * 2 * Math.PI;
        return en(x + Math.cos(angulo) * radio, y + Math.sin(angulo) * radio);
      });
    };
    return {
      normal, vertices: [en(-PLANO, -PLANO), en(PLANO, -PLANO), en(PLANO, PLANO), en(-PLANO, PLANO)],
      puntos: PUNTOS[valor].flatMap((hueco) => [
        { esBorde: true, vertices: circulo(hueco, RADIO_PUNTO) }, { esBorde: false, vertices: circulo(hueco, RADIO_PUNTO * 0.84) },
      ]),
    };
  }

  /** Una tira inclinada entre cada dos caras y un triángulo entre cada tres. */
  function crearBiseles() {
    const aristas = [0, 1, 2].flatMap((eje) => SIGNOS.flatMap((a) => SIGNOS.map((b) => ({
      normal: unitario(enEjes([eje + 1, a], [eje + 2, b])), puntos: [],
      vertices: [[0.5, PLANO, -PLANO], [0.5, PLANO, PLANO], [PLANO, 0.5, PLANO], [PLANO, 0.5, -PLANO]]
        .map(([p, q, r]) => enEjes([eje + 1, a * p], [eje + 2, b * q], [eje, r])),
    }))));
    const esquinas = SIGNOS.flatMap((x) => SIGNOS.flatMap((y) => SIGNOS.map((z) => ({
      normal: unitario([x, y, z]), puntos: [],
      vertices: [0, 1, 2].map((eje) => [x, y, z].map((signo, i) => signo * (i === eje ? 0.5 : PLANO))),
    }))));
    return [...aristas, ...esquinas];
  }

  /** Deja los vértices en el sentido de las agujas del reloj, mirando la pieza desde fuera. */
  function orientar(pieza) {
    const [a, b, c] = pieza.vertices;
    const resta = (p, q) => p.map((n, i) => n - q[i]);
    const alDerecho = escalar(cruz(resta(b, a), resta(c, a)), pieza.normal) > 0;
    return alDerecho ? pieza : { ...pieza, vertices: [...pieza.vertices].reverse() };
  }

  const PIEZAS = [...Object.keys(PUNTOS).map(crearCara), ...crearBiseles()].map(orientar);

  /** Lo que hace rotateZ(giro) rotateX(gx) rotateY(gy) con una dirección. */
  function girar([x, y, z], [gx, gy], giro) {
    const [a, b, c] = [gx, gy, giro].map((grados) => grados * Math.PI / 180);
    const [x1, z1] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
    const [y2, z2] = [y * Math.cos(a) - z1 * Math.sin(a), y * Math.sin(a) + z1 * Math.cos(a)];
    return [x1 * Math.cos(c) - y2 * Math.sin(c), x1 * Math.sin(c) + y2 * Math.cos(c), z2];
  }

  const ENTRADAS = {
    lineal: (t) => t, cae: (t) => t * t, sube: (t) => 1 - (1 - t) ** 2, frena: (t) => 1 - (1 - t) ** 2.4,
  };

  /** Valores de un recorrido en el momento t (de 0 a 1). @param {{ en: number, valores: number[], paso?: string }[]} recorrido */
  function interpolar(recorrido, t) {
    const i = recorrido.findLastIndex((punto) => punto.en <= t);
    const [desde, hasta] = [recorrido[i], recorrido[i + 1]];
    if (!hasta) return desde.valores;
    const parte = ENTRADAS[desde.paso ?? "lineal"]((t - desde.en) / (hasta.en - desde.en));
    return desde.valores.map((n, j) => mezclar(n, hasta.valores[j], parte));
  }

  const canales = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

  /** El color del dado en una cara, según la luz que recibe (1 es toda). */
  function sombrear(color, luz) {
    const tinta = canales(TINTA);
    return `rgb(${canales(color).map((n, i) => Math.round(mezclar(n, tinta[i], (1 - luz) * OSCURECE))).join(" ")})`;
  }

  /** Los puntos: oscuros en los dados claros y blancos en los demás. */
  function coloresDePuntos(color) {
    const claridad = escalar(canales(color), [0.299, 0.587, 0.114]);
    return claridad > 150 ? { borde: "#333a86", fondo: "#0f1230" } : { borde: "#c9cee4", fondo: "#ffffff" };
  }

  function trazar(ctx, puntos, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    puntos.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  /** La sombra sigue al dado por el tablero, y cuanto más alto está, más grande y tenue es. */
  function pintarSombra(ctx, proyectar, { x, y, alto, giro }, { sencillo }) {
    const sube = Math.max(0, alto - LADO / 2);
    ctx.globalAlpha = (sencillo ? 0.45 : 0.2) / (1 + sube * 0.7);
    for (let capa = sencillo ? CAPAS_SOMBRA - 1 : 0; capa < CAPAS_SOMBRA; capa++) {
      const medio = (LADO / 2) * (1 + sube * 0.12) + 0.16 - capa * 0.07;
      const corte = medio * 0.7;
      const contorno = [[-corte, -medio], [corte, -medio], [medio, -corte], [medio, corte], [corte, medio], [-corte, medio], [-medio, corte], [-medio, -corte]];
      trazar(ctx, contorno.map(([a, b]) => {
        const [px, py] = girar([a, b, 0], [0, 0], giro);
        return proyectar([x - sube * 0.12 + px, y - sube * 0.06 + py, 0]);
      }), "#04061c");
    }
    ctx.globalAlpha = 1;
  }

  function pintarDado(ctx, proyectar, { x, y, alto, giro, caraX, caraY }, { color, sencillo }) {
    const puntosDe = coloresDePuntos(color);
    const colocar = (punto) => {
      const [a, b, c] = girar(punto, [caraX, caraY], giro);
      return proyectar([x + a * LADO, y + b * LADO, alto + c * LADO]);
    };
    PIEZAS.forEach(({ normal, vertices, puntos }) => {
      const contorno = vertices.map(colocar);
      const mira = girar(normal, [caraX, caraY], giro);
      if (!deFrente(contorno)) return;
      const luz = Math.max(LUZ_MINIMA, escalar(mira, LUZ));
      const deLaCara = sombrear(color, luz);
      trazar(ctx, contorno, deLaCara);
      ctx.strokeStyle = deLaCara; // tapa la rendija con la pieza de al lado
      ctx.lineWidth = 0.7;
      ctx.stroke();
      puntos.filter((punto) => !(sencillo && punto.esBorde))
        .forEach((punto) => trazar(ctx, punto.vertices.map(colocar), punto.esBorde ? puntosDe.borde : puntosDe.fondo));
    });
  }

  /** Los contornos van en el sentido de las agujas del reloj vistos desde fuera: al revés, es que está de espaldas. */
  function deFrente([a, b, c]) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
  }

  /** De casillas (desde el centro del tablero, z hacia arriba) a píxeles del lienzo, tal como está el tablero ahora mismo. */
  function crearProyeccion(mesa, tablero, izquierda) {
    const estilo = getComputedStyle(mesa);
    const distancia = parseFloat(estilo.perspective);
    const [ox, oy] = estilo.perspectiveOrigin.split(" ").map(parseFloat);
    const matriz = new DOMMatrix(getComputedStyle(tablero).transform);
    const unidad = tablero.offsetWidth / UNIDADES_LADO;
    const [cx, cy] = [tablero.offsetLeft + tablero.offsetWidth / 2, tablero.offsetTop + tablero.offsetHeight / 2];
    return ([x, y, z]) => {
      const p = matriz.transformPoint(new DOMPoint(x * unidad, y * unidad, z * unidad));
      const escala = distancia / (distancia - p.z);
      return [ox + (cx + p.x - ox) * escala - izquierda, oy + (cy + p.y - oy) * escala];
    };
  }

  /** El lienzo de los dados, encima del tablero. */
  function crearLienzo(tablero) {
    const mesa = tablero.parentElement;
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d");
    let posturas = [];
    let aspecto = { color: COLORES.blanco, sencillo: false };
    let ultima = 0; // solo sigue moviéndose la última tirada
    lienzo.className = "dados";
    lienzo.setAttribute("aria-hidden", "true");

    function pintar() {
      const densidad = Math.min(devicePixelRatio || 1, aspecto.sencillo ? DENSIDAD_SENCILLA : DENSIDAD_MAXIMA);
      const ancho = Math.round(tablero.offsetWidth * MARGEN);
      const alto = mesa.clientHeight;
      const izquierda = Math.round(tablero.offsetLeft + tablero.offsetWidth / 2 - ancho / 2);
      if (lienzo.width !== Math.round(ancho * densidad) || lienzo.height !== Math.round(alto * densidad)) {
        lienzo.width = Math.round(ancho * densidad);
        lienzo.height = Math.round(alto * densidad);
      }
      Object.assign(lienzo.style, { left: `${izquierda}px`, width: `${ancho}px`, height: `${alto}px` });
      ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
      ctx.clearRect(0, 0, ancho, alto);
      if (!posturas.length) return;
      const proyectar = crearProyeccion(mesa, tablero, izquierda);
      posturas.forEach((postura) => pintarSombra(ctx, proyectar, postura, aspecto));
      [...posturas].sort((a, b) => a.y - b.y).forEach((postura) => pintarDado(ctx, proyectar, postura, aspecto));
    }

    /** Llama a cadaVez con el avance, de 0 a 1, hasta acabar o hasta que empiece otra animación. */
    function animar(duracion, cadaVez) {
      const esta = ++ultima;
      const inicio = performance.now();
      const fotograma = () => {
        if (esta !== ultima) return;
        const t = duracion > 0 ? Math.min(1, (performance.now() - inicio) / duracion) : 1;
        cadaVez(t);
        pintar();
        if (t < 1) requestAnimationFrame(fotograma);
      };
      fotograma();
    }

    /** @param {{ sitio: object[], cara: object[] }[]} tiros recorridos de cada dado */
    function tirar(tiros, duracion) {
      animar(duracion, (t) => {
        posturas = tiros.map(({ sitio, cara }) => {
          const [x, y, alto, giro] = interpolar(sitio, t);
          const [caraX, caraY] = interpolar(cara, t);
          return { x, y, alto, giro, caraX, caraY };
        });
      });
    }

    /** @param {{ color?: string, sencillo?: boolean }} cambios */
    function vestir(cambios) {
      aspecto = { ...aspecto, ...cambios };
      pintar();
    }

    new ResizeObserver(pintar).observe(tablero);
    new ResizeObserver(pintar).observe(mesa);
    // Al cambiar de vista el tablero gira poco a poco, y los dados con él.
    tablero.addEventListener("transitionrun", ({ target, propertyName }) => {
      if (target !== tablero || propertyName !== "transform" || !posturas.length) return;
      const hasta = performance.now() + GIRO_VISTA_MS;
      const seguir = () => { pintar(); if (performance.now() < hasta) requestAnimationFrame(seguir); };
      seguir();
    });
    return { lienzo, tirar, vestir };
  }

  raiz.Dado = { crearLienzo, COLORES, sombrear, coloresDePuntos, girar, interpolar, PIEZAS, LADO, GIRO_CARA, NORMAL_CARA };
})(globalThis);
