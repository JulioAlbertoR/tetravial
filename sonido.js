// Efectos generados al vuelo, sin archivos de audio.
(function (raiz) {
  const CLAVE = "tetravial.silencio";
  let contexto = null;
  let silencio = leer();
  let callado = false; // mientras se repasa deprisa una partida online

  function leer() {
    try { return localStorage.getItem(CLAVE) === "1"; } catch { return false; } // navegador sin almacenamiento
  }

  /** Los móviles no dejan sonar nada hasta que se toca la pantalla, y lo cortan al bloquearla. */
  function despertar() {
    contexto ??= new AudioContext();
    if (contexto.state !== "running") contexto.resume().catch(() => { /* se reintenta con el toque siguiente */ });
  }
  ["pointerup", "keydown"].forEach((gesto) => raiz.addEventListener(gesto, despertar));

  function nota(frecuencia, cuando, duracion, volumen, tipo = "triangle") {
    if (silencio || callado) return;
    contexto ??= new AudioContext();
    const inicio = contexto.currentTime + cuando;
    const onda = contexto.createOscillator();
    const nivel = contexto.createGain();
    onda.type = tipo;
    onda.frequency.value = frecuencia;
    nivel.gain.setValueAtTime(volumen, inicio);
    nivel.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    onda.connect(nivel).connect(contexto.destination);
    onda.start(inicio);
    onda.stop(inicio + duracion);
  }

  const melodia = (notas, separacion, duracion, volumen = 0.16) =>
    notas.forEach((f, i) => nota(f, i * separacion, duracion, volumen));

  raiz.Sonido = {
    paso: () => nota(520, 0, 0.06, 0.08),
    dados: () => [0.55, 0.6, 0.86, 0.92, 1.12, 1.16, 1.3].forEach((t, i) => nota(170 + (i % 3) * 60, t, 0.05, 0.2, "square")),
    acierto: () => melodia([523, 659, 784], 0.09, 0.25),
    fallo: () => melodia([233, 175], 0.16, 0.3),
    miTurno: () => melodia([784, 1047, 784, 1047], 0.13, 0.35, 0.3),
    turnoAjeno: () => nota(392, 0, 0.3, 0.12),
    victoria: () => melodia([523, 659, 784, 1047, 784, 1047], 0.14, 0.4),
    enSilencio: () => silencio,
    callar(si) { callado = si; },
    alternar() {
      silencio = !silencio;
      try { localStorage.setItem(CLAVE, silencio ? "1" : "0"); } catch { /* sin almacenamiento, dura lo que la página */ }
      return silencio;
    },
  };
})(globalThis);
