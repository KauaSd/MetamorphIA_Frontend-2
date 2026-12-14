"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiDbFetch } from "@/utils/apiClient";
import { useData } from "@/components/app/state/DataProvider";

type Escolha = { escolas:number[]; turmas:number[]; alunos:number[] };
type Estado = {
  disponivel:boolean; obrigatoria:boolean; liberada_em?:string; escolas:number[];
  turmas:Record<number,number>; alunos:Record<number,number>; arquivados:Partial<Escolha>;
};
const endpoint = "/planos/selecao";

export default function Selecao() {
  const consulta = useQuery<Estado>({
    queryKey:["selecao-plano"], gcTime:0, retry:false,
    queryFn: async ({signal})=>{
      const r = await apiDbFetch(endpoint,{signal});
      if(!r.ok) throw new Error();
      return r.json();
    },
  });
  if(consulta.isPending) return <p>Carregando registros…</p>;
  if(consulta.isError) return <button onClick={()=>void consulta.refetch()}>Tentar carregar a seleção novamente</button>;
  if(!consulta.data.disponivel) return <p>Não há seleção disponível para esta conta.</p>;
  return <Escolher estado={consulta.data}/>;
}

function Escolher({estado}: {estado:Estado}) {
  const {escolas,turmas,alunos,recarregar} = useData();
  const router = useRouter();
  const [dados, mudar] = useState<Escolha>(() => {
    if(!estado.arquivados.escolas || estado.obrigatoria) return {escolas:[],turmas:[],alunos:[]};
    return {
      escolas:estado.escolas.filter(i=>!estado.arquivados.escolas?.includes(i)),
      turmas:Object.keys(estado.turmas).map(Number).filter(i=>!estado.arquivados.turmas?.includes(i)),
      alunos:Object.keys(estado.alunos).map(Number).filter(i=>!estado.arquivados.alunos?.includes(i)),
    };
  });
  const [erro, avisar] = useState("");
  const [salvando, salvar] = useState(false);
  const bloqueado = !estado.obrigatoria && estado.liberada_em && new Date(estado.liberada_em+"T00:00:00") > new Date();
  function alternar(tipo:keyof Escolha,id:number){
    const lista = dados[tipo];
    const proximos = {...dados,[tipo]:lista.includes(id)?lista.filter(v=>v!==id):[...lista,id]};
    proximos.turmas = proximos.turmas.filter(t=>proximos.escolas.includes(estado.turmas[t]));
    proximos.alunos = proximos.alunos.filter(a=>proximos.turmas.includes(estado.alunos[a]));
    mudar(proximos);
  }
  async function confirmar(){
    if(!window.confirm("Confirmar a seleção para o plano gratuito? A próxima troca ficará disponível em 90 dias.")) return;
    salvar(true);
    try {
      const r=await apiDbFetch(endpoint,{method:"PUT",body:JSON.stringify(dados)});
      if(!r.ok) throw new Error();
      await recarregar();
      router.replace("/escolas");
    } catch {avisar("Não foi possível confirmar. Atualize a página e confira os registros.");}
    finally {salvar(false);}
  }
  return <div className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-5 py-8 text-sm text-primary sm:px-12 lg:py-[70px]">
    <h1 className="font-(family-name:--font-text-me-one) text-3xl sm:text-[34px]">Escolher registros ativos</h1>
    <p>No plano gratuito, escolha até 3 escolas, 2 turmas por escola e 5 alunos por turma. Os demais registros ficam disponíveis para consulta.</p>
    <fieldset disabled={Boolean(bloqueado)||salvando} className="flex min-w-0 flex-col gap-4">
      {escolas.filter(e=>estado.escolas.includes(Number(e.id))).map(e=>{
        const id=Number(e.id), ativa=dados.escolas.includes(id);
        const quantidade=dados.turmas.filter(t=>estado.turmas[t]===id).length;
        return <section key={id} className="rounded-[32px] bg-surface-base px-6 py-5">
          <label className="text-xl"><input type="checkbox" checked={ativa} disabled={!ativa && dados.escolas.length>=3} onChange={()=>alternar("escolas",id)}/> {e.nome}</label>
          <span className="ml-3 rounded-full bg-surface-info px-3 py-1 text-xs text-ink">{dados.escolas.length} de 3 escolas</span>
          {ativa && turmas.filter(t=>estado.turmas[Number(t.id)]===id).map(t=>{
            const tid=Number(t.id), marcada=dados.turmas.includes(tid);
            const n=dados.alunos.filter(a=>estado.alunos[a]===tid).length;
            return <div className="mt-4" key={tid}>
              <label className={`inline-block rounded-full px-4 py-2 ${marcada?"bg-surface-accent text-ink":"bg-surface-muted"}`}>
                <input type="checkbox" checked={marcada} disabled={!marcada&&quantidade>=2} onChange={()=>alternar("turmas",tid)}/> {t.nome}
              </label>
              {marcada && <><p className="my-3">Alunos do {t.nome} · {n} de 5</p>
                <div className="grid gap-3 sm:grid-cols-2">{alunos.filter(a=>estado.alunos[Number(a.id)]===tid).map(a=>{
                  const aid=Number(a.id), escolhido=dados.alunos.includes(aid);
                  return <label key={aid} className="rounded-full bg-surface-muted px-4 py-2 wrap-anywhere">
                    <input type="checkbox" checked={escolhido} disabled={!escolhido&&n>=5} onChange={()=>alternar("alunos",aid)}/> {a.nome}
                  </label>;
                })}</div></>}
            </div>;
          })}
        </section>;
      })}
      {bloqueado ? <p>Próxima troca em {estado.liberada_em?.split("-").reverse().join("/")}</p> :
        <><p>Depois de confirmar, você poderá trocar sua seleção em 90 dias.</p>
        <button disabled={!dados.escolas.length} className="w-fit rounded-full bg-surface-accent px-5 py-2 text-ink disabled:opacity-50" onClick={confirmar}>Confirmar seleção</button></>}
    </fieldset>
    {erro && <p role="alert">{erro}</p>}
  </div>;
}
