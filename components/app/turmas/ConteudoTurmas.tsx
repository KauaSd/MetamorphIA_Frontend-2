"use client";

import { useFiltro } from "@/components/app/state/useFiltro";
import { chaveBusca } from "@/utils/busca";
import { useMemo, useState } from "react";
import HeaderPag from "@/components/app/turmas/HeaderPagTurmas";
import BarraPesquisa from "@/components/common/Input";
import Turma, { type AlunoTag } from "@/components/app/turmas/Turma";
import BoxSemTurma from "@/components/app/turmas/BoxSemTurma";
import CarregandoDashboard from "@/components/app/layout/CarregandoDashboard";
import Toast, { useAlerta } from "@/components/common/Toast";
import { FormTurma, FormDeletaTurma, type DadosTurmaExtras } from "@/components/app/forms/FormAlunoTurma";
import { useData } from "@/components/app/state/DataProvider";
import { createTurma, deleteTurma, updateTurma, type Resultado } from "@/utils/data/controller";
import { ALERTAS } from "@/utils/alertas";

export default function ConteudoTurmas() {
  const { turmas, alunos, escolas, ehAdminRede, podeGerenciarTurmas, recarregar, hydrated } = useData();
  const [mostrarForm, setMostrarForm] = useState(false);
  const [busca, setBusca] = useFiltro("ConteudoTurmas", "busca", "");
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null);
  const [idEmExclusao, setIdEmExclusao] = useState<string | null>(null);
  const { alerta, mostrar, limpar } = useAlerta();

  const escolasParaForm = useMemo(
    () => escolas.map((escola) => ({ value: escola.id, label: escola.nome })),
    [escolas],
  );

  const turmaEmEdicao = idEmEdicao
    ? turmas.find((turma) => turma.id === idEmEdicao)
    : undefined;
  const turmaEmExclusao = idEmExclusao
    ? turmas.find((turma) => turma.id === idEmExclusao)
    : undefined;

  const alunosPorTurmaId = useMemo(() => {
    const mapa = new Map<string, AlunoTag[]>();
    for (const aluno of alunos) {
      const lista = mapa.get(aluno.turmaId) ?? [];
      lista.push({ id: aluno.id, nome: aluno.nome, neuros: aluno.neuro });
      mapa.set(aluno.turmaId, lista);
    }
    return mapa;
  }, [alunos]);

  /** o form fica aberto e o toast aparece quando o controller recusa */
  async function tentar(resultado: Resultado): Promise<Resultado> {
    if (!resultado.ok) {
      mostrar(resultado.erro);
    }
    return resultado;
  }

  async function aoCriar(nome: string, comp?: string[], escolaId?: string, extras?: DadosTurmaExtras): Promise<Resultado> {
    const resultado = await createTurma({ nome, escolaId: escolaId || undefined, disciplinas: comp, ...extras });
    if (resultado.ok) {
      await recarregar();
    }
    return tentar(resultado);
  }

  async function aoEditar(nome: string, comp?: string[], escolaId?: string, extras?: DadosTurmaExtras): Promise<Resultado> {
    if (!idEmEdicao) {
      return tentar({ ok: false, erro: ALERTAS.TURMA_NAO_ENCONTRADA });
    }
    const resultado = await updateTurma(idEmEdicao, { nome, escolaId: escolaId || undefined, disciplinas: comp, ...extras });
    if (resultado.ok) {
      await recarregar();
    }
    return tentar(resultado);
  }

  async function confirmarExclusao(): Promise<Resultado> {
    if (!idEmExclusao) {
      return tentar({ ok: false, erro: ALERTAS.TURMA_NAO_ENCONTRADA });
    }
    const resultado = await deleteTurma(idEmExclusao);
    if (resultado.ok) {
      await recarregar();
    }
    return tentar(resultado);
  }

  const turmasFiltradas = useMemo(() => {
    const termo = chaveBusca(busca);
    if (!termo) return turmas;
    return turmas.filter((turma) => chaveBusca(turma.nome).includes(termo));
  }, [turmas, busca]);

  const temTurma = turmas.length > 0;
  const temResultado = turmasFiltradas.length > 0;
  const podeCriarTurma = ehAdminRede && podeGerenciarTurmas;

  if (!hydrated) {
    return <CarregandoDashboard mensagem="Carregando turmas..." />;
  }

  return (
    <div className="flex flex-col w-full min-h-screen items-center">
      <div className="flex flex-col w-full gap-4 sm:gap-5 mt-8 sm:mt-12 lg:mt-20">
        <HeaderPag
          onCriarTurma={podeCriarTurma ? () => setMostrarForm(true) : undefined}
          podeCriar={podeCriarTurma}
        />
        <BarraPesquisa
          type="search"
          placeholder="Procurar turmas..."
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
        />
      </div>

      {temResultado ? (
        <div className="w-full">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 xl:gap-8 mt-6 sm:mt-10 w-full">
            {turmasFiltradas.map((turma) => (
              <Turma
                key={turma.id}
                nomeTurma={turma.nome}
                alunos={alunosPorTurmaId.get(turma.id) ?? []}
                href={`/dashboardTurma?id=${turma.id}`}
                onEditar={
                  podeGerenciarTurmas &&
                  !(
                    turma.escolaId &&
                    escolas.find((e) => e.id === turma.escolaId)?.institucional &&
                    escolas.find((e) => e.id === turma.escolaId)?.papel === "professor"
                  )
                    ? () => setIdEmEdicao(turma.id)
                    : undefined
                }
                onExcluir={
                  podeGerenciarTurmas &&
                  !(
                    turma.escolaId &&
                    escolas.find((e) => e.id === turma.escolaId)?.institucional &&
                    escolas.find((e) => e.id === turma.escolaId)?.papel === "professor"
                  )
                    ? () => setIdEmExclusao(turma.id)
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      ) : temTurma ? (
        <div className="flex flex-1 w-full flex-col items-center justify-center gap-2 py-16">
          <p className="text-lg text-secondary">Nenhuma turma encontrada</p>
          <p className="text-sm text-ink-muted">Tente outro termo de busca.</p>
        </div>
      ) : (
        <div className="flex flex-1 w-full items-center justify-center">
          {podeGerenciarTurmas ? (
            <BoxSemTurma onCriarTurma={podeCriarTurma ? () => setMostrarForm(true) : undefined} />
          ) : (
            <p className="text-sm text-secondary">Nenhuma turma vinculada ainda.</p>
          )}
        </div>
      )}

      {mostrarForm && podeCriarTurma ? (
        <FormTurma
          escolas={escolasParaForm}
          onClose={() => setMostrarForm(false)}
          onSalvar={aoCriar}
        />
      ) : null}

      {turmaEmEdicao ? (
        <FormTurma
          key={turmaEmEdicao.id}
          modo="editar"
          nomeInicial={turmaEmEdicao.nome}
          serieAnoInicial={turmaEmEdicao.serieAno}
          letraInicial={turmaEmEdicao.letra}
          horarioInicial={turmaEmEdicao.horario}
          componentesIniciais={turmaEmEdicao.disciplinas ?? []}
          escolaIdInicial={turmaEmEdicao.escolaId ?? ""}
          escolas={escolasParaForm}
          onClose={() => setIdEmEdicao(null)}
          onSalvar={aoEditar}
        />
      ) : null}

      {turmaEmExclusao ? (
        <FormDeletaTurma
          nomeTurma={turmaEmExclusao.nome}
          onClose={() => setIdEmExclusao(null)}
          onExcluir={confirmarExclusao}
        />
      ) : null}

      {alerta ? <Toast alerta={alerta} limpar={limpar} /> : null}
    </div>
  );
}
