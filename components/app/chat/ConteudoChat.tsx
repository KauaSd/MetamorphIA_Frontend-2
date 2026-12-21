"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isValidElement } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import PerguntaMeta, { type ConsultaMeta } from "./PerguntaMeta";
import { Estrela } from "../alunos/Favoritos";
import { Copy, FileText, RotateCw } from "lucide-react";

import ChatTgAluno from "@/components/app/chat/ChatTgAluno";
import Conteudopei from "@/components/app/pei/Conteudopei";
import ChatInput from "@/components/app/pei/ChatInput";
import CarregandoDashboard from "@/components/app/layout/CarregandoDashboard";
import Toast, { useAlerta } from "@/components/common/Toast";

import { useData } from "@/components/app/state/DataProvider";
import {
  criarConversaLocal,
  deveExibirCarregamentoConversa,
  hojeDDMMAAAA,
  primeiraNeuro,
  resolverChat,
  type AnexoMensagem,
  type Mensagem,
} from "@/utils/data/types";
import { addMessage, openChatWith } from "@/utils/data/controller";
import { substituirIdConversaEmMemoria } from "@/utils/data/apiRepository";
import { repository } from "@/utils/data/dataRepository";
import { ALERTAS } from "@/utils/alertas";
import {
  apiAiGatewayOrDirect,
  apiDbFetch,
  baixarArquivoDeAnexo,
  getSavedUserProfile,
  parseNumeroId,
} from "@/utils/apiClient";
import type { Anexo } from "@/utils/pei/types";

type OpcaoAdaptacao = {
  titulo?: string;
  label?: string;
  descricao?: string;
  modo_adaptacao?: string;
  template_id?: string;
  formato_saida?: string;
};

// o mesmo formato de Mensagem do store, mais um id local para a lista nao
// embaralhar enquanto o stream ainda corre
type Bolha = {
  id: string;
  texto: string;
  autor: "professor" | "aluno";
  streaming?: boolean;
  anexos?: AnexoMensagem[];
  opcoesAdaptacao?: OpcaoAdaptacao[];
};

function Dots() {
  return (
    <span className="inline-flex gap-0.5">
      <span className="animate-[dot_1.4s_ease-in-out_infinite] text-3xl">.</span>
      <span className="animate-[dot_1.4s_0.2s_ease-in-out_infinite] text-3xl">.</span>
      <span className="animate-[dot_1.4s_0.4s_ease-in-out_infinite] text-3xl">.</span>
    </span>
  );
}

