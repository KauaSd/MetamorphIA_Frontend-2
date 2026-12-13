"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiDbFetch, parseNumeroId } from "@/utils/apiClient";

type Registro = {
  disciplina: string;
  ano: number;
  bimestre: number;
  observacao: string;
  sugestao: string | null;
  criado_em: string;
};

type Props = { alunoId: string; serie?: string; materias: string[] };
const botao = "cursor-pointer rounded-full bg-surface-accent px-5 py-1.5 text-lg text-ink font-(family-name:--font-text-me-one) disabled:opacity-50";
const campo = "block w-full rounded-2xl bg-surface-base px-3 py-2 mt-1 text-primary";
const caixa = "min-w-0 rounded-[24px] bg-surface-muted px-5 py-4 wrap-anywhere";
const focos = ["Autonomia nas atividades", "Foco e atenção", "Regulação emocional", "Engajamento com adaptações"];

export default function Acompanhamento({ alunoId, serie, materias }: Props) {
  const id = parseNumeroId(alunoId);
  const url = `/Alunos/${id}/acompanhamento`;
  const [materia, selecionar] = useState("");
  const [editando, editar] = useState(false);
  const [periodo, definirPeriodo] = useState(1);
  const [texto, escrever] = useState("");
  const [foco, escolher] = useState(focos[0]);
  const [sugestao, definir] = useState("");
  const [revisando, revisar] = useState(false);
  const [espera, aguardar] = useState("");
  const [erro, avisar] = useState("");
  const historico = useQuery<Registro[]>({
    queryKey: ["acompanhamento", id],
    enabled: id !== null,
    retry: false,
    queryFn: async ({signal}) => {
      const r = await apiDbFetch(url, {signal});
      if (!r.ok) throw new Error();
      return r.json();
    },
  });
  const ano = new Date().getFullYear();
  const disciplina = materia || materias[0];
  const registros = (historico.data ?? []).filter(r => r.disciplina === disciplina);
  const atual = registros[0];
  const anterior = registros.find(r => r.ano === atual.ano && r.bimestre < atual.bimestre);

  function fechar() {
    editar(false);
    escrever("");
    definir("");
    revisar(false);
    avisar("");
  }

  async function gerar() {
    aguardar("Gerando sugestão…");
    avisar("");
    try {
      const anoEscolar = serie?.match(/^[1-5]/)?.[0];
      const turma = anoEscolar ? anoEscolar + "º ano" : "Ensino Fundamental I";
      const pergunta = `Sugira uma atividade curta de ${disciplina} para o ${turma}, com foco em ${foco}. Em até três frases, explique o que o professor pode propor na próxima aula. Não presuma fatos sobre o aluno.`;
      const r = await apiDbFetch("/AI/perguntar", {method:"POST", body:JSON.stringify({pergunta})});
      if (!r.ok) throw new Error();
      const { resposta } = await r.json();
      if (typeof resposta !== "string" || !resposta.trim()) throw new Error();
      definir(resposta.trim());
    } catch {
      avisar("Não foi possível gerar a sugestão. Você ainda pode salvar a observação.");
    } finally {
      aguardar("");
    }
  }

  async function salvar(comSugestao: boolean) {
    aguardar("Salvando…");
    avisar("");
    try {
      const r = await apiDbFetch(url, {method:"POST", body:JSON.stringify({
        ano, bimestre: periodo, disciplina, observacao: texto.trim(),
        sugestao: comSugestao ? sugestao.trim() : null,
      })});
      if (!r.ok) throw new Error();
      fechar();
      await historico.refetch();
    } catch {
      avisar("O registro não foi salvo. Confira os dados e tente novamente.");
    } finally {
      aguardar("");
    }
  }

  if (!disciplina || id === null) return null;
  return (
    <section className="rounded-[50px] bg-surface-base px-6 py-4 text-primary sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-(family-name:--font-text-me-one) text-xl sm:text-2xl">Acompanhamento do bimestre</h2>
        {materias.length > 1 && <select aria-label="Disciplina" className="rounded-full bg-surface-muted px-3 py-1" disabled={editando}
          value={disciplina} onChange={e=>selecionar(e.target.value)}>
          {materias.map(m=><option key={m}>{m}</option>)}
        </select>}
        {!editando && historico.isSuccess && <button className={botao} onClick={()=>{
          definirPeriodo(atual?.ano === ano ? atual.bimestre : 1);
          editar(true);
        }}>Novo registro</button>}
      </div>
      <div className="mt-3 font-(family-name:--font-poppins) text-sm text-secondary">
        {historico.isPending ? <p>Carregando registros…</p> : historico.isError ?
          <p role="alert">Não foi possível carregar os registros. <button className="underline" onClick={()=>void historico.refetch()}>Tentar novamente</button></p> :
          editando ? (
            <fieldset disabled={Boolean(espera)} className="grid min-w-0 gap-4 md:grid-cols-2">
              <div className={caixa}>
                <strong>{disciplina} · {ano}</strong>
                <label className="mt-2 block">Bimestre<select className={campo} value={periodo} onChange={e=>definirPeriodo(Number(e.target.value))}>
                  {[1,2,3,4].map(n=><option key={n} value={n}>{n}º bimestre</option>)}
                </select></label>
                <label className="mt-2 block">Observação<textarea className={campo} rows={4} maxLength={2000} value={texto} onChange={e=>escrever(e.target.value)} /></label>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button className={botao} disabled={!texto.trim()} onClick={()=>void salvar(false)}>Salvar só observação</button>
                  <button className="underline" onClick={fechar}>Cancelar</button>
                </div>
              </div>
              <div className={caixa}>
                <strong>Sugestão da IA para a próxima aula</strong>
                {!sugestao && !revisando ? <>
                  <label className="my-3 block">Foco<select className={campo} value={foco} onChange={e=>escolher(e.target.value)}>
                    {focos.map(f=><option key={f}>{f}</option>)}
                  </select></label>
                  <button className={botao} onClick={()=>void gerar()}>Gerar sugestão</button>
                </> : <>
                  {revisando ? <label className="mt-2 block">Sugestão para a próxima aula<textarea rows={5} className={campo} maxLength={4000} value={sugestao} onChange={e=>definir(e.target.value)} /></label> :
                    <p className="mt-2 whitespace-pre-wrap">{sugestao}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className={botao} disabled={!texto.trim() || !sugestao.trim() || sugestao.length > 4000} onClick={()=>void salvar(true)}>Validar sugestão</button>
                    {!revisando && <button className="rounded-full bg-surface-info px-4 text-ink" onClick={()=>revisar(true)}>Revisar</button>}
                  </div>
                  {!texto.trim() && <p className="mt-2">Preencha a observação para validar.</p>}
                </>}
              </div>
            </fieldset>
          ) : atual ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className={caixa}>
                <strong className="text-primary">{disciplina} · {atual.ano}</strong>
                {[anterior, atual].map(r=>r && <div key={r.bimestre} className="mt-2">
                  <p className="text-xs">{r.bimestre}º bimestre · {new Date(r.criado_em).toLocaleDateString("pt-BR")}</p>
                  <p className="whitespace-pre-wrap">{r.observacao}</p>
                </div>)}
              </div>
              <div className={caixa}>
                <strong className="text-primary">Sugestão para a próxima aula</strong>
                <p className="mt-1 whitespace-pre-wrap">{atual.sugestao || "Nenhuma sugestão validada neste registro."}</p>
                {atual.sugestao && <p className="mt-2 text-xs">Proposta da IA validada pelo docente</p>}
              </div>
            </div>
          ) : <p>Ainda não há observações de {disciplina}. Registre como o aluno realizou uma atividade.</p>}
        {espera && <p role="status">{espera}</p>}
        {erro && <p role="alert">{erro}</p>}
      </div>
    </section>
  );
}
