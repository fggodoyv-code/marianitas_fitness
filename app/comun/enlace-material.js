function enlaceMaterial(valor) {
  try {
    const url = new URL(valor);
    if (["https:", "http:"].includes(url.protocol)) return url.href;
  } catch {
    return "";
  }
  return "";
}