// Respostas antigas também podem conter marcadores gráficos em vez de Markdown.
function formatarMensagemIA(texto: string) {
  return texto
    .replace(/🔟/gu, "10\u20e3")
    .replace(/^([ \t]*)(10|[0-9])\uFE0F?\u20E3[ \t]+(?=[\p{L}*])/gmu, "$1$2. ")
    .replace(/([0-9])\uFE0F?\u20E3/gu, "$1")
    .replace(/(?:[\u{1F300}-\u{1FAFF}✨⭐✅☑⚠❗❓✔✏▪▶📎]\uFE0F?\u200D?)+/gu, "")
    .replace(/^[ \t]+(?=\*\*)|[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n").trim();
}

export default function ConteudoChat() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const conversaId = searchParams.get("conversaId");
  const alunoId = searchParams.get("alunoId");
  const novaConversa = searchParams.get("nova") === "true";
  const deveAbrirPei = searchParams.get("gerarPei") === "true" || searchParams.get("pei") === "true";

  const {
    conversas,
    alunos,
    teacherName,
    podeChat,
    hydrated,
    carregandoConversas,
    recarregar,
  } = useData();
  const { alerta, mostrar, limpar } = useAlerta();

  useEffect(() => {
    if (hydrated && !podeChat) {
      router.replace("/escolas");
    }
  }, [hydrated, podeChat, router]);

  // o que o stream esta escrevendo agora; o que ja foi salvo vem do store
  const [rascunho, setRascunho] = useState<Bolha[]>([]);
  const [mensagensLazy, setMensagensLazy] = useState<Record<string, Mensagem[]>>({});
  const [ultimasOpcoes, setUltimasOpcoes] = useState<OpcaoAdaptacao[]>([]);
  const [consultaMeta, setConsultaMeta] = useState<ConsultaMeta | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [mostrarPainel, setMostrarPainel] = useState(deveAbrirPei);
  const iniciarForm = deveAbrirPei && searchParams.has("disciplina") && searchParams.has("bimestre");
  const [mostrarCriacao, setMostrarCriacao] = useState(iniciarForm);
  const [peiPendenteAnexos, setPeiPendenteAnexos] = useState<AnexoMensagem[] | null>(null);
  const [peiEditadoNoChat, setPeiEditadoNoChat] = useState(false);
  const [repetir, setRepetir] = useState<{ id: string; texto: string } | null>(null);
  const [copia, setCopia] = useState({ id: "", aviso: "" });

  async function copiar(id: string, texto: string) {
    try {
      await navigator.clipboard.writeText(formatarMensagemIA(texto));
      setCopia({ id, aviso: "Copiado" });
    } catch {
      setCopia({ id, aviso: "Selecione e copie o texto" });
    }
  }

  const abortRef = useRef<AbortController | null>(null);
  const podeInterromper = isThinking && rascunho.some(m => m.streaming);
  function interromper() {
    abortRef.current?.abort("interromper");
  }
  useEffect(() => {
    if (!podeInterromper) return;
    function atalhos(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing
          || document.querySelector("dialog[open], [aria-modal=true]")) return;
      event.preventDefault();
      interromper();
    }
    document.addEventListener("keydown", atalhos);
    return () => document.removeEventListener("keydown", atalhos);
  }, [podeInterromper]);

  const transicionandoIdRef = useRef<string | null>(null);
  const seguirConversa = useRef(true);
  const mensagensEndRef = useRef<HTMLDivElement | null>(null);
  const chaveRotaAtual = `${conversaId ?? ""}|${alunoId ?? ""}|${deveAbrirPei ? "pei" : ""}|${novaConversa ? "nova" : ""}`;
  const chaveRotaAnteriorRef = useRef(chaveRotaAtual);

  useEffect(() => {
    if (chaveRotaAnteriorRef.current === chaveRotaAtual) return;
    chaveRotaAnteriorRef.current = chaveRotaAtual;

    if (conversaId && transicionandoIdRef.current === conversaId) {
      transicionandoIdRef.current = null;
      return;
    }
    transicionandoIdRef.current = null;

    abortRef.current?.abort();
    abortRef.current = null;
    setConsultaMeta(null);
    setRepetir(null);
    setRascunho([]);
    setUltimasOpcoes([]);
    setIsThinking(false);
    setPeiPendenteAnexos(null);
    setPeiEditadoNoChat(false);
    setMostrarPainel(deveAbrirPei);
    setMostrarCriacao(iniciarForm);
  }, [chaveRotaAtual, conversaId, deveAbrirPei, iniciarForm]);

  // regra: chat sem aluno nao existe. Antes da hidratacao os dados ainda estao
  // vazios, entao nada e decidido nesse meio-tempo
  const resolucao = useMemo(
    () =>
      resolverChat(conversas, alunos, {
        conversaId,
        alunoId,
      }),
    [conversas, alunos, conversaId, alunoId],
  );

  const jaTemConversaEmMemoria = Boolean(
    conversaId && conversas.some((item) => item.id === conversaId),
  );
  const aguardandoConversa = deveExibirCarregamentoConversa({
    conversaId,
    conversaNaLista: jaTemConversaEmMemoria,
    statusResolucao: resolucao.status,
    carregandoConversas,
  });

  const semAluno =
    hydrated &&
    !aguardandoConversa &&
    !isThinking &&
    rascunho.length === 0 &&
    resolucao.status === "sem-aluno";
  const aluno = resolucao.status === "ok" ? resolucao.aluno : undefined;
  const painelAluno = useQuery({
    queryKey: ["student-insights", aluno?.id],
    queryFn: ({ signal }) => repository.getStudentInsights(aluno!.id, signal),
    enabled: Boolean(aluno?.id),
  });
  const conversa = resolucao.status === "ok" ? resolucao.conversa : undefined;

  useEffect(() => {
    if (semAluno) router.replace("/alunos");
  }, [semAluno, router]);

  // carrega mensagens da conversa apenas quando ela for aberta no chat
  useEffect(() => {
    if (!hydrated || !conversa) return;
    if (conversa.mensagens.length > 0) return;
    if (conversa.id in mensagensLazy) return;

    let cancelado = false;
    repository
      .getConversaMensagens(conversa.alunoId, conversa.id)
      .then((msgs) => {
        if (!cancelado) {
          setMensagensLazy((prev) => ({ ...prev, [conversa.id]: msgs }));
        }
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [hydrated, conversa, mensagensLazy]);

  const mensagensSalvas = useMemo(() => {
    if (!conversa) return [];
    const lazy = mensagensLazy[conversa.id] ?? [];
    if (lazy.length === 0) return conversa.mensagens;
    if (conversa.mensagens.length === 0) return lazy;
    const ids = new Set(lazy.map((m) => m.id));
    return [...lazy, ...conversa.mensagens.filter((m) => !ids.has(m.id))];
  }, [conversa, mensagensLazy]);

  // mensagens salvas + o que ainda esta em transito
  const bolhas: Bolha[] = [
    ...mensagensSalvas.map((mensagem) => ({
      id: mensagem.id,
      texto: mensagem.texto,
      autor: mensagem.autor,
      anexos: mensagem.anexos,
    })),
    ...rascunho,
  ];

  const hasStarted = bolhas.length > 0;

  // sair da pagina durante a resposta cancela o stream, senao ele continuaria
  // escrevendo em um componente que nao existe mais
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  /** grava no store; sem `conversaId` a conversa so vive nesta sessao */
  async function persistir(
    texto: string,
    autor: "professor" | "aluno",
    anexos?: AnexoMensagem[],
    conversaIdOverride?: string | null,
    tituloOverride?: string,
  ): Promise<boolean> {
    const idAlvo = conversaIdOverride ?? conversaId ?? conversa?.id;
    if (!idAlvo) return false;
    const resultado = await addMessage(idAlvo, texto, autor, anexos, aluno?.id, tituloOverride);
    if (!resultado.ok) {
      mostrar(resultado.erro);
      return false;
    }
    return true;
  }

  const handleConcluirPei = async (
    mensagemPei: string,
    anexosPei?: AnexoMensagem[],
    opcoes?: { aguardarDocumento?: boolean; tituloConversa?: string },
  ) => {
    void queryClient.invalidateQueries({ queryKey: ["student-insights", aluno?.id] });
    setMostrarPainel(false);
    setMostrarCriacao(false);

    const anexosIniciais = anexosPei;
    if (opcoes?.aguardarDocumento && anexosPei?.length) {
      setPeiPendenteAnexos(anexosPei);
      setPeiEditadoNoChat(false);
    } else {
      setPeiPendenteAnexos(null);
      setPeiEditadoNoChat(false);
    }

    const idDoBot = `pei-${Date.now()}-bot`;
    setIsThinking(false);
    setUltimasOpcoes([]);
    setRascunho((prev) => [
      ...prev,
      { id: idDoBot, texto: mensagemPei, autor: "aluno", streaming: false, anexos: anexosIniciais },
    ]);

    try {
      let idConvAlvo = conversaId ?? conversa?.id ?? null;
      if (!idConvAlvo && aluno?.id) {
        const criada = await openChatWith(aluno.id, { nova: true });
        if (criada.ok && criada.conversaId) {
          idConvAlvo = criada.conversaId;
        }
      }

      const persistiu = await persistir(
        mensagemPei,
        "aluno",
        anexosIniciais,
        idConvAlvo,
        opcoes?.tituloConversa,
      );
      if (persistiu) {
        await recarregar();
        setRascunho([]);
        if (idConvAlvo && !conversaId) {
          transicionandoIdRef.current = idConvAlvo;
          router.replace(
            `/chat?conversaId=${encodeURIComponent(idConvAlvo)}${
              aluno?.id ? `&alunoId=${encodeURIComponent(aluno.id)}` : ""
            }`,
          );
        }
      } else {
        setRascunho((prev) =>
          prev.map((item) =>
            item.id === idDoBot
              ? { ...item, texto: mensagemPei, streaming: false, anexos: anexosIniciais }
              : item,
          ),
        );
      }
    } catch {
      setRascunho((prev) =>
        prev.map((item) =>
          item.id === idDoBot
            ? { ...item, texto: mensagemPei, streaming: false, anexos: anexosIniciais }
            : item,
        ),
      );
    } finally {
      setIsThinking(false);
    }
  };

  const handleSendMessage = async (
    texto: string,
    anexosEnviados?: Anexo[],
    opcoesExtras?: {
      modo_adaptacao?: string;
      template_id?: string;
      formato_saida?: string;
      gerar_arquivo_atividade?: boolean;
    },
  ) => {
    // precisa de uma conversa ou de um aluno para iniciar a conversa na API
    if (!conversaId && !conversa?.id && !aluno?.id) return;

    const conteudo = texto.trim();
    const listaAnexos: AnexoMensagem[] = (anexosEnviados ?? []).map((a) => ({
      name: a.name,
      type: a.type || "application/octet-stream",
      size: a.size || 0,
      dataUrl: a.dataUrl,
    }));
    if (!conteudo && listaAnexos.length === 0) return;
    if (isThinking) return;

    const pediuDocumento = /^(?:documento|\.?docx)$/i.test(conteudo.trim());
    if (pediuDocumento && !mensagensSalvas.at(-1)?.texto.startsWith("**Prévia do PEI**") && peiPendenteAnexos?.length && !peiEditadoNoChat && listaAnexos.length === 0) {
      const idDaMinha = `enviada-${Date.now()}`;
      const idDoBot = `${idDaMinha}-bot`;
      const anexosDoc = peiPendenteAnexos;
      setPeiPendenteAnexos(null);
      setIsThinking(true);
      setRascunho((prev) => [
        ...prev,
        { id: idDaMinha, texto: conteudo, autor: "professor" },
        { id: idDoBot, texto: "", autor: "aluno", streaming: false, anexos: anexosDoc },
      ]);
      try {
        await persistir(conteudo, "professor");
        const persistiuBot = await persistir("", "aluno", anexosDoc);
        if (persistiuBot) {
          await recarregar();
          setRascunho([]);
        }
      } finally {
        setIsThinking(false);
      }
      return;
    }

    if (peiPendenteAnexos?.length && !pediuDocumento) {
      setPeiEditadoNoChat(true);
    }

    const textoExibicao =
      conteudo || `📎 Arquivo enviado para adaptação: ${listaAnexos.map((a) => a.name).join(", ")}`;

    const idDaMinha = `enviada-${Date.now()}`;
    const idDoBot = `${idDaMinha}-bot`;

    setIsThinking(true);
    setUltimasOpcoes([]);
    setRascunho((prev) => [
      ...prev,
      {
        id: idDaMinha,
        texto: textoExibicao,
        autor: "professor",
        ...(listaAnexos.length > 0 ? { anexos: listaAnexos } : {}),
      },
      { id: idDoBot, texto: "", autor: "aluno", streaming: true },
    ]);

    seguirConversa.current = true;
    let perguntaRecebida: ConsultaMeta | null = null;
    const controller = new AbortController();
    abortRef.current = controller;

    let respostaCompleta = "";
    let anexosDaResposta: AnexoMensagem[] | undefined;
    let opcoesRetornadas: OpcaoAdaptacao[] | undefined;
    let idConvFinal: string | null = conversaId ?? conversa?.id ?? null;

    try {
      const numAluno = parseNumeroId(aluno?.id);
      const idConvAtual = idConvFinal;
      const temAnexo = listaAnexos.length > 0;
      const querAdaptar = temAnexo || Boolean(opcoesExtras?.gerar_arquivo_atividade);
      const instrucoesIa = getSavedUserProfile()?.instrucoes_ia?.trim() || undefined;
      let respondeuViaApiAutenticada = false;

      if (numAluno !== null) {
        const dbRoute = querAdaptar
          ? `/AI/chat/aluno/${numAluno}/adaptar-atividade`
          : `/AI/chat/aluno/${numAluno}`;
        const iaRoute = querAdaptar
          ? `/alunos/${numAluno}/adaptar-atividade`
          : `/alunos/${numAluno}/chat`;

        const respApi = await apiAiGatewayOrDirect(dbRoute, iaRoute, {
          method: "POST",
          body: JSON.stringify({
            mensagem: pediuDocumento
              ? "Gere e envie o documento .docx atualizado do PEI do aluno."
              : conteudo,
            conversa_id: idConvAtual,
            anexos: temAnexo ? listaAnexos : undefined,
            gerar_arquivo_atividade: querAdaptar ? true : undefined,
            modo_adaptacao: opcoesExtras?.modo_adaptacao,
            template_id: opcoesExtras?.template_id,
            formato_saida: opcoesExtras?.formato_saida,
            instrucoes_ia: instrucoesIa,
            modo_revisao_pei:
              Boolean(
                (peiPendenteAnexos?.length ||
                  mensagensSalvas.some((m) =>
                    m.texto.includes("Texto consolidado que irá para o documento do PEI"),
                  )) &&
                  !pediuDocumento,
              ),
          }),
          signal: controller.signal,
        });

        controller.signal.throwIfAborted();
        if (!respApi.ok) {
          let detalheErro = `Erro ${respApi.status} ao enviar mensagem.`;
          try {
            const errJson = (await respApi.json()) as { detail?: string };
            if (errJson?.detail) detalheErro = errJson.detail;
          } catch {}
          if (respApi.status === 403 || respApi.status >= 500) {
            throw new Error(detalheErro);
          }
        } else {
          const dados = (await respApi.json()) as {
              conversa_id?: string | null;
              id_conversa?: string | null;
              conversaId?: string | null;
              resposta?: string;
              anexos?: AnexoMensagem[];
              atividade_id?: string | null;
              arquivo_nome?: string;
              formato_arquivo?: string | null;
              documento_docx_base64?: string;
              documento_pdf_base64?: string;
              download_url?: string | null;
              download_url_persistente?: string | null;
              pergunta_meta?: ConsultaMeta | null;
              opcoes_adaptacao?: OpcaoAdaptacao[] | null;
            };
            controller.signal.throwIfAborted();
            let idConvApi = (
              dados.conversa_id ??
              dados.id_conversa ??
              dados.conversaId
            )?.trim();
            if (!idConvApi && (!idConvAtual || idConvAtual.startsWith("con_"))) {
              try {
                const respRec = await apiDbFetch(
                  "/conversas/recentes?ordenar_por=data&ordem=desc&limit=5",
                  { signal: controller.signal },
                );
                if (respRec.ok) {
                  const recentes = (await respRec.json()) as Array<{
                    conversa_id?: string;
                    id_aluno?: number | string;
                  }>;
                  const encontrada = Array.isArray(recentes)
                    ? recentes.find(
                        (r) =>
                          r.conversa_id &&
                          String(r.id_aluno ?? "") === String(numAluno),
                      )
                    : undefined;
                  if (encontrada?.conversa_id) {
                    idConvApi = encontrada.conversa_id;
                  }
                }
              } catch {}
            }
            controller.signal.throwIfAborted();
            if (idConvApi && idConvApi !== idConvAtual) {
              if (idConvAtual) {
                substituirIdConversaEmMemoria(idConvAtual, idConvApi);
                setMensagensLazy((prev) => {
                  const existentes = prev[idConvAtual];
                  if (!existentes) return prev;
                  return { ...prev, [idConvApi]: existentes };
                });
              } else if (aluno?.id) {
                // A conversa nasceu no backend agora. Registra o UUID no store
                // antes de trocar a URL, para o resolverChat nao expulsar a tela.
                await repository.upsertConversa(
                  criarConversaLocal({
                    id: idConvApi,
                    alunoId: aluno.id,
                    titulo: textoExibicao,
                    data: hojeDDMMAAAA(),
                  }),
                );
              }
              controller.signal.throwIfAborted();
              idConvFinal = idConvApi;
              transicionandoIdRef.current = idConvApi;
              router.replace(
                `/chat?conversaId=${encodeURIComponent(idConvApi)}${
                  aluno?.id ? `&alunoId=${encodeURIComponent(aluno.id)}` : ""
                }`,
              );
            }
            respostaCompleta = dados.resposta ?? "";
            if (dados.pergunta_meta?.opcoes?.length) perguntaRecebida = dados.pergunta_meta;
            if (Array.isArray(dados.opcoes_adaptacao) && dados.opcoes_adaptacao.length > 0) {
              opcoesRetornadas = dados.opcoes_adaptacao;
            }
            if (Array.isArray(dados.anexos) && dados.anexos.length > 0) {
              anexosDaResposta = dados.anexos;
            } else if (dados.documento_pdf_base64) {
              anexosDaResposta = [
                {
                  name: dados.arquivo_nome || "Atividade_Adaptada.pdf",
                  type: "application/pdf",
                  size: Math.round((dados.documento_pdf_base64.length * 3) / 4),
                  dataUrl: `data:application/pdf;base64,${dados.documento_pdf_base64}`,
                },
              ];
            } else if (dados.documento_docx_base64) {
              anexosDaResposta = [
                {
                  name: dados.arquivo_nome || "Atividade_Adaptada.docx",
                  type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                  size: Math.round((dados.documento_docx_base64.length * 3) / 4),
                  dataUrl: `data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${dados.documento_docx_base64}`,
                },
              ];
            } else if (dados.download_url_persistente || dados.download_url) {
              const urlDownload = dados.download_url_persistente || dados.download_url!;
              try {
                const respArq = await apiAiGatewayOrDirect(urlDownload, urlDownload, { signal: controller.signal });
                if (respArq.ok) {
                  const blob = await respArq.blob();
                  const dataUrl = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.readAsDataURL(blob);
                  });
                  anexosDaResposta = [
                    {
                      name: dados.arquivo_nome || "PEI_Aluno.docx",
                      type:
                        blob.type ||
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                      size: blob.size,
                      dataUrl,
                    },
                  ];
                }
              } catch {}
            } else if (dados.atividade_id) {
              const fmt = (dados.formato_arquivo || "docx").toLowerCase() === "pdf" ? "pdf" : "docx";
              try {
                const respArq = await apiAiGatewayOrDirect(
                  `/AI/atividades/aluno/${numAluno}/${dados.atividade_id}/${fmt}`,
                  `/alunos/${numAluno}/atividades/${dados.atividade_id}/${fmt}`,
                  { signal: controller.signal },
                );
                if (respArq.ok) {
                  const blob = await respArq.blob();
                  const dataUrl = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.readAsDataURL(blob);
                  });
                  anexosDaResposta = [
                    {
                      name: dados.arquivo_nome || `Atividade_Adaptada.${fmt}`,
                      type: blob.type || (fmt === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
                      size: blob.size,
                      dataUrl,
                    },
                  ];
                }
              } catch {}
            }
            controller.signal.throwIfAborted();
            respondeuViaApiAutenticada = true;
            if (pediuDocumento && anexosDaResposta?.length) setPeiPendenteAnexos(null);
          }
      }

      controller.signal.throwIfAborted();
      if (!respondeuViaApiAutenticada && temAnexo) {
        try {
          const respAdaptar = await apiAiGatewayOrDirect(
            "/AI/adaptar-atividade/arquivo",
            "/query/adaptar-atividade/arquivo",
            {
              method: "POST",
              body: JSON.stringify({
                atividade: conteudo,
                neurodivergencia: aluno ? primeiraNeuro(aluno) : "TEA",
                nome_aluno: aluno?.nome ?? "Estudante",
                anexos: listaAnexos,
                modo_adaptacao: opcoesExtras?.modo_adaptacao,
                template_id: opcoesExtras?.template_id,
                formato_saida: opcoesExtras?.formato_saida,
              }),
              signal: controller.signal,
            },
          );
          if (respAdaptar.ok) {
            const dados = (await respAdaptar.json()) as {
              adaptacoes_sugeridas?: string;
              anexo?: AnexoMensagem;
              arquivo_nome?: string;
              data_url?: string;
            };
            controller.signal.throwIfAborted();
            respostaCompleta = dados.adaptacoes_sugeridas ?? "";
            if (dados.anexo) {
              anexosDaResposta = [dados.anexo];
            } else if (dados.data_url) {
              anexosDaResposta = [
                {
                  name: dados.arquivo_nome || "Atividade_Adaptada.docx",
                  type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                  size: 0,
                  dataUrl: dados.data_url,
                },
              ];
            }
            respondeuViaApiAutenticada = true;
            if (pediuDocumento && anexosDaResposta?.length) setPeiPendenteAnexos(null);
          }
        } catch {}
      }

      controller.signal.throwIfAborted();
      if (!respondeuViaApiAutenticada) {
        throw new Error("Não foi possível obter resposta da API de IA.");
      }

      if (opcoesRetornadas && opcoesRetornadas.length > 0) {
        setUltimasOpcoes(opcoesRetornadas);
      }

      setRascunho((prev) =>
        prev.map((bolha) =>
          bolha.id === idDoBot
            ? {
                ...bolha,
                texto: respostaCompleta,
                anexos: anexosDaResposta,
                streaming: false,
              }
            : bolha,
        ),
      );
      requestAnimationFrame(() => {
        if (seguirConversa.current && !controller.signal.aborted) {
          mensagensEndRef.current?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
            block: "end",
          });
        }
      });

      setConsultaMeta(perguntaRecebida);
      if (!consultaMeta && !perguntaRecebida && !querAdaptar && !listaAnexos.length && !anexosDaResposta?.length && !opcoesExtras && !pediuDocumento && !peiPendenteAnexos?.length) {
        setRepetir({ id: idDoBot, texto: conteudo });
      } else {
        setRepetir(null);
      }
      const chaveConv = idConvFinal ?? conversa?.id;
      if (chaveConv) {
        const agoraIso = new Date().toISOString();
        const novasMsgs: Mensagem[] = [
          {
            id: idDaMinha,
            texto: textoExibicao,
            autor: "professor",
            em: agoraIso,
            ...(listaAnexos.length > 0 ? { anexos: listaAnexos } : {}),
          },
          ...(respostaCompleta.trim() || (anexosDaResposta && anexosDaResposta.length > 0)
            ? [
                {
                  id: idDoBot,
                  texto: respostaCompleta,
                  autor: "aluno" as const,
                  em: agoraIso,
                  ...(anexosDaResposta ? { anexos: anexosDaResposta } : {}),
                },
              ]
            : []),
        ];
        setMensagensLazy((prev) => ({
          ...prev,
          [chaveConv]: [...(prev[chaveConv] ?? conversa?.mensagens ?? []), ...novasMsgs],
        }));
      }
      void queryClient.invalidateQueries({ queryKey: ["conversas"] });
      void queryClient.invalidateQueries({ queryKey: ["student-insights"] });
    } catch (error) {
      if (controller.signal.aborted) {
        // Só a interrupção voluntária recupera o rascunho na conversa atual.
        if (controller.signal.reason === "interromper") return false as const;
        return;
      }

      console.error("Erro ao receber resposta:", error);
      const msgErro =
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível obter uma resposta da IA.";

      setRascunho((prev) =>
        prev.map((bolha) =>
          bolha.id === idDoBot
            ? { ...bolha, texto: msgErro, streaming: false }
            : bolha,
        ),
      );
      mostrar({
        tom: "danger",
        titulo: ALERTAS.CHAT_IA_FALHOU.titulo,
        descricao: msgErro,
      });
      return false as const;
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setRascunho([]);
        setIsThinking(false);
      }
    }
  };

  // chat sem aluno nao existe: a rota so renderiza com aluno resolvido
  if (!hydrated || aguardandoConversa || !podeChat) {
    return <CarregandoDashboard mensagem="Carregando conversa..." />;
  }
  if (semAluno) return null;

  // barra de escrita: fica sozinha no chat normal e entra dentro do painel de PEI
  const barra = (
    <ChatInput
      key={alunoId + "|" + conversaId}
      placeholder={hasStarted ? "" : "Digite uma mensagem..."}
      disabled={isThinking}
      onInterromper={podeInterromper ? interromper : undefined}
      enviarLabel="Enviar mensagem"
      onSubmit={handleSendMessage}
    />
  );

  return (
    // tela do chat
  <div className="relative flex h-screen max-md:h-dvh w-full overflow-hidden p-4 sm:p-6 md:p-10">
    <div className="flex h-full flex-1 flex-col">
      <div className="flex w-full flex-col items-end">
        <ChatTgAluno
          nome={aluno?.nome ?? "Aluno"}
          neuro={aluno ? primeiraNeuro(aluno) : "—"}
          peiAtivo={painelAluno.data?.peiGerado === 1}
        />
      </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
           <div
             className={`absolute left-1/2 top-[30%] max-md:top-[35%] max-md:w-full -translate-x-1/2 -translate-y-1/2 text-center transition-all duration-700 ease-out ${
               hasStarted || mostrarPainel
                 ? "pointer-events-none top-[20%] -translate-y-8 opacity-0 scale-95"
                 : "opacity-100 scale-100"
             }`}
           >
             <p className="max-md:text-balance max-md:wrap-anywhere md:whitespace-nowrap text-center text-[26px] sm:text-4xl md:text-5xl">
               {mostrarPainel ? "" : `Bom dia, Prof. ${teacherName ?? ""}`}
             </p>
           </div>

          {/* campo de mensagem e lista de conversa */}
          <div
            className={`absolute left-0 w-full transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] md:px-5 lg:px-20 ${
              mostrarPainel
                ? "inset-x-0 top-8 sm:top-12 bottom-0 flex flex-col"
                : hasStarted
                  ? "inset-0 flex flex-col pt-3 md:pb-20 lg:pb-0"
                  : "top-[52%] -translate-y-1/2 opacity-100"
            }`}
          >
            <div
              className={`relative mx-auto flex w-full flex-col gap-4 h-full min-h-0 ${
                mostrarPainel ? "max-w-none h-full justify-center" : "max-w-[64rem]"
              }`}
            >
              {/* bolhas da conversa */}
              {hasStarted && (
                <div
                  onScroll={event => {
                    const lista = event.currentTarget;
                    seguirConversa.current = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 48;
                  }}
                  className={`flex flex-col gap-4 overflow-y-auto pr-1 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    mostrarPainel
                      ? "absolute left-0 right-0 top-0 z-10 w-full max-h-[55vh] opacity-0 translate-y-16 pointer-events-none"
                      : "relative flex-1 min-h-0 w-full opacity-100 translate-y-0"
                  }`}
                >
                  {bolhas.map((bolha, indice) => {
                    const respostaIA = bolha.autor !== "professor";
                    const textoLimpo = bolha.texto.trim();
                    const ehPlaceholderAnexo =
                      bolha.autor === "aluno" &&
                      textoLimpo.startsWith("📎 Arquivo enviado:");
                    const apenasAnexos =
                      (!textoLimpo || ehPlaceholderAnexo) &&
                      !bolha.streaming &&
                      Boolean(bolha.anexos?.length);
                    return (
                    <div
                      key={bolha.id}
                      className={`flex w-full ${
                        bolha.autor === "professor" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {apenasAnexos ? (
                        <div className="flex max-w-[75%] flex-wrap gap-2">
                          {bolha.anexos!.map((anexo, idx) => (
                            <button
                              key={`${anexo.name}-${idx}`}
                              type="button"
                              onClick={() => {
                                baixarArquivoDeAnexo(anexo);
                                if (anexo.name.toLowerCase().includes("pei")) {
                                  mostrar(ALERTAS.ALTERACAO_PEI);
                                }
                              }}
                              className="flex cursor-pointer items-center gap-4 rounded-[70px] rounded-bl-none bg-surface-accent px-8 py-5 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-accent-strong sm:text-base"
                            >
                              <FileText className="h-6 w-6 shrink-0 text-ink" />
                              <span className="break-all">{anexo.name}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                      <div
                        className={`min-w-0 max-w-[94%] break-words rounded-t-[36px] px-5 py-4 sm:max-w-[80%] sm:px-6 ${
                          bolha.autor === "professor"
                            ? "rounded-bl-[36px] bg-sunken sm:max-w-[75%]"
                            : "rounded-br-[36px] bg-surface-base sm:max-w-[min(80%,68ch)]"
                        }`}
                      >
                        {bolha.streaming && !bolha.texto && <Dots />}
                        <div className={`flex min-w-0 flex-col text-sm sm:text-base leading-[1.65] sm:leading-[1.65] ${respostaIA ? "gap-4" : "gap-3"}`}>
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => (
                                <p className={respostaIA && isValidElement(children) && children.type !== 'a' ? "whitespace-pre-line -mb-2 last:mb-0" : "whitespace-pre-line"}>{children}</p>
                              ),
                              ul: ({ children }) => (
                                <ul className={respostaIA ? "ml-6 flex list-disc flex-col gap-3 text-primary" : "ml-5 flex list-disc flex-col gap-1 text-secondary"}>
                                  {children}
                                </ul>
                              ),
                              ol: ({ children }) => (
                                <ol className={respostaIA ? "ml-6 flex list-decimal flex-col gap-3 text-primary" : "ml-5 flex list-decimal flex-col gap-1 text-secondary"}>
                                  {children}
                                </ol>
                              ),
                              li: ({ children }) => <li className="pl-1">{children}</li>,
                              strong: ({ children }) => (
                                <strong className="font-semibold text-primary">
                                  {children}
                                </strong>
                              ),
                              table: ({ children }) => (
                                <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Tabela da conversa">
                                  <table className="w-full border-collapse text-left text-sm">{children}</table>
                                </div>
                              ),
                              th: ({ children }) => <th className="min-w-28 border-b border-sunken px-3 py-2 font-semibold">{children}</th>,
                              td: ({ children }) => <td className="min-w-28 border-b border-sunken px-3 py-2 align-top">{children}</td>,
                              hr: () => <hr className="my-1 border-sunken" />,
                            }}
                          >
                            {respostaIA ? formatarMensagemIA(
                              consultaMeta && indice === bolhas.length - 1 && bolha.texto.endsWith(consultaMeta.pergunta)
                                ? bolha.texto.slice(0, -consultaMeta.pergunta.length).trimEnd()
                                : bolha.texto
                            ) : bolha.texto}
                          </ReactMarkdown>
                          {bolha.anexos && bolha.anexos.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {bolha.anexos.map((anexo, idx) => (
                                <button
                                  key={`${anexo.name}-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    baixarArquivoDeAnexo(anexo);
                                    if (anexo.name.toLowerCase().includes("pei")) {
                                      mostrar(ALERTAS.ALTERACAO_PEI);
                                    }
                                  }}
                                  className="flex cursor-pointer items-center gap-3 rounded-[70px] rounded-bl-none bg-surface-accent px-5 py-3 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-accent-strong sm:text-sm"
                                >
                                  <FileText className="h-4 w-4 shrink-0 text-ink" />
                                  <span className="break-all">{anexo.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {respostaIA && !bolha.streaming && textoLimpo && (
                          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-secondary">
                            <button type="button" className="flex min-h-8 items-center gap-2 hover:text-primary"
                              onClick={() => void copiar(bolha.id, bolha.texto)}>
                              <Copy size={15} aria-hidden />
                              <span aria-live="polite">{copia.id === bolha.id ? copia.aviso : "Copiar"}</span>
                            </button>
                            {!isThinking && indice === bolhas.length - 1 && !bolha.anexos?.length &&
                              bolha.texto.startsWith("**Prévia do PEI**") && (
                              <button type="button" className="flex min-h-8 items-center gap-2 hover:text-primary"
                                onClick={() => void handleSendMessage(".docx")}>
                                <FileText size={15} aria-hidden /> Gerar documento atualizado
                              </button>
                            )}
                            {process.env.NEXT_PUBLIC_PREVIA_ROTINA === "1" && (conversaId || conversa?.id) && aluno && !bolha.anexos?.length && (
                              <Estrela aluno={parseNumeroId(aluno.id)!} conversa={conversaId || conversa!.id} texto={bolha.texto} />
                            )}
                            {!isThinking && indice === bolhas.length - 1 && repetir?.id === bolha.id && (
                              <button type="button" className="flex min-h-8 items-center gap-2 hover:text-primary"
                                onClick={() => void handleSendMessage(repetir.texto)}>
                                <RotateCw size={15} aria-hidden /> Gerar novamente
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      )}
                    </div>
                  );
                  })}
                  <div ref={mensagensEndRef} />
                  {ultimasOpcoes.length > 0 && !isThinking && (
                    <div className="flex flex-wrap gap-2 pl-2">
                      {ultimasOpcoes.map((op, idx) => {
                        const rotulo =
                          op.titulo ||
                          op.label ||
                          (op.modo_adaptacao === "fiel"
                            ? "Adaptar fiel ao PDF"
                            : op.modo_adaptacao === "template"
                              ? "Usar template adaptado"
                              : `Opção ${idx + 1}`);
                        return (
                          <button
                            key={`${rotulo}-${idx}`}
                            type="button"
                            onClick={() =>
                              void handleSendMessage(rotulo, undefined, {
                                modo_adaptacao: op.modo_adaptacao,
                                template_id: op.template_id,
                                formato_saida: op.formato_saida || "docx",
                                gerar_arquivo_atividade: false,
                              })
                            }
                            className="cursor-pointer rounded-full bg-surface-accent px-4 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-accent-strong sm:text-sm"
                          >
                            {rotulo}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {consultaMeta && !mostrarPainel && !isThinking && (
                <PerguntaMeta consulta={consultaMeta} responder={(texto) => void handleSendMessage(texto)} />
              )}
              {/* painel de criacao/importacao do PEI, com a barra dentro */}
              {mostrarPainel ? (
                <Conteudopei key={chaveRotaAtual}
                  inicial={iniciarForm ? { disciplina: searchParams.get("disciplina")!, periodo: searchParams.get("bimestre")! } : undefined}
                  className="animate-[painel-entrar_700ms_cubic-bezier(0.16,1,0.3,1)]"
                  mostrarCriacao={mostrarCriacao}
                  aluno={aluno ?? null}
                  nomeAluno={aluno?.nome}
                  professor={teacherName ?? undefined}
                  onFechar={() => {
                    setMostrarPainel(false);
                    setMostrarCriacao(false);
                  }}
                  onCriarAgora={() => setMostrarCriacao(true)}
                  onConcluirPei={handleConcluirPei}
                  onVoltar={() => setMostrarCriacao(false)}
                  onEnviarChat={handleSendMessage}
                  chatPlaceholder={hasStarted ? "" : "Digite uma mensagem..."}
                  chatDisabled={isThinking}
                />
              ) : (
                <div className="animate-[chat-subir_700ms_cubic-bezier(0.16,1,0.3,1)] flex w-full flex-col gap-6">
                  {barra}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {alerta && <Toast alerta={alerta} limpar={limpar} />}
    </div>
  );
}
