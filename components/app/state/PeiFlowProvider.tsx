"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { Aluno } from "@/utils/data/types";
import {
  respostaVazia,
  type Answer,
  type Anexo,
  type PassoPEI,
  type Question,
  type StatusPEI,
} from "@/utils/pei/types";
import { abrirRascunho } from "@/utils/pei/rascunho";
import { peiService } from "@/utils/pei/service";
import { useQueryClient } from "@tanstack/react-query";
import { apiDbFetch, getAuthToken, parseNumeroId } from "@/utils/apiClient";

export const CHAVE_PEI = "metamorphia:pei:v3";

export interface PeiFlowContext {
  aluno: Aluno | null;
  passo: PassoPEI;
  componente: string;
  periodo: string;
  status: StatusPEI;
  erro: string | null;
  currentIndex: number;
  questions: Question[];
  respostas: Record<string, Answer>;
  mostrarRevisao: boolean;
  setMostrarRevisao: (valor: boolean) => void;
  setComponente: (valor: string) => void;
  setPeriodo: (valor: string) => void;
  irParaQuestoes: () => void;
  enviarConhecimentoAluno: (texto: string) => Promise<void>;
  irParaForm: () => void;
  tentarNovamente: () => void;
  avancar: () => Promise<void>;
  voltar: () => void;
  selecionarOpcao: (opcaoId: string) => void;
  confirmarTexto: (texto: string) => void;
  adicionarAnexos: (files: File[]) => Promise<void>;
  removerAnexo: (nome: string) => void;
  respostaAtual: Answer;
  anexosAtuais: Anexo[];
  podeAvancar: boolean;
  fluxoEmAndamento: boolean;
  salvarAgora: () => Promise<boolean>;
  concluir: () => Promise<boolean>;
  limpar: () => void;
}

const PeiFlowContexto = createContext<PeiFlowContext | null>(null);

