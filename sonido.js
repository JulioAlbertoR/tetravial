// Efectos: los dados son grabaciones de Kenney (kenney.nl, licencia CC0); los demás se generan al vuelo.
(function (raiz) {
  const CLAVE = "tetravial.silencio";
  const GRABACIONES = { 1: ["un-dado-1", "un-dado-2", "un-dado-3", "un-dado-4"], 2: ["dos-dados-1", "dos-dados-2", "dos-dados-3"] };
  // Cuándo empieza, cuánto dura (en segundos) y las notas que suenan a la vez: ta-ta-ta-taaa, ta-ta-ta, ¡taaaa!
  const FANFARRIA = [
    [0, 0.14, 392], [0.18, 0.14, 392], [0.36, 0.14, 392],
    [0.54, 0.5, 261.6, 329.6, 523.3], [1.08, 0.32, 261.6, 349.2, 440], [1.44, 0.15, 293.7, 392, 493.9],
    [1.62, 0.32, 293.7, 392, 587.3], [1.98, 1.7, 196, 261.6, 329.6, 392, 523.3, 659.3, 784],
  ];
  const VOLUMEN_BOTES = [0.8, 0.4]; // cada bote suena más flojo que el anterior
  const cargadas = new Map(); // nombre -> AudioBuffer
  let banda = null; // por donde sale la fanfarria
  let cargando = null;
  let contexto = null;
  let silencio = leer();
  let callado = false; // mientras se repasa deprisa una partida online

  function leer() {
    try { return localStorage.getItem(CLAVE) === "1"; } catch { return false; } // navegador sin almacenamiento
  }

  /** Si falta alguna grabación no pasa nada: se usa otra o, si no hay ninguna, el golpe generado. */
  const cargarGrabaciones = () => Promise.all(Object.values(GRABACIONES).flat().map(async (nombre) => {
    try {
      const respuesta = await fetch(`sonidos/${nombre}.mp3`);
      if (!respuesta.ok) throw new Error(`${nombre}: ${respuesta.status}`);
      cargadas.set(nombre, await contexto.decodeAudioData(await respuesta.arrayBuffer()));
    } catch (error) {
      console.warn("No se ha podido cargar un sonido", error);
    }
  }));

  /** Los móviles no dejan sonar nada hasta que se toca la pantalla, y lo cortan al bloquearla. */
  function despertar() {
    contexto ??= new AudioContext();
    cargando ??= cargarGrabaciones();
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

  function reproducir(nombre, cuando, volumen) {
    const fuente = contexto.createBufferSource();
    const nivel = contexto.createGain();
    fuente.buffer = cargadas.get(nombre);
    fuente.playbackRate.value = 0.95 + Math.random() * 0.1; // para que dos tiradas no suenen idénticas
    nivel.gain.value = volumen;
    fuente.connect(nivel).connect(contexto.destination);
    fuente.start(contexto.currentTime + cuando);
  }

  /** @param {1 | 2} cuantos dados que se tiran @param {number[]} botes segundos que faltan para cada golpe en el tablero */
  function dados(cuantos, botes) {
    if (silencio || callado) return;
    const disponibles = GRABACIONES[cuantos].filter((nombre) => cargadas.has(nombre));
    const primera = Math.floor(Math.random() * disponibles.length);
    botes.forEach((cuando, i) => {
      if (disponibles.length) reproducir(disponibles[(primera + i) % disponibles.length], cuando, VOLUMEN_BOTES[i]);
      else [0, 0.05].forEach((eco) => nota(200, cuando + eco, 0.05, 0.2, "square"));
    });
  }

  /** Una nota de metal: dos sierras algo desafinadas que se abren al atacar, como al soplar fuerte. */
  function metal(frecuencia, inicio, duracion, volumen) {
    const filtro = contexto.createBiquadFilter();
    const nivel = contexto.createGain();
    const fin = inicio + duracion;
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(frecuencia * 1.5, inicio);
    filtro.frequency.linearRampToValueAtTime(frecuencia * 6, inicio + 0.05);
    filtro.frequency.exponentialRampToValueAtTime(frecuencia * 3, fin);
    nivel.gain.setValueAtTime(0, inicio);
    nivel.gain.linearRampToValueAtTime(volumen, inicio + 0.025);
    nivel.gain.setValueAtTime(volumen * 0.8, Math.max(inicio + 0.03, fin - 0.08));
    nivel.gain.linearRampToValueAtTime(0, fin);
    filtro.connect(nivel).connect(banda);
    [-5, 5].forEach((desafine) => {
      const onda = contexto.createOscillator();
      onda.type = "sawtooth";
      onda.frequency.value = frecuencia;
      onda.detune.value = desafine;
      onda.connect(filtro);
      onda.start(inicio);
      onda.stop(fin);
    });
  }

  function timbal(inicio, volumen) {
    const onda = contexto.createOscillator();
    const nivel = contexto.createGain();
    onda.frequency.setValueAtTime(130, inicio);
    onda.frequency.exponentialRampToValueAtTime(62, inicio + 0.12);
    nivel.gain.setValueAtTime(volumen, inicio);
    nivel.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.7);
    onda.connect(nivel).connect(banda);
    onda.start(inicio);
    onda.stop(inicio + 0.7);
  }

  function platillo(inicio, duracion, volumen) {
    const muestras = Math.floor(contexto.sampleRate * duracion);
    const ruido = contexto.createBuffer(1, muestras, contexto.sampleRate);
    ruido.getChannelData(0).forEach((_, i, datos) => { datos[i] = (Math.random() * 2 - 1) * (1 - i / muestras) ** 3; });
    const fuente = contexto.createBufferSource();
    const filtro = contexto.createBiquadFilter();
    const nivel = contexto.createGain();
    fuente.buffer = ruido;
    filtro.type = "highpass";
    filtro.frequency.value = 5000;
    nivel.gain.value = volumen;
    fuente.connect(filtro).connect(nivel).connect(banda);
    fuente.start(inicio);
  }

  function fanfarria() {
    if (silencio || callado) return;
    contexto ??= new AudioContext();
    banda = contexto.createGain();
    banda.gain.value = 0.7;
    banda.connect(contexto.destination);
    const inicio = contexto.currentTime + 0.05;
    FANFARRIA.forEach(([cuando, duracion, ...voces]) =>
      voces.forEach((frecuencia) => metal(frecuencia, inicio + cuando, duracion, 0.26 / Math.sqrt(voces.length))));
    [[0.54, 0.5], [1.08, 0.4], [1.62, 0.7], [1.8, 0.3], [1.98, 0.8]].forEach(([cuando, volumen]) => timbal(inicio + cuando, volumen));
    platillo(inicio + 0.54, 0.8, 0.1);
    platillo(inicio + 1.98, 2.2, 0.22);
  }

  const melodia = (notas, separacion, duracion, volumen = 0.16) =>
    notas.forEach((f, i) => nota(f, i * separacion, duracion, volumen));

  raiz.Sonido = {
    paso: () => nota(520, 0, 0.06, 0.08),
    dados,
    acierto: () => melodia([523, 659, 784], 0.09, 0.25),
    fallo: () => melodia([233, 175], 0.16, 0.3),
    miTurno: () => melodia([784, 1047, 784, 1047], 0.13, 0.35, 0.3),
    turnoAjeno: () => nota(392, 0, 0.3, 0.12),
    victoria: fanfarria,
    enSilencio: () => silencio,
    callar(si) { callado = si; },
    alternar() {
      silencio = !silencio;
      if (silencio) banda?.disconnect(); // la fanfarria es larga: se corta en el acto
      try { localStorage.setItem(CLAVE, silencio ? "1" : "0"); } catch { /* sin almacenamiento, dura lo que la página */ }
      return silencio;
    },
  };
})(globalThis);
