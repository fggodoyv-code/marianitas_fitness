const botonPerfilCliente = document.querySelector("#abrir-perfil-cliente");
const dialogoPerfilCliente = document.querySelector("#perfil-cliente");
const formularioPerfilCliente = document.querySelector("#formulario-perfil-cliente");
const formularioFotoPerfil = document.querySelector("#formulario-foto-perfil");
const formularioClavePerfil = document.querySelector("#formulario-clave-perfil");
const miniaturaPerfilCliente = document.querySelector("#miniatura-perfil-cliente");
let servicioPerfilCliente;
let usuarioPerfilCliente;

function rutaFotoPerfil() {
  return usuarioPerfilCliente.id + "/avatar";
}

function fotoGooglePerfil() {
  const foto = enlaceMaterial(usuarioPerfilCliente.user_metadata?.avatar_url);
  return foto && new URL(foto).hostname.endsWith(".googleusercontent.com") ? foto : "";
}

// Quien entró con Google puede no tener contraseña todavía.
function perfilSinClave() {
  return cuentaSoloGoogle(usuarioPerfilCliente) && !usuarioPerfilCliente.user_metadata?.tiene_clave;
}

function prepararClavePerfil() {
  const sinClave = perfilSinClave();
  document.querySelector("#titulo-clave-perfil").textContent = sinClave ? "Crear contraseña (opcional)" : "Cambiar contraseña";
  document.querySelector("#campo-clave-actual").hidden = sinClave;
  formularioClavePerfil.elements.actual.disabled = sinClave;
}

async function mostrarFotoPerfil() {
  const usuarioId = usuarioPerfilCliente.id;
  const { data, error } = await servicioPerfilCliente.storage.from("perfiles-marianitas")
    .createSignedUrl(rutaFotoPerfil(), 300);
  if (usuarioPerfilCliente?.id !== usuarioId) return;
  const foto = error ? fotoGooglePerfil() : data?.signedUrl;
  miniaturaPerfilCliente.hidden = !foto;
  if (foto) miniaturaPerfilCliente.src = foto;
}

miniaturaPerfilCliente.addEventListener("error", () => { miniaturaPerfilCliente.hidden = true; });

function cargarPerfilCliente(servicio, usuario) {
  servicioPerfilCliente = servicio;
  usuarioPerfilCliente = usuario;
  botonPerfilCliente.hidden = false;
  mostrarFotoPerfil().catch(() => { miniaturaPerfilCliente.hidden = true; });
}

botonPerfilCliente.addEventListener("click", () => {
  const perfil = usuarioPerfilCliente.user_metadata ?? {};
  formularioPerfilCliente.elements.correo.value = usuarioPerfilCliente.email;
  formularioPerfilCliente.elements.nombres.value = nombreClienteCuenta(usuarioPerfilCliente);
  prepararClavePerfil();
  formularioPerfilCliente.elements.telefono.value = perfil.telefono ?? "";
  formularioPerfilCliente.elements.nacimiento.value = perfil.nacimiento ?? "";
  formularioPerfilCliente.elements.nacimiento.max = fechaActual();
  formularioFotoPerfil.reset();
  formularioClavePerfil.reset();
  for (const id of ["#estado-datos-perfil", "#estado-foto-perfil", "#estado-clave-perfil"]) {
    document.querySelector(id).textContent = "";
  }
  dialogoPerfilCliente.showModal();
});
document.querySelector("#cerrar-perfil-cliente").addEventListener("click", () => dialogoPerfilCliente.close());

function manejarFormularioPerfil(formulario, idEstado, guardar) {
  const estado = document.querySelector(idEstado);
  const boton = formulario.querySelector('button[type="submit"]');
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (boton.disabled || !usuarioPerfilCliente) return;
    boton.disabled = true;
    estado.textContent = "Guardando…";
    try {
      estado.textContent = await guardar();
    } catch (error) {
      estado.textContent = error.message;
    } finally {
      boton.disabled = false;
    }
  });
}

manejarFormularioPerfil(formularioPerfilCliente, "#estado-datos-perfil", async () => {
  const nombres = formularioPerfilCliente.elements.nombres.value.trim();
  const telefono = formularioPerfilCliente.elements.telefono.value.trim();
  const nacimiento = formularioPerfilCliente.elements.nacimiento.value;
  if (nacimiento > fechaActual()) throw new Error("La fecha de nacimiento no puede ser futura.");
  const { data, error } = await servicioPerfilCliente.auth.updateUser({ data: { nombres, telefono, nacimiento } });
  if (error || !data.user) throw new Error("No se pudieron guardar tus datos. Vuelve a intentarlo.");
  usuarioPerfilCliente = data.user;
  saludarCliente(data.user);
  return "Datos guardados.";
});

manejarFormularioPerfil(formularioFotoPerfil, "#estado-foto-perfil", async () => {
  const foto = formularioFotoPerfil.elements.foto.files[0];
  if (!foto?.size || foto.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(foto.type)) {
    throw new Error("Elige una foto JPG, PNG o WebP de hasta 3 MB.");
  }
  const { error } = await servicioPerfilCliente.storage.from("perfiles-marianitas")
    .upload(rutaFotoPerfil(), foto, { upsert: true, contentType: foto.type, cacheControl: "0" });
  if (error) throw new Error("No se pudo guardar la foto. El almacenamiento de perfiles debe estar habilitado.");
  formularioFotoPerfil.reset();
  await mostrarFotoPerfil();
  return "Foto guardada.";
});

manejarFormularioPerfil(formularioClavePerfil, "#estado-clave-perfil", async () => {
  const { actual, nueva, repetida } = formularioClavePerfil.elements;
  if (!contrasenaClienteValida(nueva.value)) {
    throw new Error("La nueva contraseña necesita al menos 6 caracteres y un símbolo.");
  }
  if (nueva.value !== repetida.value) throw new Error("Las contraseñas nuevas deben coincidir.");
  const sinClave = perfilSinClave();
  const cambio = sinClave
    ? { password: nueva.value, data: { tiene_clave: true } }
    : { current_password: actual.value, password: nueva.value };
  formularioClavePerfil.reset();
  const { data, error } = await servicioPerfilCliente.auth.updateUser(cambio);
  if (error) {
    throw new Error(sinClave
      ? "No se pudo crear la contraseña. Cierra sesión, vuelve a entrar con Google e inténtalo otra vez."
      : "No se pudo cambiar la contraseña. Revisa la contraseña actual y los requisitos de la nueva.");
  }
  if (data.user) usuarioPerfilCliente = data.user;
  prepararClavePerfil();
  return sinClave ? "Contraseña creada. También puedes entrar con tu correo." : "Contraseña actualizada.";
});
