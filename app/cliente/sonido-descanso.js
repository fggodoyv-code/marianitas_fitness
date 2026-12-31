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
  if (!sonidoDescansoActivo) return;
  try {
    // En iPhone, se mezcla con la música en vez de detenerla.
    if (navigator.audioSession) navigator.audioSession.type = "ambient";
    audioDescanso ??= new AudioContext();
    if (audioDescanso.state !== "running") audioDescanso.resume().catch(() => {});
  } catch {
    // El entrenamiento funciona aunque el navegador no pueda reproducir sonidos.
  }
}

function tocarTonosDescanso(tonos) {
  if (!sonidoDescansoActivo) return;
  prepararSonidoDescanso();
  if (!audioDescanso) return;
  for (const [frecuencia, espera, duracion] of tonos) {
    const inicio = audioDescanso.currentTime + espera;
    const oscilador = audioDescanso.createOscillator();
    const volumen = audioDescanso.createGain();
    oscilador.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.5, inicio + 0.015);
    volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    oscilador.connect(volumen).connect(audioDescanso.destination);
    oscilador.start(inicio);
    oscilador.stop(inicio + duracion);
  }
}

function sonarCuentaDescanso() {
  tocarTonosDescanso([[880, 0, 0.14]]);
}

function sonarFinDescanso() {
  tocarTonosDescanso([[1175, 0, 0.2], [1568, 0.2, 0.55]]);
}

function sonarCuentaReanudar() {
  tocarTonosDescanso([[660, 0, 0.14]]);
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
  // Al activarlo se escucha una muestra.
  sonarFinDescanso();
});
pintarSonidoDescanso();
