function contrasenaClienteValida(clave) {
  return Array.from(clave).length >= 6 && /[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(clave);
}
