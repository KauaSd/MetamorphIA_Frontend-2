import { apiDbFetch, getSavedUserProfile, setSavedUserProfile, setAuthToken } from "@/utils/apiClient";

export function retornoPendente(plano: string) {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  const status = params.get("status") ?? params.get("collection_status");
  return !!sessionStorage.getItem("metamorphia:pgto:"+plano) &&
    ["approved","pending","in_process","authorized"].includes(status ?? "");
}

export async function confirmarPagamento(plano: string) {
  const chave = "metamorphia:pgto:"+plano;
  const id = sessionStorage.getItem(chave);
  if (!id || !Number.isSafeInteger(Number(id)) || Number(id)<=0) return false;
  try {
    const resp = await apiDbFetch("/pagamentos/"+Number(id));
    if (!resp.ok) return false;
    const dados = await resp.json();
    if (dados.id_pgto !== Number(id) || dados.plano !== plano ||
        dados.status_pagamento !== "Pago" || dados.permissoes_liberadas !== true ||
        sessionStorage.getItem(chave)!==id) return false;
    if (dados.access_token) setAuthToken(dados.access_token);
    const perfil = await apiDbFetch("/autenticar/me");
    if (!perfil.ok) return false;
    setSavedUserProfile({...getSavedUserProfile(), ...await perfil.json()});
    sessionStorage.removeItem(chave);
    return true;
  } catch {
    return false;
  }
}
