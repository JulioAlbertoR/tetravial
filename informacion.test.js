const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { URL_APOYO, LADO_QR, DIBUJO_QR } = require("./informacion.js");

test("el apoyo va a la página de Ko-fi de Tessivar", () => {
  assert.equal(URL_APOYO, "https://ko-fi.com/tessivar");
});

test("la página no carga nada de Ko-fi", () => {
  const web = fs.readdirSync(__dirname).filter((f) => /\.(html|js|css)$/.test(f) && !f.endsWith(".test.js"));
  for (const archivo of web) {
    const texto = fs.readFileSync(`${__dirname}/${archivo}`, "utf8");
    assert.doesNotMatch(texto, /(src=|import|url\()[^>\n]*ko-fi|storage\.ko-fi|ko-fi\.com\/widgets/i, archivo);
  }
});

test("el QR no se sale de su cuadro y tiene las tres esquinas", () => {
  const trazos = [...DIBUJO_QR.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)].map(([, ...n]) => n.map(Number));
  assert.equal(trazos.map(([x, y, n]) => `M${x} ${y}h${n}v1h-${n}z`).join(""), DIBUJO_QR);
  assert.ok(trazos.every(([x, y, n]) => x + n <= LADO_QR && y < LADO_QR));
  for (const [x, y] of [[0, 0], [LADO_QR - 7, 0], [0, LADO_QR - 7]]) {
    assert.ok(trazos.some(([a, b, n]) => a === x && b === y && n === 7), `esquina ${x},${y}`);
  }
});
