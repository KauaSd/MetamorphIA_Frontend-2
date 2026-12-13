"use client";

import type { ReactNode } from "react";
import { usePeiFlow } from "@/components/app/state/PeiFlowProvider";
import InfoNotice from "@/components/app/pei/InfoNotice";
import QuestionCard from "@/components/app/pei/QuestionCard";
import Button from "@/components/common/Button";
import { BarraCarregando } from "@/components/common/Carregando";

export default function GuidedQuestionsScreen({ chatInput }: { chatInput?: ReactNode }) {
  const fluxo = usePeiFlow();

  const {
    aluno,
    componente,
    status,
    erro,
    currentIndex,
    questions,
    respostaAtual,
    selecionarOpcao,
    voltar,
    avancar,
    tentarNovamente,
  } = fluxo;

  const pergunta = questions[currentIndex];
  if (!aluno) return null;

  if (!pergunta) {
    if (status === "erro") {
      return (
        <div
          role="alert"
          className="mx-auto flex w-full max-w-[66rem] flex-col items-center gap-3 rounded-[36px] bg-surface-base px-6 py-8 sm:rounded-[48px] sm:px-9"
        >
          <p className="text-center text-sm text-secondary sm:text-base">
            {erro ?? "Não foi possível carregar as perguntas do PEI."}
          </p>
          <Button onClick={tentarNovamente} className="w-auto px-6">
            Tentar novamente
          </Button>
          <button
            type="button"
            onClick={voltar}
            className="text-sm text-primary underline underline-offset-4"
          >
            Voltar
          </button>
        </div>
      );
    }
    if (status === "carregando" || status === "pronto") {
      return (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Carregando perguntas do PEI"
          className="flex items-center justify-center py-10"
        >
          <BarraCarregando className="w-52" />
        </div>
      );
    }
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-[66rem] flex-col gap-4">
      <InfoNotice componente={componente} />
      <QuestionCard
        question={pergunta}
        resposta={respostaAtual}
        status={status}
        onSelecionarOpcao={selecionarOpcao}
        onVoltar={voltar}
        onAvancar={avancar}
        onTentarNovamente={tentarNovamente}
        footer={chatInput}
      />
    </div>
  );
}