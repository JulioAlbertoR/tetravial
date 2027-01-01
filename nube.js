// Conexión con Firebase, el servicio de Google que une los dispositivos. Solo se carga al jugar online o al usar un perfil.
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
  let anonima = null;
  let auth = null; // funciones de la sesión
  let sesion = null;
  let bd = null; // funciones de la base de datos
  let base = null;

  async function conectar() {
    const [app, identidad, database] = await Promise.all(
      ["app", "auth", "database"].map((parte) => import(`${LIBRERIA}/firebase-${parte}.js`)));
    const proyecto = app.initializeApp(PROYECTO);
    const abierta = identidad.getAuth(proyecto);
    abierta.languageCode = "es";
    await abierta.authStateReady(); // el mismo navegador conserva su identidad y su sitio en la sala
    auth = identidad;
    sesion = abierta;
    bd = database;
    base = database.getDatabase(proyecto);
  }

  function preparar() {
    conexion ??= conectar().catch((error) => {
      conexion = null; // para poder reintentar
      throw error;
    });
    return conexion;
  }

  /** @returns {Promise<string>} identidad de este navegador: la de su perfil o, si no tiene, una anónima */
  async function entrar() {
    await preparar();
    if (sesion.currentUser) return sesion.currentUser.uid;
    anonima ??= auth.signInAnonymously(sesion).finally(() => { anonima = null; });
    return (await anonima).user.uid;
  }

  // --- Perfiles con cuenta de Google ---

  const conGoogle = () => (sesion.currentUser && !sesion.currentUser.isAnonymous ? sesion.currentUser : null);
  function proveedor() {
    const google = new auth.GoogleAuthProvider();
    google.setCustomParameters({ prompt: "select_account" }); // en un ordenador compartido, que se pueda elegir
    return google;
  }

  /** @returns {Promise<string | null>} quién ha entrado con Google en este navegador */
  const quienHaEntrado = async () => {
    await preparar();
    return conGoogle()?.uid ?? null;
  };

  /** Abre la ventana de Google. Hay que haber llamado antes a `preparar`: si se espera algo entre el clic y la ventana, el navegador la bloquea. */
  const entrarConGoogle = async () => (await auth.signInWithPopup(sesion, proveedor())).user.uid;
  const salir = () => auth.signOut(sesion);

  const perfilDe = (uid) => bd.ref(base, `perfiles/${uid}`);
  const leerPerfil = async (uid) => (await bd.get(perfilDe(uid))).val();
  /** @param {(actual: object | null) => object} cambio @returns {Promise<object>} cómo ha quedado */
  const cambiarPerfil = async (uid, cambio) =>
    (await bd.runTransaction(perfilDe(uid), cambio, { applyLocally: false })).snapshot.val();

  /** Borra el perfil y la cuenta de Firebase. Google pide confirmar la identidad en una ventana. @returns {Promise<boolean>} false si no había sesión */
  async function borrarCuenta() {
    const usuario = conGoogle();
    if (!usuario) return false;
    await auth.reauthenticateWithPopup(usuario, proveedor());
    await bd.update(bd.ref(base), { [`perfiles/${usuario.uid}`]: null, [`clasificacion/${usuario.uid}`]: null });
    await auth.deleteUser(usuario);
    return true;
  }

  // --- Clasificación ---

  const puestoDe = (uid) => bd.ref(base, `clasificacion/${uid}`);
  /** Los que más puntos tienen. Se pide sin la librería ni identidad: la lista es pública. @returns {Promise<object | null>} */
  async function leerClasificacion(cuantos) {
    const respuesta = await fetch(`${PROYECTO.databaseURL}/clasificacion.json?orderBy="puntos"&limitToLast=${cuantos}`);
    if (!respuesta.ok) throw new Error(`Clasificación: ${respuesta.status}`);
    return respuesta.json();
  }
  const estaEnClasificacion = async (uid) => (await bd.get(puestoDe(uid))).exists();
  /** Las reglas exigen que el nombre y los puntos sean los de su perfil. */
  const ponerEnClasificacion = (uid, { nombre, puntos }) => bd.set(puestoDe(uid), { nombre, puntos });
  const quitarDeClasificacion = (uid) => bd.remove(puestoDe(uid));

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

  /** La partida ha terminado: vuelve a la sala de espera, con la misma gente y sin las jugadas anteriores. */
  const reabrir = (codigo) => bd.update(ref(codigo), { fase: "sala", registro: null });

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

  raiz.Nube = { preparar, entrar, quienHaEntrado, entrarConGoogle, salir, leerPerfil, cambiarPerfil, borrarCuenta,
    leerClasificacion, estaEnClasificacion, ponerEnClasificacion, quitarDeClasificacion,
    leer, crear, reabrir, cambiar, apuntar, vigilar, estarPresente };
})(globalThis);
