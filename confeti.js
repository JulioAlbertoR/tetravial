// Confeti con los colores de las casillas. Se dibuja encima de todo y se quita solo.
(function (raiz) {
  const PAPELES = 260;
  const DURACION_S = 6;
  const DESVANECER_S = 1;
  const GRAVEDAD = 620; // píxeles por segundo al cuadrado
  const FRENO = 1.5; // cuánto lo frena el aire
  const PASO_MAXIMO_S = 0.05; // si la página se para un momento, que no den un salto
  const DENSIDAD_MAXIMA = 2; // más puntos por píxel solo gastarían batería

  const entre = (a, b) => a + Math.random() * (b - a);

  /** Salen de los dos lados del cartel, hacia arriba y hacia fuera. */
  function crearPapel(i, { x, y, ancho }, fuerza) {
    const lado = i % 2 ? 1 : -1;
    return {
      x: x + lado * ancho * 0.4, y,
      vx: lado * entre(-0.25, 1) * fuerza.x, vy: -entre(0.35, 1) * fuerza.y,
      sale: entre(0, 0.5), lado: entre(6, 12), color: TEMAS[i % TEMAS.length].color,
      giro: entre(0, 6), velocidadGiro: entre(-6, 6), vuelta: entre(0, 6), velocidadVuelta: entre(5, 12), vaiven: entre(20, 60),
    };
  }

  function mover(papel, dt) {
    const freno = Math.exp(-FRENO * dt);
    return {
      ...papel, x: papel.x + (papel.vx + Math.sin(papel.vuelta) * papel.vaiven) * dt, y: papel.y + papel.vy * dt,
      vx: papel.vx * freno, vy: papel.vy * freno + GRAVEDAD * dt,
      giro: papel.giro + papel.velocidadGiro * dt, vuelta: papel.vuelta + papel.velocidadVuelta * dt,
    };
  }

  function dibujar(ctx, papel, densidad) {
    const cara = Math.cos(papel.vuelta); // al dar la vuelta se ve de canto
    const [cos, sen] = [Math.cos(papel.giro) * densidad, Math.sin(papel.giro) * densidad];
    ctx.setTransform(cos, sen, -sen * cara, cos * cara, papel.x * densidad, papel.y * densidad);
    ctx.fillStyle = papel.color;
    ctx.fillRect(-papel.lado / 2, -papel.lado / 2, papel.lado, papel.lado);
  }

  /** @param {DOMRect} caja de dónde sale, en la ventana */
  function lanzar(caja) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lienzo = document.createElement("canvas");
    const densidad = Math.min(devicePixelRatio || 1, DENSIDAD_MAXIMA);
    lienzo.className = "confeti";
    lienzo.setAttribute("aria-hidden", "true");
    lienzo.width = innerWidth * densidad;
    lienzo.height = innerHeight * densidad;
    document.body.append(lienzo);
    const ctx = lienzo.getContext("2d");
    const origen = { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2, ancho: caja.width };
    // Lo justo para llegar a los lados y asomar por arriba, sea la pantalla grande o pequeña.
    const fuerza = { x: innerWidth * 0.8, y: 1.45 * Math.sqrt(2 * GRAVEDAD * (Math.max(0, origen.y) + 60)) };
    let papeles = Array.from({ length: PAPELES }, (_, i) => crearPapel(i, origen, fuerza));
    let tiempo = 0;
    let anterior = null;
    const fotograma = (ahora) => {
      const dt = Math.min(PASO_MAXIMO_S, (ahora - (anterior ?? ahora)) / 1000);
      anterior = ahora;
      tiempo += dt;
      papeles = papeles.map((p) => (tiempo > p.sale ? mover(p, dt) : p)).filter((p) => p.y < innerHeight + p.lado);
      if (tiempo > DURACION_S || !papeles.length) return lienzo.remove();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, lienzo.width, lienzo.height);
      ctx.globalAlpha = Math.min(1, (DURACION_S - tiempo) / DESVANECER_S);
      papeles.filter((p) => tiempo > p.sale).forEach((p) => dibujar(ctx, p, densidad));
      return requestAnimationFrame(fotograma);
    };
    requestAnimationFrame(fotograma);
  }

  raiz.Confeti = { lanzar };
})(globalThis);
