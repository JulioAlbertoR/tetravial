// Preguntas enviadas por la gente y aprobadas. Lo escribe revision/revisar.js: no se edita a mano.
for (const [tema, lineas] of Object.entries({
  "mitologia": [
    "1|¿De qué animal es la cabeza del Minotauro?|Toro|León|Caballo|Cabra"
  ],
  "geografia": [
    "1|¿En qué país está la ciudad de Toronto?|Canadá|Estados Unidos|Reino Unido|Australia"
  ]
})) {
  globalThis.BANCO[tema] = [globalThis.BANCO[tema].trim(), ...lineas].join("\n");
}
