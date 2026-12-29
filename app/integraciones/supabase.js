const urlSupabaseRutinas = "https://yhzkltwulvzrqkmpoqwz.supabase.co";
const clavePublicaSupabaseRutinas = "sb_publishable_IsjYaP98wiGmJMLMbKHjFg_mFgqOr-8";
const carpetaRutinasPrivadas = "rutinas-marianitas";
let bibliotecaRutinas;
const sesionesRutinas = new Map();

function obtenerSupabaseRutinas(rol) {
  if (!bibliotecaRutinas) {
    bibliotecaRutinas = new Promise((resolver, rechazar) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2";
      script.onload = () => resolver(window.supabase);
      script.onerror = () => rechazar(new Error("No se pudo conectar con el servicio de rutinas."));
      document.head.append(script);
    }).catch((error) => {
      bibliotecaRutinas = undefined;
      throw error;
    });
  }
  return bibliotecaRutinas.then(({ createClient }) => {
    if (!sesionesRutinas.has(rol)) {
      sesionesRutinas.set(rol, createClient(urlSupabaseRutinas, clavePublicaSupabaseRutinas, {
        auth: {
          storage: sessionStorage,
          storageKey: `marianitas_fitness.acceso-${rol}`,
          detectSessionInUrl: false,
        },
      }));
    }
    return sesionesRutinas.get(rol);
  });
}

async function enviarCodigoPrimerIngreso(servicio, email, perfil) {
  const { data, error } = await servicio.auth.signUp({
    email,
    password: `${crypto.randomUUID()}!`,
    options: {
      data: { nombres: perfil?.nombres, telefono: perfil?.telefono, nacimiento: perfil?.nacimiento, perfil_completo: true },
    },
  });
  if (error) throw error;
  if (data.session) {
    await servicio.auth.signOut({ scope: "local" });
    throw new Error("La confirmación de correo debe estar habilitada.");
  }
}

function enlaceRutinaEnLinea(numero) {
  const raiz = new URL("./", location.href);
  if (raiz.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(raiz.hostname)) {
    return new URL(String(numero), "https://fggodoyv-code.github.io/marianitas_fitness/").href;
  }
  if (/\/\d+\/$/.test(raiz.pathname)) raiz.pathname = raiz.pathname.replace(/\d+\/$/, "");
  return new URL(String(numero), raiz).href;
}
