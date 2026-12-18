"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import DropDown from "@/components/common/DropDown";
import { apiDbFetch, parseNumeroId } from "@/utils/apiClient";
import { obterOpcoesComponente } from "@/utils/pei/opcoes";
import { useData } from "../state/DataProvider";
import { useFiltro } from "../state/useFiltro";
import Janela from "./Janela";

type Situacao = { id_aluno: number; concluidas: string[]; observadas: string[]; rascunhos: string[] };
const periodos = [1,2,3,4].map(n => ({ value: String(n), label: n + "º bimestre" }));
const botao = "rounded-full px-4 py-2 aria-pressed:bg-surface-accent aria-pressed:text-ink bg-sunken";

export default function Pendencias({ fechar }: { fechar: () => void }) {
  const { alunos, turmas } = useData();
  const ano = new Date().getFullYear();
  const [bim, periodo] = useFiltro("pendencias","bimestre","1");
  const [materia, escolher] = useFiltro("pendencias","disciplina","");
  const [aba, trocar] = useFiltro("pendencias","aba","pei");
  const disciplinas = obterOpcoesComponente([...new Set(turmas.flatMap(t => t.disciplinas ?? []))]);
  const atual = disciplinas.find(d => d.value === materia) ?? disciplinas[0];
  const consulta = useQuery<Situacao[]>({
    queryKey: ["pendencias", ano, bim], staleTime: 0,
    queryFn: async ({signal}) => {
      const resp = await apiDbFetch(`/Alunos/rotina/pendencias?ano=${ano}&bimestre=${bim}`, {signal,cache:"no-store"});
      if (!resp.ok) throw new Error();
      return resp.json();
    },
  });
  const situacoes = new Map(consulta.data?.map(s => [s.id_aluno, s]));
  const salas = new Map(turmas.map(t => [t.id, t]));
  const contem = (itens: string[]) => itens.length > 0 && obterOpcoesComponente(itens).some(d => d.value === atual.value);
  const linhas = alunos.flatMap(aluno => {
    const turma = salas.get(aluno.turmaId);
    const s = situacoes.get(parseNumeroId(aluno.id)!);
    if (!s || !turma || (turma.disciplinas?.length && !contem(turma.disciplinas))) return [];
    const rascunho = contem(s.rascunhos);
    if (aba === "pei" ? (!rascunho && contem(s.concluidas)) : contem(s.observadas)) return [];
    const destino = aba === "pei" || !contem(s.concluidas) ? "pei" : "registro";
    const rota = destino === "pei" ? `/chat?alunoId=${aluno.id}&gerarPei=true` : `/dashboardAluno?id=${aluno.id}&registrar=1`;
    return [<div key={aluno.id} className="flex items-center justify-between gap-3 border-b border-sunken py-4">
      <div>{aluno.nome}<p className="text-sm text-secondary">{turma.nome}{rascunho && " · Rascunho salvo"}</p></div>
      <Link className="shrink-0 text-sm underline" href={`${rota}&disciplina=${encodeURIComponent(atual.value)}&bimestre=${bim}`}>
        {destino === "registro" ? "Registrar" : rascunho ? "Continuar" : "Criar PEI"}
      </Link>
    </div>];
  });
  return <Janela titulo="Pendências" fechar={fechar}>
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DropDown label="Bimestre" options={periodos} small value={bim} onChange={periodo}/>
      <DropDown label="Disciplina" options={disciplinas} small value={atual.value} onChange={escolher}/>
    </div>
    <div className="mb-3 flex flex-wrap gap-2 text-sm">
      <button className={botao} aria-pressed={aba==="pei"} onClick={()=>trocar("pei")}>PEIs pendentes</button>
      <button className={botao} aria-pressed={aba==="registro"} onClick={()=>trocar("registro")}>Sem observação</button>
    </div>
    {consulta.isPending ? <p>Consultando…</p> : consulta.isError ?
      <button onClick={()=>void consulta.refetch()}>Falha ao consultar. Tentar novamente</button> :
      linhas.length ? linhas : <p>Nenhuma pendência neste filtro.</p>}
  </Janela>;
}
