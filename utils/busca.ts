export function chaveBusca(texto: string) {
  return texto.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
