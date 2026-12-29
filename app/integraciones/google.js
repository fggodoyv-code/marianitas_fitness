const idClienteGoogleAcceso = "997680503458-8pa8ng9bjcrc6bjp1kj1jepr2mab23g3.apps.googleusercontent.com";
const claveNombreGoogle = "marianitas_fitness.nombre-google";

async function accesoGoogleHabilitado() {
  const respuesta = await fetch(`${urlSupabaseRutinas}/auth/v1/settings`, { headers: { apikey: clavePublicaSupabaseRutinas } });
  if (!respuesta.ok) return false;
  return (await respuesta.json()).external?.google === true;
}

function cargarBibliotecaGoogle() {
  return new Promise((resolver, rechazar) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => resolver(window.google.accounts.id);
    script.onerror = () => rechazar(new Error("No se pudo conectar con Google."));
    document.head.append(script);
  });
}

// Estos datos solo adelantan campos del formulario. Supabase es quien valida la credencial.
function recordarNombreGoogle(credencial) {
  try {
    const parte = credencial.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const datos = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(parte), (letra) => letra.charCodeAt(0))));
    sessionStorage.setItem(claveNombreGoogle, JSON.stringify({ nombres: datos.given_name ?? "", apellidos: datos.family_name ?? "" }));
  } catch {
    // La persona puede escribir su nombre en el formulario.
  }
}

// Muestra el botón solo si Google está habilitado en Supabase.
async function mostrarAccesoGoogle(bloque, alIngresar, alFallar) {
  try {
    if (!await accesoGoogleHabilitado()) return;
    const google = await cargarBibliotecaGoogle();
    const nonce = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const resumen = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
    google.initialize({
      client_id: idClienteGoogleAcceso,
      nonce: Array.from(new Uint8Array(resumen), (byte) => byte.toString(16).padStart(2, "0")).join(""),
      callback: async ({ credential }) => {
        bloque.setAttribute("aria-busy", "true");
        try {
          const servicio = await obtenerSupabaseRutinas("cliente");
          const { data, error } = await servicio.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
          if (error || !data.user) throw error ?? new Error("Sin usuario");
          recordarNombreGoogle(credential);
          await alIngresar(data.user);
        } catch {
          alFallar("No se pudo ingresar con Google. Vuelve a intentarlo o usa tu correo.");
        } finally {
          bloque.removeAttribute("aria-busy");
        }
      },
    });
    bloque.hidden = false;
    const boton = bloque.querySelector("[data-boton-google]");
    google.renderButton(boton, {
      theme: "outline", size: "large", shape: "pill", text: "continue_with", locale: "es",
      width: Math.min(360, Math.max(220, Math.floor(boton.clientWidth))),
    });
  } catch {
    // El ingreso con correo sigue disponible si Google no responde.
    bloque.hidden = true;
  }
}
