const claveSonidoDescanso = "marianitas_fitness.sonido-descanso";
const botonSonidoDescanso = document.querySelector("#sonido-descanso");
const segundosAvisoFinal = 5;
let audioDescanso;
let sonidoDescansoActivo = true;
try {
  sonidoDescansoActivo = localStorage.getItem(claveSonidoDescanso) !== "no";
} catch {
  // Sin almacenamiento, el sonido empieza activado.
}

// Los navegadores solo permiten sonar después de un toque, por eso se llama desde los botones.
function prepararSonidoDescanso() {
  if (!sonidoDescansoActivo || audioDescanso?.state === "running") return;
  try {
    // En iPhone, se mezcla con la música en vez de detenerla.
    if (navigator.audioSession) navigator.audioSession.type = "ambient";
    // Un audio interrumpido por una llamada u otra app puede no recuperarse: se crea uno nuevo.
    audioDescanso?.close().catch(() => {});
    audioDescanso = new AudioContext();
    audioDescanso.resume().catch(() => {});
    mantenerAudioDescanso();
  } catch {
    // El entrenamiento funciona aunque el navegador no pueda reproducir sonidos.
  }
}

// Una señal inaudible evita que el teléfono o los audífonos se duerman durante el descanso y corten los pitidos.
function mantenerAudioDescanso() {
  const senal = audioDescanso.createOscillator();
  const volumen = audioDescanso.createGain();
  senal.frequency.value = 20;
  volumen.gain.value = 0.001;
  senal.connect(volumen).connect(audioDescanso.destination);
  senal.start();
}

function detenerSonidoDescanso() {
  audioDescanso?.close().catch(() => {});
  audioDescanso = undefined;
}

async function tocarTonosDescanso(tonos) {
  if (!sonidoDescansoActivo || !audioDescanso) return;
  const audio = audioDescanso;
  if (audio.state !== "running") {
    const pedido = Date.now();
    try {
      await audio.resume();
    } catch {
      return;
    }
    // Un aviso atrasado confunde más de lo que ayuda.
    if (Date.now() - pedido > 700 || audio !== audioDescanso) return;
  }
  for (const [frecuencia, espera, duracion] of tonos) {
    const inicio = audio.currentTime + espera;
    const oscilador = audio.createOscillator();
    const volumen = audio.createGain();
    oscilador.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.8, inicio + 0.015);
    volumen.gain.setValueAtTime(0.8, inicio + duracion * 0.5);
    volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    oscilador.connect(volumen).connect(audio.destination);
    oscilador.start(inicio);
    oscilador.stop(inicio + duracion);
  }
}

function sonarCuentaDescanso() {
  tocarTonosDescanso([[880, 0, 0.2]]);
}

function sonarFinDescanso() {
  tocarTonosDescanso([[1175, 0, 0.2], [1568, 0.2, 0.55]]);
}

function sonarCuentaReanudar() {
  tocarTonosDescanso([[660, 0, 0.2]]);
}

function sonarReanudar() {
  tocarTonosDescanso([[990, 0, 0.45]]);
}

function pintarSonidoDescanso() {
  botonSonidoDescanso.title = sonidoDescansoActivo ? "Apagar sonido" : "Activar sonido";
  botonSonidoDescanso.setAttribute("aria-label", botonSonidoDescanso.title);
  botonSonidoDescanso.classList.toggle("sonido-apagado", !sonidoDescansoActivo);
}

botonSonidoDescanso.addEventListener("click", () => {
  sonidoDescansoActivo = !sonidoDescansoActivo;
  try {
    localStorage.setItem(claveSonidoDescanso, sonidoDescansoActivo ? "si" : "no");
  } catch {
    // La elección vale hasta cerrar la página.
  }
  pintarSonidoDescanso();
  if (sonidoDescansoActivo) prepararSonidoDescanso();
  else detenerSonidoDescanso();
  // Al activarlo se escucha una muestra.
  sonarFinDescanso();
});
pintarSonidoDescanso();

// Al volver desde otra app se intenta recuperar el audio sin esperar otro toque.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && audioDescanso && audioDescanso.state !== "running") audioDescanso.resume().catch(() => {});
});
