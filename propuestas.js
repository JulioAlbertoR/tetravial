// Normas que debe cumplir una pregunta de la gente. Las usan el juego, antes de enviar, y la revisión, al recibir.
(function (raiz) {
  const PREGUNTA_MIN = 12;
  const PREGUNTA_MAX = 140;
  const RESPUESTA_MAX = 70;
  const PARECIDO_MAX = 0.8;
  const MAYUSCULAS_MAX = 0.7;
  const LETRAS_PARA_MIRAR_GRITOS = 15;
  // El separador «|» y los signos de código no pueden aparecer dentro de una pregunta.
  const SIGNOS_PROHIBIDOS = /[|<>`\\{}$\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufffd]/;
  const CONTACTO = /https?:|www\.|@\w|\b[\w-]+\.(?:com|es|net|org|io|tv|gg|info)\b|(?:^|\D)[6789]\d{2}[ -]?\d{3}[ -]?\d{3}(?:\D|$)/i;
  const REPETIDO = /(.)\1{4,}/;
  const INSULTOS = /\b(?:put[ao]s?|hijoputa|mierdas?|gilipollas?|cabron(?:es|a|as)?|subnormal(?:es)?|maric(?:on|ones|as?)|cono|joder|follar|zorras?|retrasad[ao]s?|pendej[ao]s?|imbecil(?:es)?|idiotas?)\b/;

  /** @typedef {{ tema: string, dificultad: number, texto: string, correcta: string, malas: string[] }} Propuesta */

  const limpiar = (texto) => String(texto ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  /** Sin tildes, mayúsculas ni signos, para comparar. */
  const simplificar = (texto) =>
    texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

  /** Quita espacios de sobra y pone los signos de interrogación si faltan. @returns {Propuesta} */
  function ordenar({ tema, dificultad, texto, correcta, malas }) {
    const limpio = limpiar(texto);
    const cerrada = !limpio || limpio.endsWith("?") ? limpio : `${limpio}?`;
    return {
      tema, dificultad: Number(dificultad), correcta: limpiar(correcta), malas: malas.map(limpiar),
      texto: !cerrada || cerrada.includes("¿") ? cerrada : `¿${cerrada}`,
    };
  }

  function grita(texto) {
    const letras = texto.replace(/[^\p{L}]/gu, "");
    return letras.length >= LETRAS_PARA_MIRAR_GRITOS
      && letras.replace(/[^\p{Lu}]/gu, "").length / letras.length > MAYUSCULAS_MAX;
  }

  /** De 0 a 1: palabras en común entre dos preguntas. */
  function parecido(a, b) {
    const [unas, otras] = [a, b].map((t) => new Set(simplificar(t).split(" ")));
    const comunes = [...unas].filter((p) => otras.has(p)).length;
    return comunes / (unas.size + otras.size - comunes);
  }

  /**
   * @param {Propuesta} propuesta ya ordenada @param {string[]} temas @param {string[]} existentes textos del mismo tema
   * @returns {string | null} qué hay que arreglar, o null si cumple las normas
   */
  function problema({ tema, dificultad, texto, correcta, malas }, temas, existentes = []) {
    const respuestas = [correcta, ...malas];
    const todo = [texto, ...respuestas];
    const junto = todo.join(" ");
    if (!temas.includes(tema)) return "Elige un tema.";
    if (![1, 2, 3, 4].includes(dificultad)) return "Elige una dificultad.";
    if (malas.length !== 3 || todo.some((t) => !t)) return "Rellena la pregunta y las cuatro respuestas.";
    if (texto.length < PREGUNTA_MIN) return "La pregunta es demasiado corta.";
    if (texto.length > PREGUNTA_MAX) return `La pregunta no puede pasar de ${PREGUNTA_MAX} letras.`;
    if (respuestas.some((r) => r.length > RESPUESTA_MAX)) return `Cada respuesta puede tener ${RESPUESTA_MAX} letras como mucho.`;
    if (todo.some((t) => SIGNOS_PROHIBIDOS.test(t))) return "Quita los signos | < > { } $ \\ y `.";
    if (new Set(respuestas.map((r) => simplificar(r) || r)).size !== 4) return "Las cuatro respuestas tienen que ser distintas.";
    if (CONTACTO.test(junto)) return "No pongas enlaces, correos ni teléfonos.";
    if (INSULTOS.test(simplificar(junto))) return "Quita las palabras ofensivas.";
    if (grita(texto) || REPETIDO.test(junto)) return "Escribe sin mayúsculas seguidas ni letras repetidas.";
    if (existentes.some((e) => parecido(e, texto) >= PARECIDO_MAX)) return "Esa pregunta ya está en el juego.";
    return null;
  }

  /** Un nombre que puede ver cualquiera: sin insultos, contactos ni signos raros. */
  const nombreValido = (nombre) => !SIGNOS_PROHIBIDOS.test(nombre) && !CONTACTO.test(nombre) && !INSULTOS.test(simplificar(nombre));

  const escribir = (p) => [p.tema, p.dificultad, p.texto, p.correcta, ...p.malas].join("|");

  /** @returns {Propuesta} */
  function leer(linea) {
    const [tema, dificultad, texto, correcta, ...malas] = String(linea).split("|");
    return ordenar({ tema, dificultad, texto, correcta, malas });
  }

  const api = { PREGUNTA_MAX, RESPUESTA_MAX, ordenar, problema, nombreValido, escribir, leer };
  raiz.Propuestas = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
