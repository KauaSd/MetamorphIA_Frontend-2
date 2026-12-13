/** Extrai a mensagem de erro de uma resposta HTTP sem esconder o motivo real. */
export async function mensagemErroHttp(resp: Response, padrao: string): Promise<string> {
  try {
    const corpo = (await resp.json()) as { detail?: unknown };
    if (typeof corpo?.detail === "string" && corpo.detail.trim()) {
      return corpo.detail;
    }
  } catch {
    // Resposta sem JSON: usa a mensagem padrão abaixo.
  }
  return `${padrao} (HTTP ${resp.status}).`;
}
