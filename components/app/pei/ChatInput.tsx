"use client";

import { useRef, useState } from "react";
import { Paperclip } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { Anexo } from "@/utils/pei/types";
import { AVISO_DADOS_SENSIVEIS, detectarDadosSensiveis } from "@/utils/pei/dadosSensiveis";

export interface ChatInputProps {
  placeholder?: string;
  disabled?: boolean;
  multiline?: boolean;
  permitirAnexos?: boolean;
  validarPrivacidade?: boolean;
  maxAnexoBytes?: number;
  enviarLabel?: string;
  onInterromper?: () => void;
  value?: string;
  limparAoEnviar?: boolean;
  className?: string;
  onChangeTexto?: (texto: string) => void;
  anexos?: Anexo[];
  onAdicionarAnexos?: (files: File[]) => void;
  onRemoverAnexo?: (nome: string) => void;
  onSubmit?: (texto: string, anexos: Anexo[]) => void | Promise<void | false>;
}

export default function ChatInput({
  placeholder = "Digite uma mensagem...",
  disabled = false,
  multiline = false,
  permitirAnexos = true,
  validarPrivacidade = false,
  maxAnexoBytes,
  enviarLabel = "Enviar mensagem",
  onInterromper,
  value,
  limparAoEnviar = true,
  className,
  onChangeTexto,
  anexos,
  onAdicionarAnexos,
  onRemoverAnexo,
  onSubmit,
}: ChatInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [anexosInternos, setAnexosInternos] = useState<Anexo[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const textoControlado = value !== undefined;
  const textoAtual = textoControlado ? value : inputValue;

  const controlado = anexos !== undefined;
  const listaAnexos: Anexo[] = anexos ?? anexosInternos;

  const avisoSensivel = validarPrivacidade && detectarDadosSensiveis(textoAtual).length > 0;

  function atualizarTexto(novoTexto: string) {
    if (!textoControlado) {
      setInputValue(novoTexto);
    }
    onChangeTexto?.(novoTexto);
  }

  function escolherArquivos(files: FileList | null) {
    if (!files || disabled) return;
    const permitidos = maxAnexoBytes
      ? Array.from(files).filter((arquivo) => arquivo.size <= maxAnexoBytes)
      : Array.from(files);
    if (onAdicionarAnexos) {
      onAdicionarAnexos(permitidos);
    } else if (!controlado) {
      void Promise.all(
        permitidos.map(
          (arquivo) =>
            new Promise<Anexo>((resolver) => {
              const leitor = new FileReader();
              leitor.onload = () =>
                resolver({
                  name: arquivo.name,
                  type: arquivo.type || "application/octet-stream",
                  size: arquivo.size,
                  dataUrl: String(leitor.result),
                });
              leitor.onerror = () =>
                resolver({
                  name: arquivo.name,
                  type: arquivo.type || "application/octet-stream",
                  size: arquivo.size,
                });
              leitor.readAsDataURL(arquivo);
            }),
        ),
      ).then((novos) => {
        setAnexosInternos((prev) => [...prev, ...novos]);
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removerAnexo(nome: string) {
    if (disabled) return;
    if (onRemoverAnexo) {
      onRemoverAnexo(nome);
    } else if (!controlado) {
      setAnexosInternos((prev) => prev.filter((anexo) => anexo.name !== nome));
    }
  }

  function enviar() {
    if (disabled) return;
    const texto = textoAtual.trim();
    if (!texto && listaAnexos.length === 0) return;
    const envio = onSubmit?.(texto, listaAnexos);
    if (envio && limparAoEnviar) {
      void envio.then(resultado => {
        if (resultado !== false) return;
        if (!textoControlado) setInputValue(atual => atual || texto);
        if (!controlado) setAnexosInternos(atuais => atuais.length ? atuais : listaAnexos);
      });
    }
    if (limparAoEnviar) {
      atualizarTexto("");
      if (!controlado) {
        setAnexosInternos([]);
      }
    }
  }

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar();
      }}
      aria-disabled={disabled && !onInterromper}
      className={`flex w-full flex-col gap-2 ${
        disabled && !onInterromper ? "pointer-events-none select-none opacity-60" : ""
      }`}
    >
      {listaAnexos.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4">
          {listaAnexos.map((anexo) => (
            <div
              key={anexo.name}
              className="flex items-center gap-2 rounded-full bg-surface-inverse/10 px-3 py-1 text-xs sm:text-sm"
            >
              <span className="max-w-[150px] truncate">{anexo.name}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removerAnexo(anexo.name)}
                className="cursor-pointer text-surface-danger-strong hover:opacity-80"
                aria-label="Remover arquivo"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className={twMerge(
          `flex w-full bg-surface-base px-4 sm:px-5 md:px-6 ${
            multiline ? "items-end rounded-[28px] py-3" : "h-11 items-center rounded-[70px]"
          }`,
          className
        )}
      >
        <div className={`flex w-full justify-between ${multiline ? "items-end gap-2" : "items-center"}`}>
          {permitirAnexos && <div className="flex shrink-0 items-center gap-3">
            <input
              type="file"
              ref={fileInputRef}
              disabled={disabled}
              onChange={(evento) => escolherArquivos(evento.target.files)}
              accept="image/*,.pdf,.doc,.docx,.txt,.xlsx,.pptx"
              multiple
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer items-center justify-center disabled:cursor-not-allowed"
              aria-label="Anexar arquivo ou imagem"
            >
              <Paperclip size={22} color="var(--primary)" />
            </button>
          </div>}

          <div className="h-full min-w-0 flex-1">
            {multiline ? (
              <textarea
                value={textoAtual}
                onChange={(evento) => atualizarTexto(evento.target.value)}
                onKeyDown={(evento) => {
                  if (evento.key === "Enter" && !evento.shiftKey) {
                    evento.preventDefault();
                    enviar();
                  }
                }}
                disabled={disabled}
                placeholder={placeholder}
                rows={3}
                className="max-h-48 min-h-[5.5rem] w-full resize-y bg-transparent px-3 py-1 text-sm leading-relaxed text-primary outline-none focus:outline-none focus:ring-0 sm:text-base disabled:cursor-not-allowed"
              />
            ) : (
              <input
                type="text"
                value={textoAtual}
                onChange={(evento) => atualizarTexto(evento.target.value)}
                onKeyDown={(evento) => {
                  if (evento.key === "Enter") {
                    evento.preventDefault();
                    enviar();
                  }
                }}
                disabled={disabled}
                placeholder={placeholder}
                className="h-full w-full bg-transparent px-3 text-base md:text-sm max-sm:placeholder:text-sm text-primary caret-[var(--primary)] outline-none focus:outline-none focus:ring-0 sm:text-base disabled:cursor-not-allowed"
              />
            )}
          </div>

          {onInterromper ? (
            <button
              type="button"
              aria-label="Interromper resposta"
              aria-keyshortcuts="Escape"
              title="Interromper resposta (Esc)"
              key="interromper"
              onClick={(event) => {
                event.preventDefault();
                onInterromper();
              }}
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-inverse transition-colors hover:bg-surface-inverse-hover"
            >
              <span aria-hidden className="size-3.5 rounded-[3px] bg-[var(--inverse)]" />
            </button>
          ) : (
          <button
            type="submit"
            disabled={disabled || (!textoAtual.trim() && listaAnexos.length === 0)}
            aria-label={enviarLabel}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[70px] bg-surface-inverse hover:bg-surface-inverse-hover transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g clipPath="url(#clip0_924_1025)">
                <path
                  d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2ZM9 11H7V9H9V11ZM13 11H11V9H13V11ZM17 11H15V9H17V11Z"
                  fill="var(--inverse)"
                />
              </g>

              <defs>
                <clipPath id="clip0_924_1025">
                  <rect width="24" height="24" fill="white" />
                </clipPath>
              </defs>
            </svg>
          </button>
          )}
        </div>
      </div>

      {avisoSensivel && (
        <p className="px-4 text-xs text-danger sm:text-sm">{AVISO_DADOS_SENSIVEIS}</p>
      )}
    </form>
  );
}
