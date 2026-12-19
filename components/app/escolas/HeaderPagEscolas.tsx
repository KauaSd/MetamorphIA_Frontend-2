"use client";

import DropDown from "@/components/common/DropDown";
import AdicionarEscolaIcon from "@/public/adicionarEscola.svg";

interface HeaderPagEscolasProps {
  onSolicitar?: () => void;
  onCriarEscola: () => void;
  ordenacao?: string;
  onMudarOrdenacao?: (val: string) => void;
  podeCriar?: boolean;
}

const OPCOES_DROPDOWN = [
  { value: "az", label: "A-Z" },
  { value: "za", label: "Z-A" },
];

export default function HeaderPagEscolas({
  onSolicitar,
  onCriarEscola,
  ordenacao = "az",
  onMudarOrdenacao,
  podeCriar = true,
}: HeaderPagEscolasProps) {
  return (
    <div className="flex flex-col gap-[15px] w-full">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-1.5 sm:flex sm:flex-row sm:flex-wrap items-center justify-between w-full gap-3">
        <p className="text-2xl sm:text-3xl font-(family-name:--font-text-me-one)">
          Escolas
        </p>

        <div className="contents max-sm:[&>.relative]:min-w-0 max-sm:[&>.relative]:w-full sm:flex sm:flex-row gap-2 sm:gap-[13px] items-center flex-wrap">
          <span className="hidden sm:inline text-sm text-secondary whitespace-nowrap">
            Ordenar por
          </span>
          <DropDown
            options={OPCOES_DROPDOWN}
            value={ordenacao}
            onChange={onMudarOrdenacao}
            className="max-sm:h-10.5"
            small
          />

          {onSolicitar && (
            <button type="button" className="cursor-pointer rounded-full bg-surface-info text-ink px-2.5 sm:px-4 max-sm:min-h-10.5 py-2 text-sm" onClick={onSolicitar}>
              Entrar com código
            </button>
          )}
          {podeCriar ? (
            <button
              type="button"
              onClick={onCriarEscola}
              aria-label="Criar Escola"
              className="flex col-start-2 row-start-1 justify-self-end w-11 h-11 sm:w-9 sm:h-9 bg-surface-accent rounded-full justify-center items-center cursor-pointer hover:bg-surface-accent-strong shrink-0"
            >
              <img src={AdicionarEscolaIcon.src} className="flex w-5 h-5 sm:w-6 sm:h-6 object-contain" alt="" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
