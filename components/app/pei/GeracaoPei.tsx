"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useData } from "../state/DataProvider";

type Trabalho = { alunoId: string; estado: "gerando" | "pronto" | "erro"; detalhe?: string };
const chave = ["geracao-pei"];
export function useGeracaoPei() {
  const cache = useQueryClient();
  return function iniciar(alunoId: string) {
    const anterior = cache.getQueryData<Trabalho>(chave);
    if (anterior?.estado === "gerando") return null;
    const job = cache.setQueryData<Trabalho>(chave, { alunoId, estado: "gerando" });
    const ativo = () => cache.getQueryData(chave) === job;
    return {
      ativo,
      terminar(estado: "pronto" | "erro", detalhe?: string) {
        if (!ativo()) return;
        cache.setQueryData(chave, { alunoId, estado, detalhe });
        void cache.invalidateQueries({ queryKey: ["student-insights", alunoId] });
        void cache.invalidateQueries({ queryKey: ["versoes-pei"] });
        void cache.invalidateQueries({ queryKey: ["pendencias"] });
      },
    };
  };
}

export function AvisoGeracao() {
  const cache = useQueryClient();
  const { alunos, podeChat } = useData();
  const { data } = useQuery<Trabalho | null>({ queryKey: chave, enabled: false, initialData: null });
  if (!data || !podeChat || !alunos.some(a => a.id === data.alunoId)) return null;
  return <div role="status" className="fixed bottom-5 left-1/2 z-[110] flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-[28px] bg-sunken px-5 py-3 text-sm text-primary shadow-lg">
    <span>{data.estado === "gerando" ? "Gerando PEI… Você pode navegar nesta aba." :
      data.estado === "pronto" ? "PEI pronto. Consulte o histórico do aluno." : "Não foi possível gerar o PEI. Tente novamente."}
      {data.detalhe && " " + data.detalhe}</span>
    {data.estado !== "gerando" && <button aria-label="Dispensar aviso" onClick={() => cache.setQueryData(chave, null)}><X size={18}/></button>}
  </div>;
}
