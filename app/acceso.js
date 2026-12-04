const parametrosAcceso = new URLSearchParams(location.search);
const modoAdmin = parametrosAcceso.has("admin");
const modoRegistro = !modoAdmin && parametrosAcceso.has("crear");
const formularioAcceso = document.querySelector("#formulario-acceso");
const formularioConfirmacion = document.querySelector("#formulario-confirmacion");
const estadoAcceso = document.querySelector("#estado-acceso");
const botonAcceso = formularioAcceso.querySelector("button");
const rolAcceso = modoAdmin ? "administrador" : "cliente";
const reenviarConfirmacion = document.querySelector("#reenviar-confirmacion");
let correoPorConfirmar;

if (!modoAdmin) {
  try {
    formularioAcceso.elements.correo.value = sessionStorage.getItem("marianitas_fitness.correo-solicitud") ?? "";
  } catch {
    // El acceso sigue disponible si el navegador restringe el almacenamiento.
  }
}

function solicitarConfirmacion(email, mensaje) {
  correoPorConfirmar = email;
  formularioAcceso.hidden = true;
  formularioConfirmacion.hidden = false;
  estadoAcceso.textContent = mensaje;
  formularioConfirmacion.elements.codigo.focus();
}

if (modoAdmin) {
  document.querySelector("#titulo-acceso").textContent = "Ingreso admin";
  document.querySelector("#ayuda-acceso").textContent = "Acceso a la administración de Marianitas Fitness.";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Volver al ingreso de clientes";
  document.querySelector("#acceso-admin").hidden = true;
} else if (modoRegistro) {
  document.querySelector("#titulo-acceso").textContent = "Crear cuenta";
  document.querySelector("#ayuda-acceso").textContent = "Usa el correo de tu ficha y elige una contraseña de al menos 12 caracteres.";
  formularioAcceso.elements.clave.autocomplete = "new-password";
  formularioAcceso.elements.clave.minLength = 12;
  botonAcceso.textContent = "Crear cuenta";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Ya tengo cuenta";
}

formularioAcceso.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  botonAcceso.disabled = true;
  estadoAcceso.textContent = "Comprobando acceso…";
  const email = formularioAcceso.elements.correo.value.trim().toLowerCase();
  const password = formularioAcceso.elements.clave.value;
  formularioAcceso.elements.clave.value = "";
  try {
    const servicio = await obtenerSupabaseRutinas(rolAcceso);
    if (modoRegistro) {
      const resultado = await servicio.auth.signUp({ email, password });
      if (resultado.error) throw new Error("No se pudo crear la cuenta. Revisa los datos o intenta iniciar sesión.");
      if (resultado.data.session) {
        await servicio.auth.signOut({ scope: "local" });
        throw new Error("El registro requiere que esté activada la confirmación de correo en Supabase.");
      }
      solicitarConfirmacion(email, "Revisa tu correo para confirmar tu cuenta. Si ya la confirmaste, elige Ya tengo cuenta.");
      return;
    }
    const resultado = await servicio.auth.signInWithPassword({ email, password });
    if (!modoAdmin && resultado.error?.code === "email_not_confirmed") {
      solicitarConfirmacion(email, "Tu correo está pendiente de confirmación. Ingresa tu código o pide uno nuevo.");
      return;
    }
    if (resultado.error) throw new Error("No se pudo iniciar sesión. Revisa tu correo, contraseña y confirmación de correo.");
    if (modoAdmin) {
      const permiso = await servicio.rpc("es_admin_marianitas");
      if (permiso.error || permiso.data !== true) {
        await servicio.auth.signOut({ scope: "local" });
        throw new Error("Esta cuenta no tiene acceso de administrador.");
      }
    }
    location.assign(modoAdmin ? "administracion.html" : "mis-rutinas.html");
  } catch (error) {
    estadoAcceso.textContent = error.message;
  } finally {
    botonAcceso.disabled = false;
  }
});

reenviarConfirmacion.addEventListener("click", async () => {
  if (!correoPorConfirmar) return;
  reenviarConfirmacion.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    const resultado = await servicio.auth.resend({ type: "signup", email: correoPorConfirmar });
    if (resultado.error) throw resultado.error;
    estadoAcceso.textContent = "Revisa tu bandeja de entrada para ver si llegó el nuevo código.";
  } catch {
    estadoAcceso.textContent = "No se pudo solicitar otro código. Espera un momento antes de volver a intentarlo.";
  } finally {
    reenviarConfirmacion.disabled = false;
  }
});

formularioConfirmacion.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!correoPorConfirmar) return;
  const boton = formularioConfirmacion.querySelector("button");
  boton.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    const resultado = await servicio.auth.verifyOtp({
      email: correoPorConfirmar, token: formularioConfirmacion.elements.codigo.value, type: "email",
    });
    if (resultado.error || !resultado.data.session) throw new Error("No se pudo confirmar el código. Revísalo e inténtalo de nuevo.");
    location.assign("mis-rutinas.html");
  } catch (error) {
    estadoAcceso.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});
