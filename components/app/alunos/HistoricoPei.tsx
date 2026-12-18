"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { baixarVersao, listarVersoes, type VersaoPei } from "@/utils/pei/service";
import { parseNumeroId } from "@/utils/apiClient";
import Janela from "./Janela";

export default function HistoricoPei({ alunoId, fechar }: { alunoId: string; fechar: () => void }) {
  const id = parseNumeroId(alunoId);
  const lista = useQuery({
    queryKey: ["versoes-pei", id], queryFn: () => listarVersoes(id!), enabled: id !== null, staleTime: 0,
  });
  const [baixando, definir] = useState("");
  const [falhou, avisar] = useState(false);
  async function baixar(item: VersaoPei) {
    if (id === null || baixando) return;
    definir(item.pei_id);
    avisar(false);
    try { await baixarVersao(id, item); }
    catch { avisar(true); }
    finally { definir(""); }
  }
  return <Janela titulo="Histórico de PEIs" fechar={fechar}>
    {lista.isPending && <p role="status">Buscando documentos…</p>}
    {lista.isError && <button onClick={() => void lista.refetch()}>Falha ao carregar. Tentar novamente</button>}
    {falhou && <p role="alert">Não foi possível baixar esta versão. Tente novamente.</p>}
    {!lista.isError && lista.data?.length === 0 && <p>Ainda não há versões salvas.</p>}
    {!lista.isError && lista.data?.map(item => <div key={item.pei_id} className="flex items-center justify-between gap-4 border-b border-sunken py-3 text-sm">
      <div><strong>{item.disciplina || "PEI"}</strong>{item.bimestre && ` · ${item.bimestre}º bimestre`}
        <p className="text-secondary">{item.data ? new Date(item.data).toLocaleString("pt-BR") : "Data indisponível"}</p>
      </div>
      <button className="underline" disabled={!!baixando} onClick={() => void baixar(item)}>
        {baixando === item.pei_id ? "Baixando…" : "Baixar"}
      </button>
    </div>)}
  </Janela>;
}