export function PeiFlowProvider({
  aluno,
  children,
  inicial,
}: {
  inicial?: { disciplina: string; periodo: string };
  aluno: Aluno | null;
  children: React.ReactNode;
}) {
  const [componente, setComponente] = useState(inicial?.disciplina ?? "");
  const [periodo, setPeriodo] = useState(/^[1-4]$/.test(inicial?.periodo ?? "") ? inicial!.periodo : "");
  const [passo, setPasso] = useState<PassoPEI>("form");
  const [status, setStatus] = useState<StatusPEI>("pronto");
  const [erro, setErro] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [respostas, setRespostas] = useState<Record<string, Answer>>({});
  const [mostrarRevisao, setMostrarRevisao] = useState(false);
  const [conhecimentoRespondido, setConhecimentoRespondido] = useState(false);
  const [descricaoConhecimento, setDescricaoConhecimento] = useState("");

  const router = useRouter();
  const rascunho = useRef<Awaited<ReturnType<typeof abrirRascunho>> | null>(null);
  const salvarAgora = useCallback(async () => {
    if (!rascunho.current) return false;
    return rascunho.current.salvar({ questions, respostas, currentIndex });
  }, [questions, respostas, currentIndex]);
  const concluir = useCallback(async () => rascunho.current?.concluir() ?? true, []);

  const pendente = useRef<null | (() => Promise<boolean>)>(null);
  useEffect(() => () => {
    // Voltar/avançar no navegador e rotas programáticas não passam pelo clique no menu.
    void pendente.current?.();
  }, []);

  useEffect(() => {
    const sessao = rascunho.current;
    if (passo !== "questoes" || !sessao || !Object.keys(respostas).length) {
      pendente.current = null;
      return;
    }
    const gravar = () => sessao.salvar({ questions, respostas, currentIndex });
    pendente.current = gravar;
    let navegando = false;
    const avisar = (event: BeforeUnloadEvent) => {
      if (!pendente.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    const salvar = async () => {
      const ok = await gravar();
      if (pendente.current !== gravar) return false;
      if (ok) pendente.current = null;
      setErro(ok ? null : "Não foi possível salvar. Confira a conexão e tente novamente.");
      return ok;
    };
    const navegar = async (event: MouseEvent) => {
      if (!pendente.current || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download") ||
          link.origin !== location.origin || link.href === location.href) return;
      event.preventDefault();
      event.stopPropagation();
      if (navegando) return;
      navegando = true;
      clearTimeout(timer);
      if (await salvar()) router.push(link.pathname + link.search + link.hash);
      navegando = false;
    };
    const timer = setTimeout(() => void salvar(), 550);
    document.addEventListener("click", navegar, true);
    window.addEventListener("beforeunload", avisar);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", navegar, true);
      window.removeEventListener("beforeunload", avisar);
    };
  }, [passo, respostas, questions, currentIndex, router]);

  const carregarPerguntas = useCallback(
    async (descricaoOverride?: string) => {
      if (!aluno || !componente || !periodo) return;
      setStatus("carregando");
      setErro(null);
      try {
        const id = parseNumeroId(aluno.id);
        if (id === null) throw new Error("Aluno inválido.");
        setQuestions([]);
        setRespostas({});
        setCurrentIndex(0);
        rascunho.current = null;
        const sessao = await abrirRascunho(id, componente, periodo);
        rascunho.current = sessao;
        if (sessao.inicial) {
          setQuestions(sessao.inicial.questions);
          setRespostas(sessao.inicial.respostas);
          setCurrentIndex(sessao.inicial.currentIndex);
          setStatus("pronto");
          return;
        }
        const descricaoAluno =
          descricaoOverride?.trim() ||
          descricaoConhecimento.trim() ||
          aluno.descricao?.trim() ||
          undefined;
        const resultado = await peiService.buscarPerguntas({
          aluno,
          componente,
          periodo,
          descricaoAluno,
        });
        setStatus("pronto");
        setQuestions(resultado);
      } catch (error) {
        setErro(
          error instanceof Error && error.message
            ? error.message
            : "Não foi possível carregar as perguntas do PEI.",
        );
        setStatus("erro");
      }
    },
    [aluno, componente, periodo, descricaoConhecimento],
  );

  const respostaAtual: Answer =
    respostas[questions[currentIndex]?.id] ?? respostaVazia(questions[currentIndex]?.id ?? "");

  const podeAvancar =
    status !== "carregando" &&
    (respostaAtual.selectedOptionIds.length > 0 || Boolean(respostaAtual.freeText?.trim()));

  const fluxoEmAndamento =
    componente !== "" || periodo !== "" || passo === "conhecer" || passo === "questoes";

  const irParaQuestoes = useCallback(async () => {
    if (!componente || !periodo) return;
    const descAtual = aluno?.descricao?.trim() ?? "";
    const ehDescricaoPadrao = /^Estudante .+?, idade .+?, perfil .+\.?$/i.test(descAtual);
    const precisaConhecer = Boolean(
      aluno && (!descAtual || ehDescricaoPadrao) && !conhecimentoRespondido,
    );
    if (precisaConhecer) {
      setPasso("conhecer");
      return;
    }
    setPasso("questoes");
    await carregarPerguntas();
  }, [componente, periodo, aluno, conhecimentoRespondido, carregarPerguntas]);

  const queryClient = useQueryClient();
  const enviarConhecimentoAluno = useCallback(
    async (texto: string) => {
      const limpo = texto.trim();
      if (!limpo || !aluno || status === "salvando") return;
      setStatus("salvando");
      try {
        const numId = parseNumeroId(aluno.id);
        setErro(null);
        if (numId === null || !getAuthToken()) throw new Error();
        const gravacao = await apiDbFetch(`/Alunos/${numId}/descricao`, {
          method: "PATCH",
          body: JSON.stringify({ desc_aluno: limpo }),
        });
        if (!gravacao.ok) throw new Error();
        void queryClient.invalidateQueries({ queryKey: ["alunos"] });
        setDescricaoConhecimento(limpo);
        setConhecimentoRespondido(true);
        setPasso("questoes");
        await carregarPerguntas(limpo);
      } catch {
        setErro("Não foi possível salvar. Confira a conexão e tente novamente.");
        setStatus("pronto");
      }
    },
    [aluno, status, carregarPerguntas, queryClient],
  );

  const irParaForm = useCallback(async () => {
    if (Object.keys(respostas).length && !(await salvarAgora())) {
      setErro("Não foi possível salvar. Confira a conexão e tente novamente.");
      return;
    }
    setPasso("form");
    setStatus("pronto");
  }, [respostas, salvarAgora]);

  const tentarNovamente = useCallback(() => {
    carregarPerguntas();
  }, [carregarPerguntas]);

  const voltar = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((indice) => indice - 1);
    } else {
      irParaForm();
    }
  }, [currentIndex, irParaForm]);

  const avancar = useCallback(async () => {
    if (!podeAvancar || status === "salvando") return;
    const atual = questions[currentIndex];
    if (!atual?.hasNext) {
      setMostrarRevisao(true);
      return;
    }
    setCurrentIndex((indice) => indice + 1);
  }, [podeAvancar, status, questions, currentIndex]);

  const selecionarOpcao = useCallback(
    (opcaoId: string) => {
      const pergunta = questions[currentIndex];
      if (!pergunta || status === "salvando" || status === "carregando") return;

      setRespostas((prev) => {
        const resp = prev[pergunta.id] ?? respostaVazia(pergunta.id);
        return { ...prev, [pergunta.id]: { ...resp, selectedOptionIds: [opcaoId] } };
      });
    },
    [questions, currentIndex, status],
  );

  const confirmarTexto = useCallback(
    (texto: string) => {
      const pergunta = questions[currentIndex];
      if (!pergunta) return;
      setRespostas((prev) => {
        const atual = prev[pergunta.id] ?? respostaVazia(pergunta.id);
        return { ...prev, [pergunta.id]: { ...atual, freeText: texto } };
      });
    },
    [questions, currentIndex],
  );

  const adicionarAnexos = useCallback(
    async (files: File[]) => {
      const pergunta = questions[currentIndex];
      if (!pergunta || files.length === 0) return;
      const anexos = await Promise.all(
        files.map(
          (arquivo) =>
            new Promise<Anexo>((resolver) => {
              const leitor = new FileReader();
              leitor.onload = () =>
                resolver({
                  name: arquivo.name,
                  type: arquivo.type,
                  size: arquivo.size,
                  dataUrl: String(leitor.result),
                });
              leitor.readAsDataURL(arquivo);
            }),
        ),
      );
      setRespostas((prev) => {
        const atual = prev[pergunta.id] ?? respostaVazia(pergunta.id);
        return {
          ...prev,
          [pergunta.id]: { ...atual, attachments: [...(atual.attachments ?? []), ...anexos] },
        };
      });
    },
    [questions, currentIndex],
  );

  const removerAnexo = useCallback(
    (nome: string) => {
      const pergunta = questions[currentIndex];
      if (!pergunta) return;
      setRespostas((prev) => {
        const atual = prev[pergunta.id] ?? respostaVazia(pergunta.id);
        return {
          ...prev,
          [pergunta.id]: {
            ...atual,
            attachments: (atual.attachments ?? []).filter((anexo) => anexo.name !== nome),
          },
        };
      });
    },
    [questions, currentIndex],
  );

  const limpar = useCallback(() => {
    rascunho.current = null;
    setComponente("");
    setPeriodo("");
    setPasso("form");
    setStatus("pronto");
    setErro(null);
    setCurrentIndex(0);
    setQuestions([]);
    setRespostas({});
    setMostrarRevisao(false);
    setConhecimentoRespondido(false);
    setDescricaoConhecimento("");
  }, []);

  const valor = useMemo<PeiFlowContext>(
    () => ({
      aluno,
      passo,
      componente,
      periodo,
      status,
      erro,
      currentIndex,
      questions,
      respostas,
      mostrarRevisao,
      setMostrarRevisao,
      setComponente,
      setPeriodo,
      irParaQuestoes,
      enviarConhecimentoAluno,
      irParaForm,
      tentarNovamente,
      avancar,
      voltar,
      selecionarOpcao,
      confirmarTexto,
      adicionarAnexos,
      removerAnexo,
      respostaAtual,
      anexosAtuais: respostaAtual.attachments ?? [],
      podeAvancar,
      fluxoEmAndamento,
      salvarAgora,
      concluir,
      limpar,
    }),
    [
      aluno,
      passo,
      componente,
      periodo,
      status,
      erro,
      currentIndex,
      questions,
      respostas,
      mostrarRevisao,
      irParaQuestoes,
      enviarConhecimentoAluno,
      irParaForm,
      tentarNovamente,
      avancar,
      voltar,
      selecionarOpcao,
      confirmarTexto,
      adicionarAnexos,
      removerAnexo,
      respostaAtual,
      podeAvancar,
      fluxoEmAndamento,
      salvarAgora,
      concluir,
      limpar,
    ],
  );

  return <PeiFlowContexto.Provider value={valor}>{children}</PeiFlowContexto.Provider>;
}

export function usePeiFlow(): PeiFlowContext {
  const contexto = useContext(PeiFlowContexto);
  if (!contexto) throw new Error("usePeiFlow precisa estar dentro de <PeiFlowProvider>");
  return contexto;
}
