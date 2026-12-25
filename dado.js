// Un dado con las aristas y las esquinas rebajadas, y la luz que recibe cada cara al quedar quieto.
(function (raiz) {
  const PUNTOS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  // Giro (x, y) que deja cada cara mirando hacia arriba en el tablero.
  const GIRO_CARA = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [180, 0] };
  // Hacia dónde mira cada cara: x a la derecha, y hacia el jugador, z hacia arriba.
  const NORMAL_CARA = { 1: [0, 0, 1], 2: [1, 0, 0], 3: [0, -1, 0], 4: [0, 1, 0], 5: [-1, 0, 0], 6: [0, 0, -1] };
  const BISEL = 0.13; // cuánto se rebaja cada arista, en partes del lado (igual que --bisel en estilo.css)
  const SOLAPE = 0.012; // para que no se vean rendijas entre las piezas
  const LUZ = [-0.45, 0.25, 0.86];
  const SOMBRA = -0.46;
  const SIGNOS = [-1, 1];

  const suma = (a, b) => a.map((n, i) => n + b[i]);
  const por = (a, k) => a.map((n) => n * k);
  const escalar = (a, b) => a.reduce((total, n, i) => total + n * b[i], 0);
  const unitario = (a) => por(a, 1 / Math.hypot(...a));
  const cruz = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];

  function pieza(clase, { ancho, alto, centro, u, v, normal }) {
    const nodo = document.createElement("div");
    const lado = (n) => `calc(var(--d) * ${n.toFixed(4)})`;
    nodo.className = clase;
    Object.assign(nodo.style, { width: lado(ancho), height: lado(alto), left: lado(0.5 - ancho / 2), top: lado(0.5 - alto / 2) });
    const ejes = [u, v, normal].map((eje) => [...eje.map((n) => n.toFixed(5)), 0].join());
    nodo.style.transform = `translate3d(${centro.map(lado).join()}) matrix3d(${ejes.join()},0,0,0,1)`;
    return { nodo, normal };
  }

  /** Las doce aristas: una tira inclinada entre cada dos caras. */
  function aristas() {
    return [0, 1, 2].flatMap((eje) => SIGNOS.flatMap((a) => SIGNOS.map((b) => {
      const u = [0, 0, 0];
      const normal = [0, 0, 0];
      u[eje] = 1;
      normal[(eje + 1) % 3] = a;
      normal[(eje + 2) % 3] = b;
      const n = unitario(normal);
      return pieza("arista", {
        ancho: 1 - 2 * BISEL + SOLAPE, alto: BISEL * Math.SQRT2 + SOLAPE,
        centro: por(normal, 0.5 - BISEL / 2), u, v: cruz(n, u), normal: n,
      });
    })));
  }

  /** Las ocho esquinas: un triángulo entre cada tres aristas. */
  function esquinas() {
    const ancho = BISEL * Math.SQRT2 + SOLAPE * 2;
    const alto = ancho * Math.sqrt(3) / 2;
    return SIGNOS.flatMap((x) => SIGNOS.flatMap((y) => SIGNOS.map((z) => {
      const centro = por([x, y, z], 0.5 - 2 * BISEL / 3);
      const punta = [x * 0.5, y * (0.5 - BISEL), z * (0.5 - BISEL)];
      const normal = unitario([x, y, z]);
      const v = unitario(suma(centro, por(punta, -1)));
      return pieza("pico", { ancho, alto, centro: suma(centro, por(v, -alto / 6)), u: cruz(v, normal), v, normal });
    })));
  }

  function caras() {
    return Object.entries(PUNTOS).map(([cara, huecos]) => {
      const nodo = document.createElement("div");
      nodo.className = `cara cara-${cara}`;
      huecos.forEach((hueco) => {
        const punto = document.createElement("i");
        punto.style.gridArea = `${Math.ceil(hueco / 3)} / ${((hueco - 1) % 3) + 1}`;
        nodo.append(punto);
      });
      return { nodo, normal: NORMAL_CARA[cara] };
    });
  }

  /** Lo que hace rotateZ(giro) rotateX(gx) rotateY(gy) con una dirección. */
  function girar([x, y, z], [gx, gy], giro) {
    const [a, b, c] = [gx, gy, giro].map((grados) => grados * Math.PI / 180);
    const [x1, z1] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
    const [y2, z2] = [y * Math.cos(a) - z1 * Math.sin(a), y * Math.sin(a) + z1 * Math.cos(a)];
    return [x1 * Math.cos(c) - y2 * Math.sin(c), x1 * Math.sin(c) + y2 * Math.cos(c), z2];
  }

  function crear() {
    const dado = document.createElement("div");
    const cubo = document.createElement("div");
    const sombra = document.createElement("div");
    dado.className = "dado";
    cubo.className = "cubo";
    sombra.className = "sombra-dado";
    const piezas = [...caras(), ...aristas(), ...esquinas()];
    cubo.append(...piezas.map((p) => p.nodo));
    dado.append(cubo);
    /** @param {number} valor cara que queda arriba @param {number} giro grados sobre el tablero */
    const iluminar = (valor, giro) => piezas.forEach(({ nodo, normal }) => {
      const recibe = escalar(girar(normal, GIRO_CARA[valor], giro), LUZ);
      const luz = recibe < SOMBRA ? -recibe : recibe; // lo de abajo solo se ve en el aire: ahí también le da la luz
      nodo.style.setProperty("--luz", `hsl(228 32% ${(100 - (1 - luz) * 17).toFixed(1)}%)`);
    });
    return { dado, cubo, sombra, iluminar };
  }

  raiz.Dado = { crear, girar, GIRO_CARA, NORMAL_CARA };
})(globalThis);
