// Preferencias de aspecto de este navegador. Se carga lo primero y las deja puestas en <html> como
// data-mesa, data-fichas…, que es lo que mira estilo.css: así la página no aparece antes con otro aspecto.
(function (raiz) {
  const CLAVE = "tetravial.ajustes";
  /** Lo que se puede elegir en cada ajuste; el primero es el de fábrica. */
  const OPCIONES = {
    resolucion: ["alta", "baja"],
    vista: ["inclinada", "arriba"],
    mesa: ["mantel-azul", "mantel-rojo", "tapete-verde", "tapete-granate", "madera", "marmol", "espacio"],
    tablero: ["azul", "verde", "granate", "morado", "negro"],
    fichas: ["clasica", "ajedrez", "parchis"],
    dados: ["blanco", "rojo", "azul", "verde", "dorado", "negro", "jugador"],
    texto: ["normal", "grande"],
  };
  const oyentes = new Set();
  let actuales = null;

  /** Lo que no se reconozca (guardado viejo, estropeado o a medias) vuelve a lo de fábrica. */
  const validar = (guardado) => Object.fromEntries(Object.entries(OPCIONES).map(([clave, valores]) =>
    [clave, valores.includes(guardado?.[clave]) ? guardado[clave] : valores[0]]));

  function leer(almacen = raiz.localStorage) {
    try {
      return validar(JSON.parse(almacen.getItem(CLAVE)));
    } catch {
      return validar(null); // guardado ilegible o navegador sin almacenamiento
    }
  }

  function aplicar(nuevos) {
    actuales = nuevos;
    if (raiz.document) Object.assign(raiz.document.documentElement.dataset, actuales);
    oyentes.forEach((avisar) => avisar(actuales));
  }

  /** @param {Partial<ReturnType<typeof validar>>} cambios */
  function cambiar(cambios, almacen) {
    aplicar(validar({ ...actuales, ...cambios }));
    try {
      (almacen ?? raiz.localStorage).setItem(CLAVE, JSON.stringify(actuales));
    } catch (error) {
      console.warn("No se han podido guardar los ajustes", error); // duran lo que la página
    }
  }

  /** Avisa ahora y cada vez que cambien. */
  function alCambiar(avisar) {
    oyentes.add(avisar);
    avisar(actuales);
  }

  let guardados = null;
  try { guardados = raiz.document ? leer(raiz.localStorage) : null; } catch { /* el navegador no deja ni mirar el almacenamiento */ }
  aplicar(validar(guardados));
  raiz.Ajustes = { OPCIONES, leer, cambiar, alCambiar, actuales: () => actuales, deFabrica: () => validar(null) };
  if (typeof module !== "undefined") module.exports = raiz.Ajustes;
})(globalThis);
