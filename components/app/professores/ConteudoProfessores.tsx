"use client";

import { useFiltro } from "@/components/app/state/useFiltro";
import { chaveBusca } from "@/utils/busca";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EllipsisVertical } from "lucide-react";
import BarraPesquisa from "@/components/common/Input";
import Button from "@/components/common/Button";
import DropDown, { type DropDownOption } from "@/components/common/DropDown";
import BoxVazio from "@/components/common/BoxVazio";
import VerMais from "@/components/common/VerMais";
import CarregandoDashboard from "@/components/app/layout/CarregandoDashboard";
import FormProfessor from "@/components/app/forms/FormProfessor";
import Toast, { useAlerta } from "@/components/common/Toast";
import { useData } from "@/components/app/state/DataProvider";
import {
  enviarConviteProfessorEscola,
  listarConvitesEscola,
  listarProfessoresEscola,
  removerProfessorEscola,
  vincularProfessorTurma,
} from "@/utils/data/apiRepository";
import { turmasDaEscola } from "@/utils/data/types";
import AdcProfIcon from "@/public/adcprof.svg";

interface ProfessorItem {
  id: string;
  nome: string;
  email?: string;
  turmasTexto: string;
  lecionaTexto: string;
  local?: boolean;
}

const OPCOES_ORDENACAO: DropDownOption[] = [
  { value: "az", label: "A-Z" },
  { value: "za", label: "Z-A" },
];

