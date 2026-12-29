// Las cuentas con correo nacen después de enviar la solicitud. Las de Google deben completarla.
function perfilClienteCompleto(usuario) {
  return Boolean(usuario.user_metadata?.perfil_completo) || !cuentaSoloGoogle(usuario);
}

function cuentaSoloGoogle(usuario) {
  const accesos = usuario.app_metadata?.providers ?? [];
  return accesos.includes("google") && !accesos.includes("email");
}

function nombreClienteCuenta(usuario) {
  const datos = usuario.user_metadata ?? {};
  return (datos.nombres || datos.full_name || datos.name || "").trim();
}

function haySesionClienteGuardada() {
  try {
    return sessionStorage.getItem("marianitas_fitness.acceso-cliente") !== null;
  } catch {
    return false;
  }
}
