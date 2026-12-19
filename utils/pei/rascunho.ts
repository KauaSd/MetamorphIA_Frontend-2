import { apiDbFetch } from "@/utils/apiClient";
import type { Answer, Question } from "./types";

type Conteudo = {
  questions: Question[];
  respostas: Record<string, Answer>;
  currentIndex: number;
};

export async function abrirRascunho(id: number, disciplina: string, bimestre: string) {
  const url = `/Alunos/${id}/rascunho-pei?${new URLSearchParams({ disciplina, bimestre, ano: String(new Date().getFullYear()) })}`;
  const resp = await apiDbFetch(url, { cache: "no-store" });
  if (!resp.ok) throw new Error("Não foi possível consultar o rascunho. Tente novamente.");
  const registro: { versao: number; conteudo: Conteudo } | null = await resp.json();
  let versao = registro?.versao ?? 0;
  const inicial = registro?.conteudo;
  if (registro && (!inicial?.questions?.length || !inicial.respostas ||
      !inicial.questions[inicial.currentIndex])) throw new Error("Rascunho inválido.");
  let anterior = JSON.stringify(inicial);
  let fila = Promise.resolve(true);
  let encerrado = false;

  function salvar({ questions, respostas, currentIndex }: Conteudo) {
    if (encerrado || !questions.length || !Object.keys(respostas).length) return fila;
    const texto = JSON.stringify({ questions, respostas, currentIndex },
      (campo, valor) => campo === "attachments" ? undefined : valor);
    fila = fila.then(async () => {
      if (texto === anterior) return true;
      const resultado = await apiDbFetch(url, {
        method: "PUT", body: JSON.stringify({ versao, conteudo: JSON.parse(texto) }),
      });
      if (!resultado.ok) return false;
      versao = (await resultado.json()).versao;
      anterior = texto;
      return true;
    }).catch(() => false);
    return fila;
  }

  async function concluir() {
    encerrado = true;
    await fila;
    if (!versao) return true;
    return apiDbFetch(`${url}&versao=${versao}`, { method: "DELETE" })
      .then(r => r.ok).catch(() => false);
  }
  return { inicial, salvar, concluir };
}
