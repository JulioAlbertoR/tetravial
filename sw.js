// Lo que hace que la aplicación se abra sin conexión. La página se pide siempre a la red, para tener la última
// versión (online hace falta la misma que los demás), y solo si no hay red se usa la copia guardada.
(function (raiz) {
  const CAJON = "tetravial";
  const PORTADA = "./";
  const ESPERA_MS = 5000; // con muy mala cobertura, mejor abrir la copia que no abrir

  /** Los archivos del juego que carga la página, sin los de otras webs. */
  const recursosDe = (html) => [...new Set([...html.matchAll(/(?:src|href)="([^"#:]+\?v=\d+)"/g)].map(([, ruta]) => ruta))];

  /** La página nueva solo sustituye a la guardada cuando ya están todos sus archivos: así nunca queda a medias. */
  async function guardarVersion(respuesta) {
    const cajon = await caches.open(CAJON);
    const recursos = recursosDe(await respuesta.clone().text());
    const hay = await Promise.all(recursos.map((ruta) => cajon.match(ruta)));
    await cajon.addAll(recursos.filter((_, i) => !hay[i]));
    await cajon.put(PORTADA, respuesta);
    const vigentes = new Set(recursos.map((ruta) => new URL(ruta, raiz.registration.scope).href));
    const guardados = await cajon.keys();
    await Promise.all(guardados.filter(({ url }) => url.includes("?v=") && !vigentes.has(url)).map((vieja) => cajon.delete(vieja)));
  }

  async function pedirPortada() {
    const respuesta = await fetch(PORTADA, { cache: "no-cache" });
    if (!respuesta.ok) throw new Error(`Portada: ${respuesta.status}`);
    return respuesta;
  }

  async function abrirPortada(evento) {
    const deLaRed = pedirPortada();
    // La copia para guardar se saca aquí mismo: después, la página ya habrá gastado la respuesta.
    evento.waitUntil(deLaRed.then((respuesta) => guardarVersion(respuesta.clone()))
      .catch((error) => console.warn("No se ha podido guardar la última versión", error))); // sigue valiendo la anterior
    const copia = await caches.match(PORTADA);
    if (!copia) return deLaRed;
    const seAcaba = new Promise((seguir) => setTimeout(seguir, ESPERA_MS, copia));
    return Promise.race([deLaRed.catch(() => copia), seAcaba]);
  }

  /** Cada versión tiene sus propias direcciones (?v=) y los sonidos no cambian: lo guardado siempre vale. */
  async function abrirArchivo(evento) {
    const copia = await caches.match(evento.request);
    if (copia) return copia;
    const respuesta = await fetch(evento.request);
    if (respuesta.ok && evento.request.url.includes("/sonidos/")) {
      const paraGuardar = respuesta.clone();
      evento.waitUntil(caches.open(CAJON).then((cajon) => cajon.put(evento.request, paraGuardar)));
    }
    return respuesta;
  }

  function alPedir(evento) {
    const { request } = evento;
    const url = new URL(request.url);
    const casa = new URL(raiz.registration.scope);
    if (request.method !== "GET" || !url.href.startsWith(casa.href)) return; // Firebase y demás van por su cuenta
    if (request.mode !== "navigate") evento.respondWith(abrirArchivo(evento));
    else if ([casa.pathname, `${casa.pathname}index.html`].includes(url.pathname)) evento.respondWith(abrirPortada(evento));
  }

  if (typeof module !== "undefined") {
    module.exports = { recursosDe };
    return;
  }
  raiz.addEventListener("install", (evento) => evento.waitUntil(pedirPortada().then(guardarVersion).then(() => raiz.skipWaiting())));
  raiz.addEventListener("activate", (evento) => evento.waitUntil(raiz.clients.claim()));
  raiz.addEventListener("fetch", alPedir);
})(globalThis);
