"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";

export type ConsultaMeta = { titulo: string; pergunta: string; opcoes: string[] };

export default function PerguntaMeta({ consulta, responder }: {
  consulta: ConsultaMeta;
  responder: (texto: string) => void;
}) {
  const [opcao, escolher] = useState("");
  return (
    <section role="group" aria-label="Metas do bimestre"
      className="grid max-h-[55dvh] shrink-0 gap-2 overflow-y-auto rounded-[30px] bg-surface-base px-4 py-4 text-sm text-primary sm:px-6 sm:py-5">
      <header className="flex items-center justify-between text-xs font-medium text-secondary">
        <span className="flex items-center gap-2"><Sparkles size={15} aria-hidden />Metas do bimestre</span>
        <button type="button" className="rounded-full p-2 hover:bg-sunken" aria-label="Fechar sem alterar a meta"
          onClick={() => responder("Pular")}><X size={16} /></button>
      </header>
      <strong className="break-words">{consulta.titulo}</strong>
      <p className="text-[13px] text-secondary">Como você quer registrar esse avanço?</p>
      <div className="grid gap-1">
        {consulta.opcoes.map((texto, i) => (
          <button type="button" key={texto} aria-pressed={opcao === texto} onClick={() => escolher(texto)}
            className="flex min-h-10 items-center gap-3 rounded-[20px] px-3 py-1.5 text-left hover:bg-sunken aria-pressed:bg-surface-accent aria-pressed:text-ink">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border border-current text-xs">
              {i + 1}
            </span>
            {texto}
          </button>
        ))}
      </div>
      <footer className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="text-secondary">Ou responda pelo chat</span>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="rounded-full px-3 py-2 hover:bg-sunken" onClick={() => responder("Pular")}>Pular</button>
          <button type="button" className="rounded-full bg-surface-accent px-4 py-2 text-ink disabled:opacity-50"
            disabled={!opcao} onClick={() => responder(opcao)}>Confirmar</button>
        </div>
      </footer>
    </section>
  );
}