export default function ConteudoProfessores() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { escolas, turmas, ehAdmin, ehAdminRede, escolaAdmId, hydrated } = useData();
  const { alerta, mostrar, limpar } = useAlerta();

  const [busca, setBusca] = useFiltro("ConteudoProfessores", "busca", "");
  const [ordenacao, setOrdenacao] = useFiltro("ConteudoProfessores", "ordenacao", "az");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [emailProfessor, setEmailProfessor] = useState("");
  const [turmaProfessor, setTurmaProfessor] = useState("");
  const [menuAbertoId, setMenuAbertoId] = useState<string | null>(null);
  const [edicaoId, setEdicaoId] = useState<string | null>(null);

  const listaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hydrated && !ehAdmin) {
      router.replace("/alunos");
    }
  }, [hydrated, ehAdmin, router]);

  useEffect(() => {
    if (!menuAbertoId) return;
    function clicarFora(e: MouseEvent) {
      if (listaRef.current && !listaRef.current.contains(e.target as Node)) {
        setMenuAbertoId(null);
      }
    }
    function fecharEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuAbertoId(null);
    }
    document.addEventListener("mousedown", clicarFora);
    document.addEventListener("keydown", fecharEsc);
    return () => {
      document.removeEventListener("mousedown", clicarFora);
      document.removeEventListener("keydown", fecharEsc);
    };
  }, [menuAbertoId]);

  const escolaAlvo = useMemo(() => {
    if (escolaAdmId) {
      const encontrada = escolas.find((e) => e.id === escolaAdmId);
      if (encontrada) return encontrada;
    }
    return (
      escolas.find(
        (e) =>
          e.papel === "adm" &&
          (e.institucional || (e.plano ?? "").toLowerCase().includes("institucional")),
      ) ??
      escolas.find((e) => e.papel === "adm") ??
      escolas[0]
    );
  }, [escolas, escolaAdmId]);

  const escolaId = escolaAlvo?.id ?? "";

  const turmasParaForm = useMemo(() => {
    const lista = escolaId ? turmasDaEscola(turmas, escolaId) : turmas;
    return lista.map((t) => ({ value: t.id, label: t.nome, disciplinas: t.disciplinas }));
  }, [turmas, escolaId]);

  const professoresQuery = useQuery({
    queryKey: ["escola-professores", escolaId],
    queryFn: ({ signal }) => listarProfessoresEscola(escolaId, signal),
    enabled: Boolean(escolaId),
  });

  const convitesQuery = useQuery({
    queryKey: ["escola-convites", escolaId],
    queryFn: ({ signal }) => listarConvitesEscola(escolaId, signal),
    enabled: Boolean(escolaId),
  });

  const professores = useMemo<ProfessorItem[]>(() => {
    const listaApi = professoresQuery.data ?? [];
    const daApi: ProfessorItem[] = listaApi.map((p) => ({
      id: String(p.id_usuario),
      nome: p.nome_usuario || p.email_usuario || "Professor",
      email: p.email_usuario ?? undefined,
      turmasTexto: p.turma?.trim() || "Sem turma",
      lecionaTexto:
        p.tags_areas && p.tags_areas.length > 0
          ? p.tags_areas.join(" • ")
          : p.papel === "adm"
            ? "Administrador"
            : "Professor",
      local: false,
    }));

    const emailsAtivos = new Set(
      listaApi
        .map((p) => (p.email_usuario ?? "").trim().toLowerCase())
        .filter(Boolean),
    );
    const pendentes: ProfessorItem[] = (convitesQuery.data ?? [])
      .filter(
        (c) =>
          (c.status ?? "").toLowerCase() === "pendente" &&
          !emailsAtivos.has((c.email_convidado ?? "").trim().toLowerCase()),
      )
      .map((c) => ({
        id: `convite-${c.id_convite}`,
        nome: c.email_convidado,
        email: c.email_convidado,
        turmasTexto: "Convite pendente",
        lecionaTexto: c.tags_areas?.length ? c.tags_areas.join(" • ") : "Convidado",
        local: true,
      }));

    return [...daApi, ...pendentes];
  }, [professoresQuery.data, convitesQuery.data]);

  const professoresFiltrados = useMemo(() => {
    const termo = chaveBusca(busca);
    const filtrados = termo
      ? professores.filter(
          (p) =>
            chaveBusca(p.nome).includes(termo) ||
            chaveBusca(p.turmasTexto).includes(termo) ||
            chaveBusca(p.lecionaTexto).includes(termo),
        )
      : professores;

    const descending = ordenacao === "za";
    return filtrados.toSorted((a, b) =>
      descending
        ? b.nome.localeCompare(a.nome, "pt-BR")
        : a.nome.localeCompare(b.nome, "pt-BR"),
    );
  }, [professores, busca, ordenacao]);

  async function salvarProfessor(dados: {
    email: string;
    disciplinas: string[];
    vinculos: Array<{ turmaId: string; disciplinas: string[] }>;
  }): Promise<boolean> {
    const limpo = dados.email.trim();
    if (!limpo) return false;

    if (escolaId) {
      try {
        if (!edicaoId) {
          const res = await enviarConviteProfessorEscola(escolaId, {
            email: limpo,
            tags_areas: dados.disciplinas,
          });
          const resultados = await Promise.allSettled(
            dados.vinculos.map((v) =>
              vincularProfessorTurma(v.turmaId, {
                email: limpo,
                disciplinas: v.disciplinas,
              }),
            ),
          );
          const falhas = resultados.filter((item) => item.status === "rejected").length;
          mostrar({
            tom: falhas ? "danger" : "info",
            titulo: falhas ? "Convite criado" : "Convite enviado",
            descricao: falhas
              ? `Não foi possível vincular ${falhas} de ${resultados.length} ${resultados.length === 1 ? "turma" : "turmas"}. Confira os vínculos após o aceite.${!res.email_enviado && res.codigo_convite ? ` Código: ${res.codigo_convite}` : ""}`
              : res.email_enviado
              ? `Link de convite enviado para ${limpo}.`
              : `Convite criado para ${limpo}${res.codigo_convite ? ` (código: ${res.codigo_convite})` : ""}.`,
          });
        } else {
          await Promise.all(
            dados.vinculos.map((v) =>
              vincularProfessorTurma(v.turmaId, {
                email: limpo,
                disciplinas: v.disciplinas,
              }),
            ),
          );
          mostrar({
            tom: "info",
            titulo: "Professor atualizado",
            descricao: "Turmas e matérias atualizadas com sucesso.",
          });
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["escola-professores", escolaId] }),
          queryClient.invalidateQueries({ queryKey: ["escola-convites", escolaId] }),
          queryClient.invalidateQueries({ queryKey: ["escola-peis-resumo", escolaId] }),
        ]);
      } catch (err) {
        mostrar({
          tom: "danger",
          titulo: edicaoId ? "Não foi possível atualizar o professor" : "Não foi possível enviar o convite",
          descricao: err instanceof Error ? err.message : "Tente novamente.",
        });
        return false;
      }
    }

    if (edicaoId) {
      setEmailProfessor("");
      setTurmaProfessor("");
      setEdicaoId(null);
      setMostrarForm(false);
    }
    return true;
  }

  async function excluirProfessor(id: string) {
    if (!escolaId || id.startsWith("convite-")) return;
    try {
      await removerProfessorEscola(escolaId, id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["escola-professores", escolaId] }),
        queryClient.invalidateQueries({ queryKey: ["escola-peis-resumo", escolaId] }),
      ]);
      mostrar({
        tom: "info",
        titulo: "Professor removido",
        descricao: "Vínculo com a escola removido com sucesso.",
      });
    } catch (err) {
      mostrar({
        tom: "danger",
        titulo: "Não foi possível remover o professor",
        descricao: err instanceof Error ? err.message : "Tente novamente.",
      });
    }
  }

  if (!hydrated || !ehAdmin) {
    return <CarregandoDashboard mensagem="Carregando professores..." />;
  }

  const temProfessores = professores.length > 0;
  const temResultado = professoresFiltrados.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-[1056px] flex-1 flex-col px-5 sm:px-8 lg:max-w-none lg:px-12 xl:px-[clamp(48px,13.5vw,259px)]">
      {/* Cabeçalho */}
      <div className="mt-8 flex w-full flex-col gap-4 sm:mt-12 sm:gap-5 lg:mt-20">
        <div className="flex w-full flex-row items-center justify-between gap-3">
          <p className="font-(family-name:--font-text-me-one) text-2xl sm:text-3xl">
            Professores
          </p>

          <div className="flex shrink-0 flex-row items-center gap-2 sm:gap-[13px]">
            <span className="hidden whitespace-nowrap text-sm text-secondary sm:inline">
              Ordenar por
            </span>
            <DropDown
              options={OPCOES_ORDENACAO}
              value={ordenacao}
              onChange={setOrdenacao}
              small
            />
            {!ehAdminRede ? (
              <button
                type="button"
                onClick={() => {
                  setEdicaoId(null);
                  setEmailProfessor("");
                  setTurmaProfessor("");
                  setMostrarForm(true);
                }}
                aria-label="Adicionar Professores"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-accent hover:bg-surface-accent-strong sm:h-9 sm:w-9"
              >
                <img
                  src={AdcProfIcon.src}
                  className="h-5 w-5 object-contain sm:h-6 sm:w-6"
                  alt=""
                />
              </button>
            ) : null}
          </div>
        </div>

        <BarraPesquisa
          type="search"
          placeholder="Procurar professores..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {/* Lista ou Estado Vazio */}
      {temResultado ? (
        <div ref={listaRef} className="mt-6 w-full sm:mt-10">
          <div className="w-full rounded-[32px] bg-surface-base px-6 py-2">
            <div className="divide-y divide-sunken">
              {professoresFiltrados.map((prof) => {
                const aberto = menuAbertoId === prof.id;
                return (
                  <div
                    key={prof.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="truncate font-(family-name:--font-poppins) text-base text-primary sm:text-lg">
                      {prof.nome}
                    </p>

                    <div className="flex min-w-0 shrink-0 items-center justify-between gap-4 sm:justify-end">
                      <div className="flex min-w-0 flex-col items-start sm:items-end">
                        <span className="max-w-full truncate font-(family-name:--font-poppins) text-sm text-secondary">
                          {prof.turmasTexto}
                        </span>
                        <span className="max-w-full truncate font-(family-name:--font-poppins) text-sm text-secondary">
                          {prof.lecionaTexto}
                        </span>
                      </div>

                      <div className={`relative ${aberto ? "z-50" : "z-20"}`}>
                        <button
                          type="button"
                          onClick={() =>
                            setMenuAbertoId((prev) => (prev === prof.id ? null : prof.id))
                          }
                          aria-label={`Opções de ${prof.nome}`}
                          aria-haspopup="menu"
                          aria-expanded={aberto}
                          className="flex cursor-pointer items-center justify-center text-primary"
                        >
                          <EllipsisVertical height="22px" />
                        </button>

                        {aberto ? (
                          <div className="absolute right-0 top-full z-50 mt-2">
                            <VerMais
                              onEditar={() => {
                                setMenuAbertoId(null);
                                setEdicaoId(prof.id);
                                setEmailProfessor(prof.email || prof.nome);
                                setTurmaProfessor("");
                                setMostrarForm(true);
                              }}
                              onExcluir={() => {
                                setMenuAbertoId(null);
                                void excluirProfessor(prof.id);
                              }}
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : temProfessores ? (
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-2 py-16">
          <p className="text-lg text-secondary">Nenhum professor encontrado</p>
          <p className="text-sm text-ink-muted">Tente outro termo de busca.</p>
        </div>
      ) : (
        <div className="flex w-full flex-1 items-center justify-center py-8">
          <BoxVazio
            titulo="Nenhum professor encontrado"
            descricao="Chame professores para a sua escola para visualizá-los nesta tela."
            acao={
              !ehAdminRede ? (
                <Button
                  type="button"
                  onClick={() => setMostrarForm(true)}
                  className="flex w-auto flex-row items-center justify-center gap-2 px-5 py-1.5"
                >
                  <span className="whitespace-nowrap">Adicionar Professores</span>
                  <img src={AdcProfIcon.src} className="h-5 w-5 shrink-0" alt="" />
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {/* Modal Adicionar / Editar Professor */}
      {mostrarForm ? (
        <FormProfessor
          key={edicaoId ?? "novo"}
          modo={edicaoId ? "editar" : "criar"}
          emailInicial={emailProfessor}
          turmaInicial={turmaProfessor}
          turmas={turmasParaForm}
          onClose={() => setMostrarForm(false)}
          onSalvar={(dados) => salvarProfessor(dados)}
        />
      ) : null}

      {alerta ? <Toast alerta={alerta} limpar={limpar} /> : null}
    </div>
  );
}
