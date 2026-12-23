// Preguntas enviadas por la gente y aprobadas. Lo escribe revision/revisar.js: no se edita a mano.
for (const [tema, lineas] of Object.entries({})) {
  globalThis.BANCO[tema] = [globalThis.BANCO[tema].trim(), ...lineas].join("\n");
}
