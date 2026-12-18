"use client";
import { useState } from "react";
import { Star } from "lucide-react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDbFetch, parseNumeroId } from "@/utils/apiClient";
import { useData } from "../state/DataProvider";
import Janela from "./Janela";

type Favorito = { id: number; texto: string; id_aluno: number; conversa_id: string };
const url = "/Alunos/rotina/favoritos";
const queryKey = ["favoritos"];

function useFavoritos() {
  return useQuery<Favorito[]>({
    queryKey, retry: false, staleTime: 30000,
    queryFn: async ({ signal }) => {
      const resp = await apiDbFetch(url, { signal, cache: "no-store" });
      if (!resp.ok) throw new Error();
      return resp.json();
    },
  });
}

export function Estrela({ aluno, conversa, texto, remover = false }: {
  aluno: number; conversa: string; texto: string; remover?: boolean;
}) {
  const cache = useQueryClient();
  const lista = useFavoritos();
  const salvo = lista.data?.find(x => x.id_aluno === aluno && x.conversa_id === conversa && x.texto === texto);
  const [ocupado, alterar] = useState(false);
  const [erro, avisar] = useState(false);
  async function alternar() {
    if (ocupado || (remover && !salvo)) return;
    alterar(true);
    avisar(false);
    try {
      const resp = salvo ? await apiDbFetch(url + "/" + salvo.id, { method: "DELETE" }) :
        await apiDbFetch(url, { method: "PUT", body: JSON.stringify({id_aluno: aluno, conversa_id: conversa, texto}) });
      if (!resp.ok) throw new Error();
      await cache.invalidateQueries({ queryKey });
    } catch { avisar(true); }
    finally { alterar(false); }
  }
  return <button className="flex min-h-8 items-center gap-2 text-sm" type="button"
    aria-pressed={!!salvo} disabled={ocupado || lista.isPending} onClick={() => void alternar()}>
    <Star size={15} fill={salvo ? "currentColor" : "none"} aria-hidden />
    {erro ? "Falha. Tentar novamente" : remover ? "Remover dos favoritos" : salvo ? "Favoritada" : "Favoritar"}
  </button>;
}

export default function Favoritos({ fechar }: { fechar: () => void }) {
  const { alunos } = useData();
  const lista = useFavoritos();
  return <Janela titulo="Favoritos" fechar={fechar}>
    {lista.isPending && <p>Carregando…</p>}
    {lista.isError && <button onClick={() => void lista.refetch()}>Falha ao carregar. Tentar novamente</button>}
    {lista.data?.length === 0 && <p>Nenhuma resposta favorita.</p>}
    {lista.data?.map(item => <article key={item.id} className="space-y-3 border-b border-sunken py-4 text-sm">
      <strong>{alunos.find(a => parseNumeroId(a.id) === item.id_aluno)?.nome}</strong>
      <p className="whitespace-pre-wrap break-words">{item.texto}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="underline" href={`/chat?alunoId=${item.id_aluno}&conversaId=${encodeURIComponent(item.conversa_id)}`}>Abrir conversa</Link>
        <Estrela aluno={item.id_aluno} conversa={item.conversa_id} texto={item.texto} remover />
      </div>
    </article>)}
  </Janela>;
}
