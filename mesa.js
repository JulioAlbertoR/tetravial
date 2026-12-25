// Partida a distancia, sin pantalla ni red. Todos los dispositivos juegan la misma partida leyendo una
// lista común de decisiones (dados, casillas, respuestas): la número 0, la 1, la 2… Solo se escribe una
// vez cada número, así que todos ven lo mismo y quien vuelve a entrar se pone al día repasando la lista.
(function (raiz) {
  const ESPERA_AUSENTE_MS = 15000; // sin conexión: la máquina decide por él
  const ESPERA_DORMIDO_MS = 120000; // conectado, pero sin hacer nada
  const MARGEN_MS = 5000; // al acabarse un límite de tiempo, lo que se espera al aviso del propio jugador
  const RELEVO_MS = 8000; // si el suplente tampoco responde, prueba el siguiente
  const MIRAR_MS = 300;
  const REZAGADO = 3; // con más decisiones pendientes, se pasa deprisa

  /**
   * @param {{ uid: string, escribir: (n: number, texto: string) => Promise<void>, alRezagarse?: (si: boolean) => void,
   *           ahora?: () => number, pausa?: (ms: number) => Promise<void> }} datos
   */
  function crearMesa({ uid, escribir, alRezagarse = () => {}, ahora = Date.now,
    pausa = (ms) => new Promise((seguir) => setTimeout(seguir, ms)) }) {
    let sala = null;
    let siguiente = 0;
    let ausentes = {}; // asiento -> desde cuándo falta
    const oyentes = new Set();

    const asientos = () => Object.keys(sala.asientos).sort().map((i) => sala.asientos[i]);
    const miAsiento = () => asientos().findIndex((a) => a.uid === uid);
    const conectado = (i) => {
      const asiento = asientos()[i];
      return asiento.maquina || Boolean(sala.presencia?.[asiento.uid]);
    };

    /** Recibe la sala tal como está en la nube. */
    function actualizar(nueva) {
      if (!nueva?.asientos) return;
      sala = nueva;
      ausentes = Object.fromEntries(asientos().map((_, i) => i).filter((i) => !conectado(i))
        .map((i) => [i, ausentes[i] ?? ahora()]));
      [...oyentes].forEach((avisar) => avisar());
    }

    function leer(n) {
      const texto = sala.registro?.[n];
      return texto === undefined || texto === null ? undefined : JSON.parse(texto);
    }

    /** Mi puesto entre quienes pueden decidir por otro; -1 si no me toca nunca. */
    function puestoDeSuplente(asiento) {
      const personas = asientos().map((a, i) => ({ ...a, i })).filter((a) => !a.maquina && a.i !== asiento && conectado(a.i));
      return personas.findIndex((a) => a.uid === uid);
    }

    async function suplir({ asiento, esMaquina, maquina, limite }, haLlegado, mandar) {
      const inicio = ahora();
      const vence = limite ? inicio + limite.ms + MARGEN_MS : inicio + ESPERA_DORMIDO_MS;
      const alVencer = limite ? async () => limite.valor : maquina;
      while (!haLlegado()) {
        const puesto = puestoDeSuplente(asiento);
        let desde = vence;
        if (esMaquina) desde = inicio;
        else if (ausentes[asiento] !== undefined) desde = Math.min(desde, Math.max(inicio, ausentes[asiento] + ESPERA_AUSENTE_MS));
        if (puesto >= 0 && ahora() >= desde + puesto * RELEVO_MS) return mandar(desde < vence ? maquina : alVencer);
        await pausa(MIRAR_MS);
      }
      return undefined;
    }

    /**
     * Devuelve la decisión que vale para todos. En el dispositivo del jugador la toma la persona;
     * la de una máquina, o la de quien no está, la toma otro de los conectados.
     * Con «limite», quien está conectado y no decide a tiempo se queda con ese valor.
     * @template T
     * @param {{ asiento: number, esMaquina: boolean, persona: () => Promise<T>, maquina: () => Promise<T>,
     *           limite?: { ms: number, valor: T } | null }} datos
     * @returns {Promise<T>}
     */
    function decidir({ asiento, esMaquina, persona, maquina, limite = null }) {
      const n = siguiente++;
      alRezagarse(Object.keys(sala.registro ?? {}).length - n > REZAGADO);
      const escrita = leer(n);
      if (escrita !== undefined) return Promise.resolve(escrita);
      return new Promise((resolver, rechazar) => {
        let llegada = false;
        const mirar = () => {
          const valor = leer(n);
          if (valor === undefined) return;
          llegada = true;
          oyentes.delete(mirar);
          resolver(valor);
        };
        oyentes.add(mirar);
        const mandar = async (pensar) => {
          const valor = await pensar();
          if (!llegada) await escribir(n, JSON.stringify(valor));
        };
        const tarea = asiento === miAsiento() && !esMaquina
          ? mandar(persona)
          : suplir({ asiento, esMaquina, maquina, limite }, () => llegada, mandar);
        tarea.catch(rechazar);
      });
    }

    return { actualizar, decidir, conectado, esMio: (i) => i === miAsiento(), sala: () => sala };
  }

  raiz.Mesa = { crearMesa, ESPERA_AUSENTE_MS, ESPERA_DORMIDO_MS, MARGEN_MS };
  if (typeof module !== "undefined") module.exports = raiz.Mesa;
})(globalThis);
