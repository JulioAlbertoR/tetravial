const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { recursosDe } = require("./sw.js");

const leer = (nombre) => fs.readFileSync(path.join(__dirname, nombre), "utf8");

test("de la página salen sus archivos, sin repetir y sin los de otras webs", () => {
  const html = '<link href="a.css?v=3"><script src="b/c.js?v=3"></script><script src="b/c.js?v=3"></script>'
    + '<script src="https://otra.web/x.js?v=3"></script><a href="privacidad.html">';
  assert.deepEqual(recursosDe(html), ["a.css?v=3", "b/c.js?v=3"]);
});

test("todos los archivos que se guardan para jugar sin conexión existen y son de la misma versión", () => {
  const recursos = recursosDe(leer("index.html"));
  assert.equal(new Set(recursos.map((r) => r.split("?")[1])).size, 1);
  for (const recurso of recursos) assert.ok(fs.existsSync(path.join(__dirname, recurso.split("?")[0])), recurso);
  const enlazados = [...leer("index.html").matchAll(/<script src="([^"]+)"/g)].map(([, ruta]) => ruta);
  assert.deepEqual(enlazados.filter((ruta) => !recursos.includes(ruta)), [], "algún script no lleva versión");
});

test("la ficha de la aplicación tiene los iconos que piden los móviles", () => {
  const ficha = JSON.parse(leer("aplicacion.webmanifest"));
  assert.equal(ficha.display, "standalone");
  for (const medida of [192, 512]) {
    const icono = ficha.icons.find((i) => i.sizes === `${medida}x${medida}` && i.purpose === "any");
    const png = fs.readFileSync(path.join(__dirname, icono.src));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [medida, medida]);
  }
  assert.ok(ficha.icons.some((i) => i.purpose === "maskable"));
});
