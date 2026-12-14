"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Search } from "lucide-react";
import { useData } from "@/components/app/state/DataProvider";
import { apiDbFetch, parseNumeroId } from "@/utils/apiClient";

interface Pedido { id: number; nome: string; email: string | null }
interface Fila { itens: Pedido[]; total: number; filtrados: number }
const cores = ["bg-surface-info","bg-surface-accent","bg-surface-warning","bg-surface-success"];

function Lista({ escolaId, nome }: { escolaId: number; nome: string }) {
  const cache = useQueryClient();
  const [pagina, ir] = useState(1);
  const [busca, pesquisar] = useState("");
  const [termo, filtrar] = useState("");
  const [ocupado, aguardar] = useState(false);
  const [aviso, informar] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { filtrar(busca.trim()); ir(1); }, 250);
    return () => clearTimeout(timer);
  }, [busca]);
  const url = `/escolas/${escolaId}/solicitacoes`;
  const fila = useQuery<Fila>({
    queryKey: ["solicitacoes", escolaId, termo, pagina],
    queryFn: async ({signal}) => {
      const params = new URLSearchParams({busca:termo,pagina:String(pagina)});
      const res = await apiDbFetch(url+"?"+params, {signal});
      if (!res.ok) throw new Error();
      return res.json();
    },
    retry:false,
  });
  const dados = fila.data;
  const paginas = Math.ceil((dados?.filtrados ?? 0)/8);
  async function decidir(id: number, aprovar: boolean) {
    if (ocupado) return;
    aguardar(true);
    informar("");
    try {
      const r = await apiDbFetch(url+"/"+id, { method:"POST",body:JSON.stringify({aprovar}) });
      if (!r.ok) {
        const erro = await r.json().catch(()=>null);
        informar(typeof erro?.detail==="string" ? erro.detail : "Não foi possível responder.");
      } else {
        informar(aprovar ? "Acesso aprovado." : "Solicitação recusada.");
        if (pagina>1 && dados?.itens.length===1) ir(pagina-1);
      }
      await Promise.all(["solicitacoes","escola-convites","escola-professores","escola-peis-resumo"].map(key =>
        cache.invalidateQueries({queryKey:[key]})));
    } catch {
      informar("Não foi possível confirmar a resposta. Confira a conexão e atualize a lista.");
    } finally { aguardar(false); }
  }
  return <div className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-5 py-8 text-sm text-primary sm:px-12 lg:py-[70px]">
    <Link href={`/dashboardEscola?id=${escolaId}`} className="flex items-center gap-2 text-secondary"><ArrowLeft size={18}/>{nome}</Link>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-(family-name:--font-text-me-one) text-3xl sm:text-[34px]">Solicitações de acesso</h1>
      {dados && <span className="rounded-full bg-surface-warning px-4 py-1 text-ink">{dados.total} {dados.total===1?"pendente":"pendentes"}</span>}
    </div>
    <label className="flex items-center gap-3 rounded-full bg-surface-base px-5 py-3 text-secondary">
      <Search size={18}/><input type="search" placeholder="Buscar por nome ou e-mail" aria-label="Buscar por nome ou e-mail" value={busca}
        onChange={e=>pesquisar(e.target.value)} maxLength={150} className="w-full min-w-0"/>
    </label>
    {aviso && <p role="status">{aviso}</p>}
    <div className="rounded-[32px] bg-surface-base px-5 py-3 sm:px-6">
      {fila.isPending ? <p>Buscando solicitações…</p> : fila.isError ?
        <p role="alert">Não foi possível carregar os pedidos. <button onClick={()=>void fila.refetch()} className="underline">Tentar novamente</button></p> :
        dados && <>
          {!dados.itens.length && <p className="py-3">{termo?"Nenhum resultado para essa busca.":"Nenhuma solicitação pendente."}</p>}
          {dados.itens.map((item,i)=><article key={item.id} className="flex flex-wrap items-center gap-3 border-b border-surface-muted py-3">
            <span aria-hidden="true" className={`grid size-10 place-items-center rounded-full font-semibold text-ink ${cores[i%4]}`}>{(item.nome||"").split(" ").slice(0,2).map(v=>v.charAt(0)).join("").toUpperCase()}</span>
            <div className="min-w-0 flex-1 wrap-anywhere"><h2 className="font-medium">{item.nome}</h2><p className="text-xs text-secondary">{item.email}</p></div>
            <div className="flex w-full gap-3 sm:w-auto">
              <button disabled={ocupado} className="flex-1 cursor-pointer rounded-full bg-surface-accent px-5 py-2 text-ink" onClick={()=>void decidir(item.id,true)}>Aprovar</button>
              <button disabled={ocupado} className="flex-1 cursor-pointer rounded-full bg-surface-muted px-5 py-2" onClick={()=>void decidir(item.id,false)}>Recusar</button>
            </div>
          </article>)}
          {dados.filtrados>0 && <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-secondary">
            <span>{(pagina-1)*8+1} a {Math.min(pagina*8,dados.filtrados)} de {dados.filtrados} {dados.filtrados===1?"solicitação":"solicitações"}</span>
            <nav aria-label="Paginação" className="flex flex-wrap items-center">
              <button aria-label="Anterior" className="size-8" disabled={pagina<=1} onClick={()=>ir(pagina-1)}>‹</button>
              {Array.from({length:Math.min(5,paginas)},(_,i)=>Math.max(1,Math.min(pagina-2,paginas-4))+i).map(n=>
                <button key={n} aria-label={`Página ${n}`} aria-current={n===pagina?"page":undefined} onClick={()=>ir(n)}
                  className="size-8 cursor-pointer rounded-full aria-[current=page]:bg-surface-accent aria-[current=page]:text-ink">{n}</button>)}
              <button aria-label="Próxima" className="size-8" disabled={pagina>=paginas} onClick={()=>ir(pagina+1)}>›</button>
            </nav>
          </div>}
        </>}
    </div>
  </div>;
}

function Conteudo() {
  const id = useSearchParams().get("escola");
  const { escolas, hydrated, ehAdmin, ehAdminRede } = useData();
  const escola = escolas.find(e=>e.id===id);
  const numero = parseNumeroId(id);
  if (!hydrated) return <p>Carregando…</p>;
  if (!numero || !ehAdmin || ehAdminRede || escola?.papel!=="adm" || escola.plano!=="institucional")
    return <Link href="/escolas">Voltar às escolas</Link>;
  return <Lista key={id} escolaId={numero} nome={escola.nome}/>;
}

export default function Solicitacoes() {
  return <Suspense fallback={<p>Carregando…</p>}><Conteudo/></Suspense>;
}
