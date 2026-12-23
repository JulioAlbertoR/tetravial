// Conexión con Firebase, el servicio de Google que une los dispositivos. Solo se carga al jugar online.
(function (raiz) {
  const LIBRERIA = "https://www.gstatic.com/firebasejs/13.5.1";
  // Estos datos son públicos: identifican el proyecto, no dan permisos. Los permisos están en reglas-firebase.json.
  const PROYECTO = {
    apiKey: "AIzaSyAL-JMLlYiUuigAR0P4ZOs2aaLyAjDTWY0",
    authDomain: "tetravial-56347.firebaseapp.com",
    databaseURL: "https://tetravial-56347-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "tetravial-56347",
    appId: "1:297227442384:web:3c80845b6f7392377fe6d5",
  };
  let conexion = null;
  let bd = null; // funciones de la base de datos
  let base = null;

  async function conectar() {
    const [app, auth, database] = await Promise.all(
      ["app", "auth", "database"].map((parte) => import(`${LIBRERIA}/firebase-${parte}.js`)));
    const proyecto = app.initializeApp(PROYECTO);
    const sesion = auth.getAuth(proyecto);
    await sesion.authStateReady(); // el mismo navegador conserva su identidad anónima y su sitio en la sala
    const usuario = sesion.currentUser ?? (await auth.signInAnonymously(sesion)).user;
    bd = database;
    base = database.getDatabase(proyecto);
    return usuario.uid;
  }

  /** @returns {Promise<string>} identidad anónima de este navegador */
  function entrar() {
    conexion ??= conectar().catch((error) => {
      conexion = null; // para poder reintentar
      throw error;
    });
    return conexion;
  }

  const ref = (codigo, ruta = "") => bd.ref(base, `salas/${codigo}${ruta && `/${ruta}`}`);

  const leer = async (codigo) => (await bd.get(ref(codigo))).val();

  /** @returns {Promise<boolean>} false si las reglas no lo permiten, por ejemplo porque el sitio está ocupado */
  async function cambiar(codigo, ruta, valor) {
    try {
      await bd.set(ref(codigo, ruta), valor);
      return true;
    } catch (error) {
      if (error.code === "PERMISSION_DENIED") return false;
      throw error;
    }
  }

  const crear = (codigo, sala) => cambiar(codigo, "", { ...sala, creada: bd.serverTimestamp() });

  /** Escribe la decisión n si nadie la ha escrito antes. */
  const apuntar = (codigo, n, texto) =>
    bd.runTransaction(ref(codigo, `registro/${n}`), (hay) => (hay === null ? texto : undefined), { applyLocally: false });

  const vigilar = (codigo, alCambiar, alFallar) => bd.onValue(ref(codigo), (foto) => alCambiar(foto.val()), alFallar);

  /**
   * Marca que estoy en la sala; al perder la conexión, la nube borra la marca sola.
   * @returns {() => void} para dejar de estar
   */
  function estarPresente(codigo, uid) {
    const marca = ref(codigo, `presencia/${uid}`);
    let enLinea = false;
    let rechazada = false;
    const marcar = async () => {
      try {
        await bd.onDisconnect(marca).remove();
        await bd.set(marca, true);
      } catch (error) {
        // La sala puede haberse borrado. No se insiste: el propio rechazo quita la marca y avisaría sin fin.
        rechazada = true;
        console.warn("No se ha podido marcar la presencia", error);
      }
    };
    const dejarConexion = bd.onValue(bd.ref(base, ".info/connected"), (foto) => {
      enLinea = foto.val() === true;
      rechazada = false;
      if (enLinea) marcar();
    });
    // Tras reconectar, la conexión vieja puede caducar más tarde y borrar la marca: se vuelve a poner.
    const dejarMarca = bd.onChildRemoved(ref(codigo, "presencia"), (foto) => {
      if (enLinea && !rechazada && foto.key === uid) marcar();
    });
    return () => { dejarConexion(); dejarMarca(); };
  }

  raiz.Nube = { entrar, leer, crear, cambiar, apuntar, vigilar, estarPresente };
})(globalThis);
